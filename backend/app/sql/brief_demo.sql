-- 虚构书店交易，金额以分记录。包含多行订单、取消订单、跨月与跨渠道交易。
PRAGMA foreign_keys = ON;
CREATE TABLE products (
    id INTEGER PRIMARY KEY,
    category TEXT NOT NULL
);
CREATE TABLE orders (
    id INTEGER PRIMARY KEY,
    ordered_on TEXT NOT NULL,
    region TEXT NOT NULL,
    channel TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('paid', 'cancelled'))
);
CREATE TABLE order_lines (
    order_id INTEGER REFERENCES orders(id),
    product_id INTEGER REFERENCES products(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
    PRIMARY KEY (order_id, product_id)
);

INSERT INTO products VALUES (1, '文学'), (2, '科技'), (3, '少儿');
INSERT INTO orders VALUES
    (101, '2026-01-05', '华东', '线上', 'paid'),
    (102, '2026-01-11', '华南', '门店', 'paid'),
    (103, '2026-01-12', '华东', '线上', 'paid'),
    (104, '2026-01-20', '华东', '线上', 'cancelled'),
    (105, '2026-02-03', '华东', '门店', 'paid'),
    (106, '2026-02-08', '华南', '线上', 'paid'),
    (107, '2026-02-23', '华东', '线上', 'paid'),
    (108, '2026-03-03', '华东', '线上', 'paid'),
    (109, '2026-03-09', '华南', '门店', 'paid'),
    (110, '2026-03-18', '华南', '线上', 'paid'),
    (111, '2026-03-20', '华南', '门店', 'cancelled');
INSERT INTO order_lines VALUES
    (101, 1, 10, 3980), (101, 2, 5, 8000),
    (102, 3, 12, 3500), (103, 1, 4, 5050),
    (104, 2, 50, 9999),
    (105, 2, 6, 7500), (106, 1, 8, 4500), (106, 3, 8, 3000),
    (107, 2, 10, 9000),
    (108, 3, 20, 3200), (109, 1, 10, 4500),
    (110, 2, 5, 9200), (110, 1, 3, 3950),
    (111, 3, 15, 3500);
