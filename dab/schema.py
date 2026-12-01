"""資料表定義（唯一來源）：建表 SQL 與欄位中文說明。

兩個資料庫：
* zms_blocks       系統資料庫：使用者、權限、專案、外部連線、操作紀錄（積木的 SQL 碰不到）
* zms_blocks_data  積木資料庫：積木「SQL 查詢／執行」用的練習與工作資料（customers、sales、products、invoice_book…）
"""

# (表名, 中文名稱, [(欄位, SQL 型別與屬性, 中文說明)], 其他限制)
TABLES = [
    ("sys_meta", "系統參數", [
        ("k", "VARCHAR(40) NOT NULL PRIMARY KEY", "參數代號"),
        ("v", "TEXT", "參數值")], []),
    ("sys_company", "單位設定（單一公司）", [
        ("id", "INT NOT NULL PRIMARY KEY", "固定 1"),
        ("name", "VARCHAR(120) NOT NULL DEFAULT ''", "公司名稱（發票預覽的賣方名稱）"),
        ("ubn", "VARCHAR(8) NOT NULL DEFAULT ''", "公司統一編號"),
        ("out_dir", "VARCHAR(400) NOT NULL DEFAULT ''", "下載檔案存放資料夾（空白＝文件\\資料助秘積木）")], []),
    ("sys_user", "使用者", [
        ("uid", "VARCHAR(30) NOT NULL PRIMARY KEY", "帳號"),
        ("name", "VARCHAR(60) NOT NULL", "姓名"),
        ("pw_hash", "VARCHAR(200) NOT NULL", "密碼雜湊（PBKDF2）"),
        ("role", "VARCHAR(30) NOT NULL DEFAULT ''", "角色範本"),
        ("dept", "VARCHAR(30) NOT NULL DEFAULT ''", "部門／班級"),
        ("is_admin", "TINYINT NOT NULL DEFAULT 0", "系統管理員"),
        ("active", "TINYINT NOT NULL DEFAULT 1", "啟用"),
        ("last_login", "DATETIME NULL", "最近登入"),
        ("created_at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP", "建立時間")], []),
    ("sys_user_perm", "使用者權限", [
        ("uid", "VARCHAR(30) NOT NULL", "帳號"),
        ("func", "VARCHAR(10) NOT NULL", "功能代號"),
        ("lvl", "TINYINT NOT NULL DEFAULT 0", "等級 0 無、1 查詢、2 維護")], ["PRIMARY KEY (uid, func)"]),
    ("sys_audit_log", "操作紀錄", [
        ("id", "BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY", "流水號"),
        ("at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP", "時間"),
        ("uid", "VARCHAR(30) NOT NULL DEFAULT ''", "使用者"),
        ("action", "VARCHAR(30) NOT NULL", "動作"),
        ("target", "VARCHAR(80) NOT NULL DEFAULT ''", "對象"),
        ("detail", "TEXT", "內容")], ["KEY ix_at (at)"]),
    ("dab_project", "積木專案", [
        ("id", "INT NOT NULL AUTO_INCREMENT PRIMARY KEY", "流水號"),
        ("name", "VARCHAR(120) NOT NULL", "專案名稱"),
        ("owner", "VARCHAR(30) NOT NULL", "建立人"),
        ("shared", "TINYINT NOT NULL DEFAULT 0", "分享給其他使用者"),
        ("note", "VARCHAR(400) NOT NULL DEFAULT ''", "說明"),
        ("data", "LONGTEXT", "積木內容（Blockly JSON）"),
        ("created_at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP", "建立時間"),
        ("updated_at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP", "最後修改")],
     ["KEY ix_owner (owner)"]),
    ("dab_conn", "外部資料庫連線（例如資料助秘進銷存、會計、人事；帳密只存在電腦端，網頁看不到）", [
        ("name", "VARCHAR(40) NOT NULL PRIMARY KEY", "連線名稱（積木裡選這個名稱）"),
        ("host", "VARCHAR(120) NOT NULL DEFAULT '127.0.0.1'", "主機"),
        ("port", "INT NOT NULL DEFAULT 3306", "連接埠"),
        ("user", "VARCHAR(60) NOT NULL", "帳號"),
        ("password", "VARCHAR(200) NOT NULL DEFAULT ''", "密碼"),
        ("dbname", "VARCHAR(64) NOT NULL", "資料庫名稱"),
        ("readonly", "TINYINT NOT NULL DEFAULT 1", "唯讀（只允許查詢）"),
        ("note", "VARCHAR(200) NOT NULL DEFAULT ''", "說明")], []),
    ("dab_pref", "個人偏好（教學是否看過等）", [
        ("uid", "VARCHAR(30) NOT NULL PRIMARY KEY", "帳號"),
        ("data", "TEXT", "設定（JSON）")], []),
]

