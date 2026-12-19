const Pedido = require('../models/modelPedido.js');
const Producto = require('../models/modelProducto.js');
const QRCode = require('qrcode');
const { randomInt } = require('crypto');

// Validaciones
const idValido = id => Number.isInteger(Number(id)) && Number(id) > 0;
const itemValido = it => it && idValido(it.producto_id) && idValido(it.cantidad);
const codigoValido = c => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c);
const cedulaRucValida = c => /^\d{10}(\d{3})?$/.test(c);
const fechaValida = f => /^\d{4}-\d{2}-\d{2}$/.test(f) && !isNaN(Date.parse(f));

// Arma el pedido completo: cabecera + líneas + pago + historial
async function armarPedido(id, cliente_id) {
    const pedido = await Pedido.obtenerPedido(id, cliente_id);
    if (!pedido) return null;
    const [detalle, pago, seguimiento] = await Promise.all([
        Pedido.obtenerDetalle(id),
        Pedido.obtenerPago(id),
        Pedido.obtenerSeguimiento(id),
    ]);
    return { ...pedido, detalle, pago, seguimiento };
}

// GET /pedidos/bancos  (público)
async function listarBancos(req, res) {
    res.json(await Pedido.listarBancos());
}

// GET /pedidos/estados  (público)
async function listarEstados(req, res) {
    res.json(await Pedido.listarEstados());
}

// POST /pedidos
async function crearPedido(req, res) {
    const { items, pago } = req.body ?? {};
    if (!Array.isArray(items) || items.length === 0 || !items.every(itemValido)) {
        return res.status(400).json({ error: 'Envía items: [{ producto_id, cantidad }]' });
    }
    if (!pago || !idValido(pago.banco_id) || !cedulaRucValida(String(pago.cedula_ruc ?? ''))) {
        return res.status(400).json({
            error: 'Envía pago: { banco_id, cedula_ruc (10 o 13 dígitos) }'
        });
    }
        const datosPago = {
        banco_id: Number(pago.banco_id),
        cedula_ruc: String(pago.cedula_ruc),
        referencia: 'AUT-' + randomInt(100000, 1000000),   // autorización simulada
    };
    try {
        const banco = await Pedido.obtenerBanco(datosPago.banco_id);
        if (!banco) {
            return res.status(400).json({ error: 'El banco seleccionado no existe' });
        }
        for (const it of items) {
            const [producto] = await Producto.obtenerProductoPorId(it.producto_id);
            if (!producto) {
                return res.status(400).json({ error: `El producto ${it.producto_id} no existe` });
            }
        }
        const pedido_id = await Pedido.crearCompra(req.usuario.id, items, datosPago);
        res.status(201).json(await armarPedido(pedido_id, req.usuario.id));
    } catch (error) {
        if (error.status) {
            return res.status(error.status).json({ error: error.message });
        }
        if (error.code === '23514') {   // CHECK de la base (monto, cédula…)
            return res.status(400).json({ error: 'Datos de pago inválidos' });
        }
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
}

// GET /pedidos
async function listarMisPedidos(req, res) {
    res.json(await Pedido.listarPedidosDeCliente(req.usuario.id));
}

// GET /pedidos/:id   (incluye pago/comprobante y seguimiento)
async function obtenerPedido(req, res) {
    const { id } = req.params;
    if (!idValido(id)) return res.status(400).json({ error: 'ID inválido' });

    const pedido = await armarPedido(id, req.usuario.id);
    if (!pedido) return res.status(404).json({ error: 'Pedido no encontrado' });
    res.json(pedido);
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
    res.status(409).json({ error: `No se puede entregar: el pedido ya está ${pedido.estado}` });
}

// PATCH /pedidos/:id/estado   body: { estado, fecha_estimada? }
async function cambiarEstado(req, res) {
    const { id } = req.params;
    const { estado, fecha_estimada } = req.body ?? {};
    if (!idValido(id)) return res.status(400).json({ error: 'ID inválido' });

    const estados = (await Pedido.listarEstados()).map(e => e.nombre);
    if (!estados.includes(estado)) {
        return res.status(400).json({ error: `Estado inválido. Usa: ${estados.join(', ')}` });
    }
    if (fecha_estimada && !fechaValida(fecha_estimada)) {
        return res.status(400).json({ error: 'fecha_estimada debe tener el formato AAAA-MM-DD' });
    }
    const pedido = await Pedido.cambiarEstado(id, estado, fecha_estimada);
    if (!pedido) return res.status(404).json({ error: 'Pedido no encontrado' });
    res.json(pedido);
}

// GET /pedidos/admin/todos
async function listarTodos(req, res) {
    res.json(await Pedido.listarTodos());
}

module.exports = {
    listarBancos,
    listarEstados,
    crearPedido,
    listarMisPedidos,
    obtenerPedido,
    generarQR,
    verificarQR,
    entregarPedido,
    cambiarEstado,
    listarTodos
};

