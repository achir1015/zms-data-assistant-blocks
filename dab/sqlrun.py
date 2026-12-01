"""積木的 SQL：在「積木資料庫」（zms_blocks_data）或管理員設定的外部連線上執行。

安全設計（三道關卡）：
1. 權限：資料庫等級 1 只能查詢（SELECT／SHOW／DESCRIBE／EXPLAIN／WITH），等級 2 才能新增修改刪除。
2. 一次只能一句 SQL（不能用分號偷接第二句）；參數一律用 ? 傳入（PyMySQL 會正確跳脫）。
3. 用專用的 MariaDB 帳號連線：查詢用 dab_ro（只有 SELECT 權限）、寫入用 dab_rw（只能動積木資料庫），
   碰不到系統資料庫（使用者、密碼、專案）。
"""
import datetime
import decimal
import json
import re
import secrets

import pymysql
import pymysql.cursors

from .core import BizError

DATA_DB = "zms_blocks_data"
READ_WORDS = ("SELECT", "SHOW", "DESCRIBE", "DESC", "EXPLAIN", "WITH")
MAX_ROWS = 5000


# ------------------------------------------------------------------ 準備積木資料庫與專用帳號
def prepare(db, st):
    """建立 zms_blocks_data、範例資料表與 dab_ro／dab_rw 帳號（帳號密碼存在設定檔，不給網頁）。"""
    from .schema import DATA_SEED, DATA_TABLES
    c = db.connect(use_db=False)
    try:
        with c.cursor() as cur:
            cur.execute("CREATE DATABASE IF NOT EXISTS `%s` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci" % DATA_DB)
            cur.execute("USE `%s`" % DATA_DB)
            for stmt in DATA_TABLES:
                cur.execute(stmt)
            for table, sql, rows in DATA_SEED:
                cur.execute("SELECT COUNT(*) AS n FROM `%s`" % table)
                if not cur.fetchone()["n"]:
                    cur.executemany(sql, rows)
            ex = st.extra
            changed = False
            for who, grant in (("dab_ro", "SELECT, SHOW VIEW"), ("dab_rw", "ALL PRIVILEGES")):
                key = who + "_pw"
                if not ex.get(key):
                    ex[key] = secrets.token_urlsafe(18)
                    changed = True
                try:
                    cur.execute("CREATE USER IF NOT EXISTS %s@'localhost' IDENTIFIED BY %s", (who, ex[key]))
                    cur.execute("ALTER USER %s@'localhost' IDENTIFIED BY %s", (who, ex[key]))
                    cur.execute("GRANT %s ON `%s`.* TO %%s@'localhost'" % (grant, DATA_DB), (who,))
                    ex[who + "_ok"] = True
                except Exception:
                    ex[who + "_ok"] = False        # 連到別人的 MariaDB、沒有建帳號權限 → 改用主帳號＋關鍵字檢查
                changed = True
            if changed:
                st.save()
    finally:
        c.close()


# ------------------------------------------------------------------ SQL 文字處理
_TOKEN = re.compile(r"'(?:[^'\\]|\\.|'')*'|\"(?:[^\"\\]|\\.|\"\")*\"|`[^`]*`|--[^\n]*|#[^\n]*|/\*.*?\*/|\?|%|;|[^'\"`\-#/?%;]+|.",
                    re.S)


def convert(sql):
    """把 ? 參數換成 PyMySQL 的 %s、% 換成 %%；檢查只有一句。回傳 (新 SQL, 第一個關鍵字, ? 的個數)。"""
    out, n, ended = [], 0, False
    for m in _TOKEN.finditer(sql):
        t = m.group(0)
        if t.startswith(("--", "#", "/*")):
            out.append(" ")
            continue
        if ended and t.strip():
            raise BizError("一次只能執行一句 SQL（分號後面還有內容）。請把每一句分成不同的積木。")
        if t == ";":
            ended = True
            continue
        if t == "?":
            out.append("\x00")
            n += 1
        else:
            out.append(t)
    text = "".join(out).strip()
    # PyMySQL 只在有參數時才做 % 格式化：有參數 → 原本的 % 要寫成 %%，? 換成 %s
    text = text.replace("%", "%%").replace("\x00", "%s") if n else text
    if not text:
        raise BizError("SQL 是空的")
    first = re.match(r"\(?\s*([A-Za-z]+)", text)
    return text, (first.group(1).upper() if first else ""), n


