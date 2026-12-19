const pool = require('../config/db.js');

// ---------- Consultas de apoyo ----------
async function listarBancos() {
    const r = await pool.query(
        'SELECT id, nombre FROM bancos WHERE activo = true ORDER BY nombre');
    return r.rows;
}
async function obtenerBanco(id) {
    const r = await pool.query(
        'SELECT id, nombre FROM bancos WHERE id = $1 AND activo = true', [id]);
    return r.rows[0];
}
async function listarEstados() {
    const r = await pool.query(
        'SELECT nombre, orden FROM estados_pedido ORDER BY orden');
    return r.rows;
}

// ---------- Pedidos del cliente ----------
async function listarPedidosDeCliente(cliente_id) {
    const r = await pool.query(
        `SELECT p.id, p.fecha, p.estado, p.total, p.fecha_estimada, pg.numero_comprobante
         FROM pedidos p LEFT JOIN pagos pg ON pg.pedido_id = p.id
         WHERE p.cliente_id = $1 ORDER BY p.id DESC`, [cliente_id]);
    return r.rows;
}

// Un pedido: el id Y el dueño deben coincidir
async function obtenerPedido(id, cliente_id) {
    const r = await pool.query(
        `SELECT p.id, p.cliente_id, p.fecha, p.estado, p.total, p.codigo,
                p.fecha_estimada, p.entregado_en, c.nombre AS cliente, c.email
         FROM pedidos p JOIN clientes c ON c.id = p.cliente_id
         WHERE p.id = $1 AND p.cliente_id = $2`, [id, cliente_id]);
    return r.rows[0];
}

async function obtenerDetalle(pedido_id) {
    const r = await pool.query(
        `SELECT d.producto_id, p.nombre AS producto, d.cantidad,
                d.precio_unitario, d.iva_porcentaje, d.subtotal
         FROM detalle_pedido d
         JOIN productos p ON p.id = d.producto_id
         WHERE d.pedido_id = $1 ORDER BY d.id`, [pedido_id]);
    return r.rows;
}

async function obtenerPago(pedido_id) {
    const r = await pool.query(
        `SELECT pg.numero_comprobante, pg.metodo, pg.referencia, pg.cedula_ruc,
                pg.monto, pg.base_imponible, pg.iva, pg.fecha_pago, b.nombre AS banco
         FROM pagos pg JOIN bancos b ON b.id = pg.banco_id
         WHERE pg.pedido_id = $1`, [pedido_id]);
    return r.rows[0];
}

async function obtenerSeguimiento(pedido_id) {
    const r = await pool.query(
        `SELECT estado, fecha, fecha_estimada FROM seguimiento_pedido
         WHERE pedido_id = $1 ORDER BY id`, [pedido_id]);
    return r.rows;
}

// ---------- QR (se conserva el código aunque la interfaz lo oculte) ----------
async function obtenerPorCodigo(codigo) {
    const r = await pool.query(
        `SELECT p.id, p.fecha, p.estado, p.total, p.entregado_en, c.nombre AS cliente
         FROM pedidos p JOIN clientes c ON c.id = p.cliente_id
         WHERE p.codigo = $1`, [codigo]);
    return r.rows[0];
}

async function entregarPorCodigo(codigo) {
    const r = await pool.query(
        `UPDATE pedidos SET estado = 'Entregado', entregado_en = NOW()
         WHERE codigo = $1 AND estado <> 'Entregado'
         RETURNING id, estado, total, entregado_en`, [codigo]);
    return r.rows[0];
}

// ---------- Compra ----------
// Descuenta stock y guarda la línea con el precio y el IVA del producto
async function agregarLinea(client, pedido_id, producto_id, cantidad) {
    const s = await client.query(
        `UPDATE productos SET stock = stock - $2::int
         WHERE id = $1 AND activo = true AND stock >= $2::int
         RETURNING precio, iva_porcentaje`, [producto_id, cantidad]);
    if (!s.rows[0]) {
        const error = new Error(`Stock insuficiente para el producto ${producto_id}`);
        error.status = 409;
        throw error;
    }
    await client.query(
        `INSERT INTO detalle_pedido
             (pedido_id, producto_id, cantidad, precio_unitario, iva_porcentaje, subtotal)
         VALUES ($1, $2, $3::int, $4::numeric, $5::numeric, $4::numeric * $3::int)`,
        [pedido_id, producto_id, cantidad, s.rows[0].precio, s.rows[0].iva_porcentaje]);
}

// Pedido + líneas + pago: o se guarda todo, o no se guarda nada
async function crearCompra(cliente_id, items, pago) {
    const dias = parseInt(process.env.DIAS_ENTREGA, 10) || 3;
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const cab = await client.query(
            `INSERT INTO pedidos (cliente_id, fecha_estimada)
             VALUES ($1, CURRENT_DATE + $2::int) RETURNING id`, [cliente_id, dias]);
        const pedido_id = cab.rows[0].id;

        for (const it of items) {
            await agregarLinea(client, pedido_id, it.producto_id, it.cantidad);
        }

        // El precio incluye IVA: la base se obtiene dividiendo para (1 + IVA)
        const t = await client.query(
            `SELECT SUM(subtotal) AS total,
                    ROUND(SUM(subtotal / (1 + iva_porcentaje / 100)), 2) AS base
             FROM detalle_pedido WHERE pedido_id = $1`, [pedido_id]);
        const { total, base } = t.rows[0];

        await client.query('UPDATE pedidos SET total = $2 WHERE id = $1', [pedido_id, total]);
                await client.query(
            `INSERT INTO pagos
                 (pedido_id, banco_id, metodo, referencia, cedula_ruc, monto, base_imponible, iva)
             VALUES ($1, $2, 'tarjeta', $3, $4, $5::numeric, $6::numeric, $5::numeric - $6::numeric)`,
            [pedido_id, pago.banco_id, pago.referencia, pago.cedula_ruc, total, base]);

        await client.query('COMMIT');
        return pedido_id;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

// ---------- Administración ----------
async function listarTodos() {
    const r = await pool.query(
        `SELECT p.id, p.fecha, p.estado, p.total, p.fecha_estimada, p.entregado_en,
                c.nombre AS cliente, pg.numero_comprobante, b.nombre AS banco
         FROM pedidos p
         JOIN clientes c ON c.id = p.cliente_id
         LEFT JOIN pagos pg ON pg.pedido_id = p.id
         LEFT JOIN bancos b ON b.id = pg.banco_id
         ORDER BY p.id DESC`);
    return r.rows;
}

// El trigger de la base registra el cambio en seguimiento_pedido
async function cambiarEstado(id, estado, fecha_estimada) {
    const r = await pool.query(
        `UPDATE pedidos
         SET estado = $1,
             fecha_estimada = COALESCE($3::date, fecha_estimada),
             entregado_en = CASE WHEN $1::varchar = 'Entregado' THEN NOW() ELSE entregado_en END
         WHERE id = $2 RETURNING *`, [estado, id, fecha_estimada ?? null]);
    return r.rows[0];
}

module.exports = {
    listarBancos,
    obtenerBanco,
    listarEstados,
    listarPedidosDeCliente,
    obtenerPedido,
    obtenerDetalle,
    obtenerPago,
    obtenerSeguimiento,
    obtenerPorCodigo,
    entregarPorCodigo,
    crearCompra,
    listarTodos,
    cambiarEstado
};

