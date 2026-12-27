CREATE TABLE IF NOT EXISTS bf_ask_sales_demo_v1 (
    sold_on CHAR(10) NOT NULL,
    region VARCHAR(12) NOT NULL,
    channel VARCHAR(12) NOT NULL,
    category VARCHAR(12) NOT NULL,
    paid_orders INT NOT NULL, units INT NOT NULL,
    sales_cents BIGINT NOT NULL, cost_cents BIGINT NOT NULL,
    PRIMARY KEY (sold_on, region, channel, category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bf_ask_coffee_demo_v1 (
    sold_on CHAR(10) NOT NULL,
    region VARCHAR(12) NOT NULL,
    channel VARCHAR(12) NOT NULL,
    category VARCHAR(12) NOT NULL,
    paid_orders INT NOT NULL, units INT NOT NULL,
    sales_cents BIGINT NOT NULL, cost_cents BIGINT NOT NULL,
    PRIMARY KEY (sold_on, region, channel, category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bf_ask_cinema_demo_v1 (
    sold_on CHAR(10) NOT NULL,
    region VARCHAR(12) NOT NULL,
    channel VARCHAR(12) NOT NULL,
    category VARCHAR(12) NOT NULL,
    paid_orders INT NOT NULL, units INT NOT NULL,
    sales_cents BIGINT NOT NULL, cost_cents BIGINT NOT NULL,
    PRIMARY KEY (sold_on, region, channel, category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bf_ask_books_demo_v1 (
    sold_on CHAR(10) NOT NULL,
    region VARCHAR(12) NOT NULL,
    channel VARCHAR(12) NOT NULL,
    category VARCHAR(12) NOT NULL,
    paid_orders INT NOT NULL, units INT NOT NULL,
    sales_cents BIGINT NOT NULL, cost_cents BIGINT NOT NULL,
    PRIMARY KEY (sold_on, region, channel, category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 已存在的同名表也必须具备应用所需的列。
SELECT sold_on, region, channel, category, paid_orders, units, sales_cents, cost_cents
FROM bf_ask_sales_demo_v1 LIMIT 0;
SELECT sold_on, region, channel, category, paid_orders, units, sales_cents, cost_cents
FROM bf_ask_coffee_demo_v1 LIMIT 0;
SELECT sold_on, region, channel, category, paid_orders, units, sales_cents, cost_cents
FROM bf_ask_cinema_demo_v1 LIMIT 0;
SELECT sold_on, region, channel, category, paid_orders, units, sales_cents, cost_cents
FROM bf_ask_books_demo_v1 LIMIT 0;
