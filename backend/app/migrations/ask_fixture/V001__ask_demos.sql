CREATE TABLE IF NOT EXISTS bf_ask_sales_demo_v1 (
    sold_on CHAR(10) NOT NULL,
    region VARCHAR(12) NOT NULL,
    channel VARCHAR(12) NOT NULL,
    category VARCHAR(12) NOT NULL,
    paid_orders INT NOT NULL, units INT NOT NULL,
    sales_cents BIGINT NOT NULL, cost_cents BIGINT NOT NULL,
    PRIMARY KEY (sold_on, region, channel, category)
);
CREATE TABLE bf_ask_coffee_demo_v1 AS SELECT * FROM bf_ask_sales_demo_v1;
CREATE TABLE bf_ask_cinema_demo_v1 AS SELECT * FROM bf_ask_sales_demo_v1;
CREATE TABLE bf_ask_books_demo_v1 AS SELECT * FROM bf_ask_sales_demo_v1;