# 積木資料庫（zms_blocks_data）的範例資料表：欄位與線上版「模擬資料庫」一致，寫好的 SQL 兩邊都能用
DATA_TABLES = [
    """CREATE TABLE IF NOT EXISTS customers (
  id INT NOT NULL PRIMARY KEY COMMENT '客戶編號',
  name VARCHAR(60) NOT NULL COMMENT '客戶名稱',
  ubn VARCHAR(8) NOT NULL DEFAULT '' COMMENT '統一編號',
  city VARCHAR(20) NOT NULL DEFAULT '' COMMENT '城市'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='客戶'""",
    """CREATE TABLE IF NOT EXISTS sales (
  sale_no VARCHAR(20) NOT NULL PRIMARY KEY COMMENT '銷貨單號',
  sale_date DATE NOT NULL COMMENT '日期',
  customer_id INT NOT NULL COMMENT '客戶編號',
  item VARCHAR(60) NOT NULL COMMENT '品名',
  qty INT NOT NULL DEFAULT 0 COMMENT '數量',
  price INT NOT NULL DEFAULT 0 COMMENT '單價'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='銷貨'""",
    """CREATE TABLE IF NOT EXISTS products (
  code VARCHAR(20) NOT NULL PRIMARY KEY COMMENT '品號',
  name VARCHAR(60) NOT NULL COMMENT '品名',
  category VARCHAR(20) NOT NULL DEFAULT '' COMMENT '類別',
  price INT NOT NULL DEFAULT 0 COMMENT '售價',
  stock INT NOT NULL DEFAULT 0 COMMENT '庫存'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品'""",
    """CREATE TABLE IF NOT EXISTS invoice_book (
  number CHAR(10) NOT NULL PRIMARY KEY COMMENT '發票號碼',
  inv_date DATE NOT NULL COMMENT '發票日期',
  buyer_ubn VARCHAR(8) NOT NULL DEFAULT '' COMMENT '買方統編',
  items TEXT COMMENT '品項（JSON）',
  untaxed INT NOT NULL DEFAULT 0 COMMENT '未稅金額',
  tax INT NOT NULL DEFAULT 0 COMMENT '稅額',
  total INT NOT NULL DEFAULT 0 COMMENT '總計',
  created_by VARCHAR(30) NOT NULL DEFAULT '' COMMENT '開立人',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '開立時間'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='發票簿（發票積木存入的發票）'""",
]

DATA_SEED = [
    ("customers", "INSERT IGNORE INTO customers VALUES (%s,%s,%s,%s)", [
        (1, "晨光咖啡", "04595257", "台北"), (2, "海風書店", "12345675", "高雄"), (3, "山嵐工作室", "", "台中")]),
    ("sales", "INSERT IGNORE INTO sales VALUES (%s,%s,%s,%s,%s,%s)", [
        ("S001", "2026-11-01", 1, "咖啡豆", 10, 450), ("S002", "2026-11-03", 2, "筆記本", 50, 60),
        ("S003", "2026-11-08", 1, "濾紙", 20, 80), ("S004", "2026-11-15", 3, "設計服務", 1, 12000),
        ("S005", "2026-11-20", 2, "書籤", 200, 15)]),
    ("products", "INSERT IGNORE INTO products VALUES (%s,%s,%s,%s,%s)", [
        ("P001", "咖啡豆", "飲品原料", 450, 35), ("P002", "濾紙", "器材", 80, 120), ("P003", "筆記本", "文具", 60, 300),
        ("P004", "書籤", "文具", 15, 800), ("P005", "馬克杯", "器材", 280, 42)]),
]


def ddl():
    out = []
    for name, title, cols, extra in TABLES:
        body = ["  `%s` %s COMMENT '%s'" % (c, t, d.replace("'", "''")) for c, t, d in cols]
        body += ["  " + x for x in extra]
        out.append("CREATE TABLE IF NOT EXISTS `%s` (\n%s\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 "
                   "COLLATE=utf8mb4_unicode_ci COMMENT='%s'" % (name, ",\n".join(body), title.replace("'", "''")))
    return out
