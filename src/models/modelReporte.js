const pool = require('../config/db.js');

async function ventasPorFecha(desde, hasta) {
    const r = await pool.query(
        `SELECT to_char(p.fecha::date, 'YYYY-MM-DD') AS fecha,
                COUNT(*)::int AS pedidos,
                SUM(p.total)::numeric(10,2) AS total
         FROM pedidos p
         WHERE p.fecha::date BETWEEN $1 AND $2
         GROUP BY p.fecha::date ORDER BY p.fecha::date`, [desde, hasta]);
    return r.rows;
}

async function ventasPorProducto(desde, hasta) {
    const r = await pool.query(
        `SELECT pr.nombre AS producto,
                SUM(d.cantidad)::int AS unidades,
                SUM(d.subtotal)::numeric(10,2) AS total
         FROM detalle_pedido d
         JOIN pedidos p ON p.id = d.pedido_id
         JOIN productos pr ON pr.id = d.producto_id
         WHERE p.fecha::date BETWEEN $1 AND $2
         GROUP BY pr.nombre ORDER BY SUM(d.subtotal) DESC`, [desde, hasta]);
    return r.rows;
}

async function pedidosPorEstado() {
    const r = await pool.query(
        `SELECT e.nombre AS estado,
                COUNT(p.id)::int AS pedidos,
                COALESCE(SUM(p.total), 0)::numeric(10,2) AS total
         FROM estados_pedido e
         LEFT JOIN pedidos p ON p.estado = e.nombre
         GROUP BY e.nombre, e.orden ORDER BY e.orden`);
    return r.rows;
}

async function tributario(desde, hasta) {
    const r = await pool.query(
        `SELECT pg.numero_comprobante AS comprobante,
                to_char(pg.fecha_pago, 'YYYY-MM-DD') AS fecha,
                c.nombre AS cliente,
                pg.cedula_ruc,
                pg.base_imponible, pg.iva, pg.monto AS total,
                b.nombre AS banco
         FROM pagos pg
         JOIN pedidos p ON p.id = pg.pedido_id
         JOIN clientes c ON c.id = p.cliente_id
         JOIN bancos b ON b.id = pg.banco_id
         WHERE pg.fecha_pago::date BETWEEN $1 AND $2
         ORDER BY pg.id`, [desde, hasta]);
    return r.rows;
}

async function stockBajo(minimo) {
    const r = await pool.query(
        `SELECT p.id, p.nombre AS producto, c.nombre AS categoria, p.stock
         FROM productos p JOIN categorias c ON c.id = p.categoria_id
         WHERE p.activo = true AND p.stock <= $1
         ORDER BY p.stock, p.nombre`, [minimo]);
    return r.rows;
}

module.exports = { ventasPorFecha, ventasPorProducto, pedidosPorEstado, tributario, stockBajo };

