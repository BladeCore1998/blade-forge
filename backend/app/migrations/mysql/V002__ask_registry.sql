CREATE TABLE IF NOT EXISTS bf_ask_sources_v1 (
    id INT AUTO_INCREMENT PRIMARY KEY, code VARCHAR(32) NOT NULL UNIQUE,
    config JSON NOT NULL, snapshot JSON NOT NULL, revision INT NOT NULL DEFAULT 1,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bf_ask_metrics_v1 (
    source_code VARCHAR(32) NOT NULL, metric_code VARCHAR(32) NOT NULL,
    position_no INT NOT NULL, config JSON NOT NULL, PRIMARY KEY(source_code,metric_code),
    FOREIGN KEY(source_code) REFERENCES bf_ask_sources_v1(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bf_ask_bakery_demo_v1 (
    biz_day DATE NOT NULL COMMENT '经营日期', shop VARCHAR(16) NOT NULL COMMENT '门店',
    sale_path VARCHAR(16) NOT NULL COMMENT '渠道', product VARCHAR(16) NOT NULL COMMENT '烘焙品',
    tickets INT NOT NULL COMMENT '订单量', pieces INT NOT NULL COMMENT '售出数量',
    paid_yuan DECIMAL(14,2) NOT NULL COMMENT '实收元', cost_yuan DECIMAL(14,2) NOT NULL COMMENT '成本元',
    PRIMARY KEY(biz_day,shop,sale_path,product)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 已存在的同名表也必须具备应用所需的列。
SELECT id, code, config, snapshot, revision, updated_at FROM bf_ask_sources_v1 LIMIT 0;
SELECT source_code, metric_code, position_no, config FROM bf_ask_metrics_v1 LIMIT 0;
SELECT biz_day, shop, sale_path, product, tickets, pieces, paid_yuan, cost_yuan FROM bf_ask_bakery_demo_v1 LIMIT 0;
