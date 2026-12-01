"""權限功能與角色範本。"""

# 權限功能：(代號, 名稱, 說明)；等級 0 無、1 查詢／使用、2 維護
FUNCS = [
    ("PROJ", "積木專案", "等級 1 可開啟、執行自己的專案；等級 2 可新增、儲存、刪除自己的專案"),
    ("SHARE", "共用專案", "等級 1 可開啟別人分享的專案；等級 2 可修改、刪除別人分享的專案"),
    ("DATA", "資料庫", "等級 1 只能查詢（SELECT）；等級 2 可新增、修改、刪除資料與建立資料表"),
    ("INV", "發票", "等級 1 可查看發票簿；等級 2 可把發票存入發票簿、清空自己的發票"),
    ("DEV", "ESP32 裝置", "等級 1 以上可以用 USB 連接、控制 ESP32-S3 開發板"),
    ("SYS", "系統管理", "使用者與權限、外部資料庫連線、公司設定、備份還原、版本更新、操作紀錄"),
]
FUNC_NAMES = {f[0]: f[1] for f in FUNCS}
LEVEL_NAMES = {0: "無", 1: "查詢", 2: "維護"}


def _r(**kw):
    return {f[0]: kw.get(f[0], 0) for f in FUNCS}


ROLES = {
    "系統管理員": {f[0]: 2 for f in FUNCS},
    "老師／開發者": _r(PROJ=2, SHARE=2, DATA=2, INV=2, DEV=2),
    "學生／學習者": _r(PROJ=2, SHARE=1, DATA=1, INV=2, DEV=1),
    "訪客": _r(PROJ=1, SHARE=1, DATA=1, INV=1),
}


def seed_all(db, first=False):
    """每次開啟都會補上缺的參考資料（INSERT IGNORE，不覆蓋使用者修改過的內容）。"""
    db.exec("INSERT IGNORE INTO sys_company (id, name) VALUES (1, '')")
