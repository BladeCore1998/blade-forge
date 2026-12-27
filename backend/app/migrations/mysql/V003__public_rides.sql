CREATE TABLE IF NOT EXISTS bf_ask_public_rides_v1 (
    ride_day DATE NOT NULL COMMENT '业务日期', station VARCHAR(20) NOT NULL COMMENT '站点',
    pass_type VARCHAR(20) NOT NULL COMMENT '渠道', bike_type VARCHAR(20) NOT NULL COMMENT '车型',
    paid_orders INT NOT NULL COMMENT '订单量', units INT NOT NULL COMMENT '骑行次数',
    sales_cents BIGINT NOT NULL COMMENT '实收分', cost_cents BIGINT NOT NULL COMMENT '成本分',
    PRIMARY KEY(ride_day,station,pass_type,bike_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 已存在的同名表也必须具备应用所需的列。
SELECT ride_day, station, pass_type, bike_type, paid_orders, units, sales_cents, cost_cents
FROM bf_ask_public_rides_v1 LIMIT 0;
