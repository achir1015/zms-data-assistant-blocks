"""服務層：登入與權限、使用者、操作紀錄、公司設定、積木專案、外部資料庫連線、個人偏好。

所有規則都在服務層檢查（畫面只負責顯示），日後手機版透過 API 也共用同一套。
"""
import json

from . import passwords
from .seed import FUNC_NAMES, FUNCS, LEVEL_NAMES, ROLES


class BizError(Exception):
    """可以直接顯示給使用者看的錯誤。"""


class Base:
    def __init__(self, db):
        self.db = db
        self.user = None
        self.perms = {}

    # ================================================================ 登入、權限、紀錄
    @property
    def uid(self):
        return self.user["uid"] if self.user else ""

    def has_users(self) -> bool:
        return bool(self.db.value("SELECT COUNT(*) FROM sys_user"))

    def login(self, uid, pw):
        u = self.db.row("SELECT * FROM sys_user WHERE uid=%s", ((uid or "").strip(),))
        if not u or not passwords.verify(pw, u["pw_hash"]):
            self.db.exec("INSERT INTO sys_audit_log (uid, action, detail) VALUES (%s, 'login_fail', '')", (uid or "",))
            raise BizError("帳號或密碼錯誤")
        if not u["active"]:
            raise BizError("此帳號已停用，請洽系統管理員")
        self.user = u
        self.perms = {r["func"]: r["lvl"] for r in self.db.rows("SELECT func, lvl FROM sys_user_perm WHERE uid=%s",
                                                                 (u["uid"],))}
        self.db.exec("UPDATE sys_user SET last_login=NOW() WHERE uid=%s", (u["uid"],))
        self.log("login", u["uid"])
        return u

    def logout(self):
        if self.user:
            self.log("logout", self.uid)
        self.user, self.perms = None, {}

    def level(self, func) -> int:
        if not self.user:
            return 0
        if self.user["is_admin"]:
            return 2
        return int(self.perms.get(func, 0))

    def can(self, func, lvl=1) -> bool:
        return self.level(func) >= lvl

    def need(self, func, lvl=2):
        if not self.can(func, lvl):
            raise BizError("您沒有「%s」的%s權限" % (FUNC_NAMES.get(func, func), LEVEL_NAMES.get(lvl, "")))

    def log(self, action, target="", detail=""):
        try:
            self.db.exec("INSERT INTO sys_audit_log (uid, action, target, detail) VALUES (%s, %s, %s, %s)",
                         (self.uid, action, str(target)[:80], str(detail)[:1000]))
        except Exception:
            pass

    # ================================================================ 使用者
    def users(self):
        rows = self.db.rows("SELECT uid, name, role, dept, is_admin, active, last_login FROM sys_user ORDER BY uid")
        perms = self.db.rows("SELECT uid, func, lvl FROM sys_user_perm")
        for u in rows:
            u["perms"] = {p["func"]: p["lvl"] for p in perms if p["uid"] == u["uid"]}
        return rows

    def user_options(self):
        return [(r["uid"], r["name"]) for r in
                self.db.rows("SELECT uid, name FROM sys_user WHERE active=1 ORDER BY uid")]

    def create_first_admin(self, uid, name, pw):
        if self.has_users():
            raise BizError("系統已有使用者")
        self._check_new_password(pw)
        self._insert_user(uid, name, pw, "系統管理員", True)

    def save_user(self, uid, name, role, is_admin, active, perms, pw=None, is_new=False, dept=""):
        self.need("SYS")
        uid = (uid or "").strip()
        if not uid or not (name or "").strip():
            raise BizError("帳號與姓名必填")
        if is_new:
            if self.db.value("SELECT 1 FROM sys_user WHERE uid=%s", (uid,)):
                raise BizError("帳號 %s 已存在" % uid)
            self._check_new_password(pw)
            self._insert_user(uid, name, pw, role, is_admin, perms, dept)
        else:
            if uid == self.uid and (not is_admin or not active) and self.user["is_admin"]:
                raise BizError("不能取消自己的管理員身分或停用自己")
            if (not is_admin or not active) and not self.db.value(
                    "SELECT COUNT(*) FROM sys_user WHERE is_admin=1 AND active=1 AND uid<>%s", (uid,)):
                raise BizError("至少要保留一位啟用中的系統管理員")
            self.db.exec("UPDATE sys_user SET name=%s, role=%s, dept=%s, is_admin=%s, active=%s WHERE uid=%s",
                         (name.strip(), role, dept or "", int(bool(is_admin)), int(bool(active)), uid))
            self._write_perms(uid, perms)
            if pw:
                self._check_new_password(pw)
                self.db.exec("UPDATE sys_user SET pw_hash=%s WHERE uid=%s", (passwords.make(pw), uid))
        self.log("user_save", uid, json.dumps({"role": role, "admin": bool(is_admin), "perms": perms},
                                               ensure_ascii=False))

    def _insert_user(self, uid, name, pw, role, is_admin, perms=None, dept=""):
        uid = (uid or "").strip()
        if not uid:
            raise BizError("請輸入帳號")
        self.db.exec("INSERT INTO sys_user (uid, name, pw_hash, role, dept, is_admin) VALUES (%s, %s, %s, %s, %s, %s)",
                     (uid, (name or uid).strip(), passwords.make(pw), role, dept or "", int(bool(is_admin))))
        self._write_perms(uid, perms if perms is not None else ROLES.get(role, {}))

    def _write_perms(self, uid, perms):
        self.db.exec("DELETE FROM sys_user_perm WHERE uid=%s", (uid,))
        self.db.exec_many("INSERT INTO sys_user_perm (uid, func, lvl) VALUES (%s, %s, %s)",
                          [(uid, f, int((perms or {}).get(f, 0))) for f, _, _ in FUNCS])

    @staticmethod
    def _check_new_password(pw):
        if len(pw or "") < 6:
            raise BizError("密碼至少 6 個字")

    def change_password(self, old, new):
        if not passwords.verify(old, self.db.value("SELECT pw_hash FROM sys_user WHERE uid=%s", (self.uid,))):
            raise BizError("舊密碼不正確")
        self._check_new_password(new)
        self.db.exec("UPDATE sys_user SET pw_hash=%s WHERE uid=%s", (passwords.make(new), self.uid))
        self.log("password", self.uid)

    def delete_user(self, uid):
        self.need("SYS")
        if uid == self.uid:
            raise BizError("不能刪除自己")
        if self.db.value("SELECT 1 FROM sys_audit_log WHERE uid=%s AND action NOT IN ('login','logout','login_fail') "
                         "LIMIT 1", (uid,)):
            raise BizError("此帳號已有操作紀錄，請改為「停用」以保留稽核軌跡")
        self.db.exec("DELETE FROM sys_user_perm WHERE uid=%s", (uid,))
        self.db.exec("DELETE FROM sys_user WHERE uid=%s", (uid,))
        self.log("user_delete", uid)

    def audit(self, limit=500, uid="", target=""):
        where, args = [], []
        if uid:
            where.append("uid=%s")
            args.append(uid)
        if target:
            where.append("target LIKE %s")
            args.append("%" + target + "%")
        sql = "SELECT * FROM sys_audit_log%s ORDER BY id DESC LIMIT %%s" % (
            (" WHERE " + " AND ".join(where)) if where else "")
        return self.db.rows(sql, tuple(args) + (limit,))

    # ================================================================ 公司設定
    def company(self):
        return self.db.row("SELECT * FROM sys_company WHERE id=1") or {}

    def save_company(self, name=None, ubn=None, out_dir=None):
        self.need("SYS")
        vals = {}
        if name is not None:
            vals["name"] = (name or "").strip()[:120]
        if ubn is not None:
            vals["ubn"] = (ubn or "").strip()[:8]
        if out_dir is not None:
            vals["out_dir"] = (out_dir or "").strip()[:400]
        if vals:
            self.db.exec("UPDATE sys_company SET %s WHERE id=1" % ", ".join("%s=%%s" % k for k in vals),
                         tuple(vals.values()))
        self.log("company", "", json.dumps(vals, ensure_ascii=False))

    def out_dir(self):
        import os
        d = (self.company().get("out_dir") or "").strip()
        if not d:
            docs = os.path.join(os.path.expanduser("~"), "Documents")
            od = os.path.join(os.path.expanduser("~"), "OneDrive", "Documents")
            if os.path.isdir(od) and not os.path.isdir(docs):
                docs = od
            d = os.path.join(docs, "資料助秘積木")
        os.makedirs(d, exist_ok=True)
        return d

    # ================================================================ 積木專案
    def projects(self):
        self.need("PROJ", 1)
        rows = self.db.rows("SELECT p.id, p.name, p.owner, u.name AS owner_name, p.shared, p.note, p.updated_at "
                            "FROM dab_project p LEFT JOIN sys_user u ON u.uid=p.owner "
                            "WHERE p.owner=%s OR (p.shared=1 AND %s) ORDER BY p.updated_at DESC",
                            (self.uid, int(self.can("SHARE", 1))))
        for r in rows:
            r["mine"] = r["owner"] == self.uid
            r["updated_at"] = r["updated_at"].strftime("%Y-%m-%d %H:%M") if r["updated_at"] else ""
        return rows

    def _project(self, pid, write=False):
        p = self.db.row("SELECT * FROM dab_project WHERE id=%s", (int(pid),))
        if not p:
            raise BizError("找不到這個專案（可能已被刪除）")
        if p["owner"] == self.uid:
            self.need("PROJ", 2 if write else 1)
        elif p["shared"]:
            self.need("SHARE", 2 if write else 1)
        else:
            raise BizError("這是別人的專案，沒有分享給您")
        return p

    def project_get(self, pid):
        p = self._project(pid)
        return dict(id=p["id"], name=p["name"], owner=p["owner"], shared=bool(p["shared"]), note=p["note"],
                    mine=p["owner"] == self.uid, data=json.loads(p["data"] or "null"))

    def project_save(self, pid, name, data, note=None, shared=None):
        name = (name or "").strip()[:120]
        if not name:
            raise BizError("請輸入專案名稱")
        text = json.dumps(data, ensure_ascii=False)
        if pid:
            p = self._project(pid, write=True)
            sets, args = ["name=%s", "data=%s"], [name, text]
            if note is not None:
                sets.append("note=%s")
                args.append(note[:400])
            if shared is not None and p["owner"] == self.uid:
                sets.append("shared=%s")
                args.append(int(bool(shared)))
            self.db.exec("UPDATE dab_project SET %s WHERE id=%%s" % ", ".join(sets), tuple(args) + (p["id"],))
            self.log("project_save", p["id"], name)
            return p["id"]
        self.need("PROJ", 2)
        new_id = self.db.exec("INSERT INTO dab_project (name, owner, shared, note, data) VALUES (%s,%s,%s,%s,%s)",
                              (name, self.uid, int(bool(shared)), (note or "")[:400], text))
        self.log("project_new", new_id, name)
        return new_id

    def project_delete(self, pid):
        p = self._project(pid, write=True)
        self.db.exec("DELETE FROM dab_project WHERE id=%s", (p["id"],))
        self.log("project_delete", p["id"], p["name"])

    # ================================================================ 外部資料庫連線（管理員設定）
    def conns(self, with_secret=False):
        rows = self.db.rows("SELECT * FROM dab_conn ORDER BY name")
        if not with_secret:
            for r in rows:
                r["password"] = "●●●●" if r["password"] else ""
        return rows

    def conn_names(self):
        return [dict(name=r["name"], readonly=bool(r["readonly"]), note=r["note"], dbname=r["dbname"])
                for r in self.db.rows("SELECT name, readonly, note, dbname FROM dab_conn ORDER BY name")]

    def conn_save(self, c, old_name=""):
        self.need("SYS")
        name = (c.get("name") or "").strip()[:40]
        if not name or not (c.get("user") or "").strip() or not (c.get("dbname") or "").strip():
            raise BizError("連線名稱、帳號、資料庫名稱都要填")
        if name in ("本機積木資料庫", "模擬資料庫"):
            raise BizError("這個名稱是系統保留的，請換一個")
        old = self.db.row("SELECT * FROM dab_conn WHERE name=%s", (old_name or name,))
        pw = c.get("password")
        if pw in (None, "●●●●") and old:
            pw = old["password"]
        if old and old_name and old_name != name:
            self.db.exec("DELETE FROM dab_conn WHERE name=%s", (old_name,))
        self.db.exec("REPLACE INTO dab_conn (name, host, port, user, password, dbname, readonly, note) "
                     "VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
                     (name, (c.get("host") or "127.0.0.1").strip(), int(c.get("port") or 3306), c["user"].strip(),
                      pw or "", c["dbname"].strip(), int(bool(c.get("readonly", 1))), (c.get("note") or "")[:200]))
        self.log("conn_save", name, json.dumps({k: c.get(k) for k in ("host", "port", "user", "dbname", "readonly")},
                                               ensure_ascii=False))

    def conn_delete(self, name):
        self.need("SYS")
        self.db.exec("DELETE FROM dab_conn WHERE name=%s", (name,))
        self.log("conn_delete", name)

    # ================================================================ 個人偏好
    def pref(self, patch=None):
        r = self.db.row("SELECT data FROM dab_pref WHERE uid=%s", (self.uid,))
        cur = json.loads(r["data"]) if r and r["data"] else {}
        if patch:
            cur.update(patch)
            self.db.exec("REPLACE INTO dab_pref (uid, data) VALUES (%s, %s)", (self.uid, json.dumps(cur, ensure_ascii=False)))
        return cur
