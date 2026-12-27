-- 关联问数的独立模拟业务。门店编码特意不声明外键，用于验证候选关系。
CREATE TABLE IF NOT EXISTS bf_ask_rel_stores (
    store_code VARCHAR(12) PRIMARY KEY COMMENT '门店编码',
    store_name VARCHAR(30) NOT NULL COMMENT '门店|门店名称',
    city VARCHAR(18) NOT NULL COMMENT '城市',
    district VARCHAR(18) NOT NULL COMMENT '大区|区域'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='门店';

CREATE TABLE IF NOT EXISTS bf_ask_rel_customers (
    customer_id INT PRIMARY KEY COMMENT '客户编号|客户数|购买人数|用户数',
    tier VARCHAR(16) NOT NULL COMMENT '会员等级|会员层级',
    acquisition VARCHAR(16) NOT NULL COMMENT '获客来源|客户来源'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='客户';

CREATE TABLE IF NOT EXISTS bf_ask_rel_products (
    product_id INT PRIMARY KEY COMMENT '商品编号|商品数',
    product_name VARCHAR(32) NOT NULL COMMENT '商品|商品名称',
    category VARCHAR(16) NOT NULL COMMENT '品类|商品分类|类别',
    brand VARCHAR(16) NOT NULL COMMENT '品牌'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品';

CREATE TABLE IF NOT EXISTS bf_ask_rel_orders (
    order_id INT PRIMARY KEY COMMENT '订单编号|订单量|订单数',
    customer_id INT NOT NULL COMMENT '客户编号',
    store_code VARCHAR(12) NOT NULL COMMENT '门店编码',
    placed_on DATE NOT NULL COMMENT '下单日期',
    channel VARCHAR(18) NOT NULL COMMENT '销售渠道|渠道',
    paid_total DECIMAL(13,2) NOT NULL COMMENT '订单金额(元)|订单总额|整单金额',
    freight DECIMAL(8,2) NOT NULL COMMENT '运费(元)',
    KEY (placed_on), KEY (store_code),
    FOREIGN KEY (customer_id) REFERENCES bf_ask_rel_customers(customer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='订单';

CREATE TABLE IF NOT EXISTS bf_ask_rel_lines (
    order_id INT NOT NULL COMMENT '订单编号',
    line_no SMALLINT NOT NULL COMMENT '行号',
    product_id INT NOT NULL COMMENT '商品编号',
    quantity INT NOT NULL COMMENT '销量(件)|件数|销售数量',
    line_amount DECIMAL(12,2) NOT NULL COMMENT '销售额(元)|营业额|实收金额|销售金额|收入',
    gross_profit DECIMAL(12,2) NOT NULL COMMENT '毛利额(元)|利润|毛利',
    PRIMARY KEY (order_id, line_no),
    FOREIGN KEY (order_id) REFERENCES bf_ask_rel_orders(order_id),
    FOREIGN KEY (product_id) REFERENCES bf_ask_rel_products(product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='订单明细';

SELECT l.line_amount, l.gross_profit, o.paid_total, s.city, p.category, c.tier
FROM bf_ask_rel_lines l JOIN bf_ask_rel_orders o ON l.order_id = o.order_id
JOIN bf_ask_rel_customers c ON o.customer_id = c.customer_id
JOIN bf_ask_rel_products p ON l.product_id = p.product_id
JOIN bf_ask_rel_stores s ON o.store_code = s.store_code LIMIT 0;