def _plain(v):
    if isinstance(v, decimal.Decimal):
        return int(v) if v == v.to_integral_value() else float(v)
    if isinstance(v, datetime.datetime):
        return v.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(v, (datetime.date, datetime.time)):
        return v.isoformat()
    if isinstance(v, datetime.timedelta):
        s = int(v.total_seconds())
        return "%02d:%02d:%02d" % (s // 3600, s % 3600 // 60, s % 60)
    if isinstance(v, (bytes, bytearray)):
        try:
            return v.decode("utf-8")
        except UnicodeDecodeError:
            return "(二進位 %d bytes)" % len(v)
    return v


# ------------------------------------------------------------------ 執行
def _connect(st, conn_row, write):
    if conn_row:
        return pymysql.connect(host=conn_row["host"], port=int(conn_row["port"]), user=conn_row["user"],
                               password=conn_row["password"], database=conn_row["dbname"], charset="utf8mb4",
                               autocommit=True, connect_timeout=8, read_timeout=60, write_timeout=60,
                               cursorclass=pymysql.cursors.DictCursor)
    who = "dab_rw" if write else "dab_ro"
    ex = st.extra or {}
    if ex.get(who + "_ok") and ex.get(who + "_pw"):
        user, pw = who, ex[who + "_pw"]
    else:
        user, pw = st.user, st.password
    return pymysql.connect(host=st.host, port=int(st.port), user=user, password=pw, database=DATA_DB,
                           charset="utf8mb4", autocommit=True, connect_timeout=8, read_timeout=60,
                           write_timeout=60, cursorclass=pymysql.cursors.DictCursor)


def run(core, st, sql, params=None, conn_name=""):
    """執行一句 SQL。回傳 dict(columns, rows, affected, lastid, kind)。"""
    if not isinstance(sql, str):
        raise BizError("SQL 必須是文字")
    params = list(params or [])
    text, first, n = convert(sql)
    if n != len(params):
        raise BizError("SQL 裡有 %d 個「?」，但參數清單有 %d 個，數量要一樣" % (n, len(params)))
    write = first not in READ_WORDS
    core.need("DATA", 2 if write else 1)
    conn_row = None
    if conn_name and conn_name != "本機積木資料庫":
        conn_row = core.db.row("SELECT * FROM dab_conn WHERE name=%s", (conn_name,))
        if not conn_row:
            raise BizError("找不到資料庫連線「%s」，請管理員到「帳號選單 → 外部資料庫連線」設定" % conn_name)
        if write and conn_row["readonly"]:
            raise BizError("「%s」設定為唯讀，只能查詢（SELECT）" % conn_name)
    params = [json.dumps(p, ensure_ascii=False) if isinstance(p, (list, dict)) else p for p in params]
    try:
        c = _connect(st, conn_row, write)
    except pymysql.err.OperationalError as e:
        raise BizError("無法連線資料庫：%s" % (e.args[1] if len(e.args) > 1 else e))
    try:
        with c.cursor() as cur:
            try:
                affected = cur.execute(text, params or None)
            except pymysql.MySQLError as e:
                msg = e.args[1] if len(e.args) > 1 else str(e)
                raise BizError("SQL 錯誤：%s" % msg)
            cols = [d[0] for d in cur.description] if cur.description else []
            rows = []
            if cols:
                for r in cur.fetchmany(MAX_ROWS):
                    rows.append({k: _plain(v) for k, v in r.items()})
            lastid = cur.lastrowid
    finally:
        c.close()
    if write:
        core.log("sql", conn_name or "本機積木資料庫", text[:900])
    return dict(columns=cols, rows=rows, affected=affected if not cols else len(rows), lastid=lastid or 0,
                kind="read" if cols else "write", truncated=len(rows) >= MAX_ROWS)


def tables(core, st, conn_name=""):
    """列出可用的資料表（給畫面的「資料表清單」）。"""
    r = run(core, st, "SHOW TABLES", [], conn_name)
    return [list(x.values())[0] for x in r["rows"]]


# ------------------------------------------------------------------ 發票簿（存在積木資料庫的 invoice_book，SQL 也查得到）
def invoice_save(core, st, inv):
    core.need("INV", 2)
    number = str(inv.get("number") or "").upper().strip()
    if not re.fullmatch(r"[A-Z]{2}\d{8}", number):
        raise BizError("發票號碼「%s」格式錯誤（應為 2 英文 + 8 數字）" % number)
    items = inv.get("items") or []
    c = _connect(st, None, True)
    try:
        with c.cursor() as cur:
            cur.execute("SELECT created_by FROM invoice_book WHERE number=%s", (number,))
            old = cur.fetchone()
            if old and old["created_by"] not in ("", core.uid) and not core.user["is_admin"]:
                raise BizError("發票號碼 %s 已被 %s 使用" % (number, old["created_by"]))
            cur.execute("REPLACE INTO invoice_book (number, inv_date, buyer_ubn, items, untaxed, tax, total, created_by) "
                        "VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
                        (number, (inv.get("date") or datetime.date.today().isoformat())[:10], inv.get("buyerUBN") or "",
                         json.dumps(items, ensure_ascii=False), int(inv.get("untaxed") or 0), int(inv.get("tax") or 0),
                         int(inv.get("total") or 0), core.uid))
            cur.execute("SELECT COUNT(*) AS n FROM invoice_book")
            n = cur.fetchone()["n"]
    finally:
        c.close()
    core.log("invoice_save", number, str(inv.get("total")))
    return n


def invoice_list(core, st):
    core.need("INV", 1)
    c = _connect(st, None, False)
    try:
        with c.cursor() as cur:
            cur.execute("SELECT number, inv_date, buyer_ubn, items, untaxed, tax, total, created_by FROM invoice_book "
                        "ORDER BY inv_date, number")
            rows = cur.fetchall()
    finally:
        c.close()
    out = []
    for r in rows:
        out.append(dict(number=r["number"], date=_plain(r["inv_date"]), buyerUBN=r["buyer_ubn"],
                        items=json.loads(r["items"] or "[]"), untaxed=r["untaxed"], tax=r["tax"], total=r["total"],
                        by=r["created_by"]))
    return out


def invoice_clear(core, st):
    core.need("INV", 2)
    c = _connect(st, None, True)
    try:
        with c.cursor() as cur:
            if core.user["is_admin"]:
                n = cur.execute("DELETE FROM invoice_book")
            else:
                n = cur.execute("DELETE FROM invoice_book WHERE created_by=%s", (core.uid,))
    finally:
        c.close()
    core.log("invoice_clear", "", str(n))
    return n
