const pool = require('../config/db.js');   // tu carpeta se llama config

// Mis pedidos: solo los del cliente del token
async function listarPedidosDeCliente(cliente_id){
    const r = await pool.query(
        `SELECT id, fecha, estado, total FROM pedidos
         WHERE cliente_id = $1 ORDER BY id DESC`, [cliente_id]);
    return r.rows;
}

// Un pedido: el id Y el dueño deben coincidir
async function obtenerPedido(id, cliente_id){
    const r = await pool.query(
        `SELECT id, cliente_id, fecha, estado, total, codigo FROM pedidos
         WHERE id = $1 AND cliente_id = $2`, [id, cliente_id]);
    return r.rows[0];
}

// Las líneas del pedido con el nombre del producto
async function obtenerDetalle(pedido_id){
    const r = await pool.query(
        `SELECT d.producto_id, p.nombre AS producto,
                d.cantidad, d.precio_unitario, d.subtotal
         FROM detalle_pedido d
         JOIN productos p ON p.id = d.producto_id
         WHERE d.pedido_id = $1 ORDER BY d.id`, [pedido_id]);
    return r.rows;
}

// Lo que ve quien escanea el QR
async function obtenerPorCodigo(codigo) {
    const r = await pool.query(
        `SELECT p.id, p.fecha, p.estado, p.total, p.entregado_en, c.nombre AS cliente
         FROM pedidos p JOIN clientes c ON c.id = p.cliente_id
         WHERE p.codigo = $1`, [codigo]);
    return r.rows[0];
}

// Entregar: solo se puede una vez
async function entregarPorCodigo(codigo) {
    const r = await pool.query(
        `UPDATE pedidos SET estado = 'entregado', entregado_en = NOW()
         WHERE codigo = $1 AND estado IN ('pendiente', 'pagado', 'enviado')
         RETURNING id, estado, total, entregado_en`, [codigo]);
    return r.rows[0];
}

// Descuenta el stock y guarda una línea del pedido
async function agregarLinea(client, pedido_id, producto_id, cantidad) {
    const s = await client.query(
        `UPDATE productos SET stock = stock - $2::int
         WHERE id = $1 AND activo = true AND stock >= $2::int
         RETURNING precio`, [producto_id, cantidad]);
    if (!s.rows[0]) {
        const error = new Error(`Stock insuficiente para el producto ${producto_id}`);
        error.status = 409;
        throw error;
    }
    await client.query(
        `INSERT INTO detalle_pedido
             (pedido_id, producto_id, cantidad, precio_unitario, subtotal)
         VALUES ($1, $2, $3::int, $4::numeric, $4::numeric * $3::int)`,
        [pedido_id, producto_id, cantidad, s.rows[0].precio]);
}

// Crea el pedido completo: o se guarda todo, o no se guarda nada
async function crearCompra(cliente_id, items) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const cab = await client.query(
            'INSERT INTO pedidos (cliente_id) VALUES ($1) RETURNING id', [cliente_id]);
        const pedido_id = cab.rows[0].id;
        for (const it of items) {
            await agregarLinea(client, pedido_id, it.producto_id, it.cantidad);
        }
        await client.query(
            `UPDATE pedidos SET total = (SELECT SUM(subtotal) FROM detalle_pedido
             WHERE pedido_id = $1) WHERE id = $1`, [pedido_id]);
        await client.query('COMMIT');
        return pedido_id;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

async function listarTodos() {
    const r = await pool.query(
        `SELECT p.id, p.fecha, p.estado, p.total, p.entregado_en, c.nombre AS cliente
         FROM pedidos p JOIN clientes c ON c.id = p.cliente_id ORDER BY p.id DESC`);
    return r.rows;
}

async function cambiarEstado(id, estado) {
    const r = await pool.query(
        'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *', [estado, id]);
    return r.rows[0];
}

module.exports = {
    listarPedidosDeCliente,
    obtenerPedido,
    obtenerDetalle,
    obtenerPorCodigo,
    entregarPorCodigo,
    crearCompra,
    listarTodos,
    cambiarEstado
};
