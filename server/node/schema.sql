-- 範例資料庫（和網頁內「模擬資料庫」相同結構，方便直接切換）
CREATE DATABASE IF NOT EXISTS shop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE shop;

CREATE TABLE IF NOT EXISTS customers (
  id INT PRIMARY KEY,
  name VARCHAR(100) NOT NULL COMMENT '客戶名稱',
  ubn CHAR(8) DEFAULT '' COMMENT '統一編號',
  city VARCHAR(20) DEFAULT '' COMMENT '城市'
);

CREATE TABLE IF NOT EXISTS sales (
  sale_no VARCHAR(20) PRIMARY KEY COMMENT '單號',
  sale_date DATE COMMENT '日期',
  customer_id INT COMMENT '客戶編號',
  item VARCHAR(100) COMMENT '品名',
  qty INT COMMENT '數量',
  price INT COMMENT '單價'
);

CREATE TABLE IF NOT EXISTS invoices (
  invoice_no CHAR(10) PRIMARY KEY COMMENT '發票號碼',
  invoice_date DATE,
  buyer_ubn CHAR(8) DEFAULT '',
  untaxed INT, tax INT, total INT
);

INSERT IGNORE INTO customers VALUES
  (1, '晨光咖啡', '04595257', '台北'), (2, '海風書店', '12345675', '高雄'), (3, '山嵐工作室', '', '台中');
INSERT IGNORE INTO sales VALUES
  ('S001', '2026-11-01', 1, '咖啡豆', 10, 450), ('S002', '2026-11-03', 2, '筆記本', 50, 60),
  ('S003', '2026-11-08', 1, '濾紙', 20, 80), ('S004', '2026-11-15', 3, '設計服務', 1, 12000),
  ('S005', '2026-11-20', 2, '書籤', 200, 15);

-- 建議建立唯讀帳號給 API 使用
-- CREATE USER 'readonly_user'@'%' IDENTIFIED BY '請改成您的密碼';
-- GRANT SELECT ON shop.* TO 'readonly_user'@'%';
