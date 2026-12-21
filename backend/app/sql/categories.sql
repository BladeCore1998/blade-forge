SELECT p.category AS 品类,
       CAST(strftime('%m', o.ordered_on) AS INTEGER) || ' 月' AS 月份,
       o.channel AS 渠道, o.region AS 区域,
       SUM(l.quantity * l.price_cents) / 100.0 AS 销售额,
       SUM(l.quantity) AS 销量
FROM orders AS o
JOIN order_lines AS l ON l.order_id = o.id
JOIN products AS p ON p.id = l.product_id
WHERE o.status = 'paid'
GROUP BY p.category, strftime('%Y-%m', o.ordered_on), o.channel, o.region
ORDER BY p.category, MIN(o.ordered_on), o.channel, o.region;
