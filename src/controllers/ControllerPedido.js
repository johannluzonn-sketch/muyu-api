const Pedido = require('../models/modelPedido.js');
const Producto = require('../models/modelProducto.js');
const QRCode = require('qrcode');

// Validaciones
const idValido = id => Number.isInteger(Number(id)) && Number(id) > 0;
const itemValido = it => it && idValido(it.producto_id) && idValido(it.cantidad);
const codigoValido = c => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c);
const ESTADOS = ['pendiente', 'pagado', 'enviado', 'entregado', 'cancelado'];

// POST /pedidos
async function crearPedido(req, res) {
    const { items } = req.body ?? {};
    if (!Array.isArray(items) || items.length === 0 || !items.every(itemValido)) {
        return res.status(400).json({ error: 'Envía items: [{ producto_id, cantidad }]' });
    }
    try {
        for (const it of items) {
            const [producto] = await Producto.obtenerProductoPorId(it.producto_id); // tu modelo devuelve lista
            if (!producto) {
                return res.status(400).json({ error: `El producto ${it.producto_id} no existe` });
            }
        }
        const pedido_id = await Pedido.crearCompra(req.usuario.id, items);
        const pedido = await Pedido.obtenerPedido(pedido_id, req.usuario.id);
        const detalle = await Pedido.obtenerDetalle(pedido_id);
        res.status(201).json({ ...pedido, detalle });
    } catch (error) {
        if (error.status) {
            return res.status(error.status).json({ error: error.message });
        }
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
}

// GET /pedidos
async function listarMisPedidos(req, res) {
    res.json(await Pedido.listarPedidosDeCliente(req.usuario.id));
}

// GET /pedidos/:id
async function obtenerPedido(req, res) {
    const { id } = req.params;
    if (!idValido(id)) return res.status(400).json({ error: 'ID inválido' });

    const pedido = await Pedido.obtenerPedido(id, req.usuario.id);
    if (!pedido) return res.status(404).json({ error: 'Pedido no encontrado' });

    const detalle = await Pedido.obtenerDetalle(id);
    res.json({ ...pedido, detalle });
}

// GET /pedidos/:id/qr
async function generarQR(req, res) {
    const { id } = req.params;
    if (!idValido(id)) return res.status(400).json({ error: 'ID inválido' });

    const pedido = await Pedido.obtenerPedido(id, req.usuario.id);
    if (!pedido) return res.status(404).json({ error: 'Pedido no encontrado' });

    const base = process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`;
    const contenido = `${base}/pedidos/verificar/${pedido.codigo}`;
    const opciones = { errorCorrectionLevel: 'M', margin: 2, width: 300 };

    // ?formato=png devuelve la imagen directa
    if (req.query.formato === 'png') {
        return res.type('png').send(await QRCode.toBuffer(contenido, opciones));
    }
    const qr = await QRCode.toDataURL(contenido, opciones);
    res.json({ pedido_id: pedido.id, estado: pedido.estado, contenido, qr });
}

// GET /pedidos/verificar/:codigo
async function verificarQR(req, res) {
    const { codigo } = req.params;
    if (!codigoValido(codigo)) return res.status(400).json({ error: 'Código QR inválido' });

    const pedido = await Pedido.obtenerPorCodigo(codigo);
    if (!pedido) return res.status(404).json({ error: 'Este QR no corresponde a ningún pedido' });

    const detalle = await Pedido.obtenerDetalle(pedido.id);
    res.json({ ...pedido, detalle });
}

// PATCH /pedidos/verificar/:codigo/entregar
async function entregarPedido(req, res) {
    const { codigo } = req.params;
    if (!codigoValido(codigo)) return res.status(400).json({ error: 'Código QR inválido' });

    const entregado = await Pedido.entregarPorCodigo(codigo);
    if (entregado) return res.json({ mensaje: 'Pedido entregado', pedido: entregado });

    const pedido = await Pedido.obtenerPorCodigo(codigo);
    if (!pedido) return res.status(404).json({ error: 'Este QR no corresponde a ningún pedido' });
    res.status(409).json({ error: `No se puede entregar: el pedido está ${pedido.estado}` });
}

// PATCH /pedidos/:id/estado
async function cambiarEstado(req, res) {
    const { id } = req.params;
    const { estado } = req.body ?? {};
    if (!idValido(id)) return res.status(400).json({ error: 'ID inválido' });
    if (!ESTADOS.includes(estado)) {
        return res.status(400).json({ error: `Estado inválido. Usa: ${ESTADOS.join(', ')}` });
    }
    const pedido = await Pedido.cambiarEstado(id, estado);
    if (!pedido) return res.status(404).json({ error: 'Pedido no encontrado' });
    res.json(pedido);
}

// GET /pedidos/admin/todos
async function listarTodos(req, res) {
    res.json(await Pedido.listarTodos());
}

module.exports = {
    crearPedido,
    listarMisPedidos,
    obtenerPedido,
    generarQR,
    verificarQR,
    entregarPedido,
    cambiarEstado,
    listarTodos
};

