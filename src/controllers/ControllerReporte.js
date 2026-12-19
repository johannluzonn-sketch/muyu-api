const Reporte = require('../models/modelReporte.js');
const { enviarExcel, enviarPdf } = require('../utils/exportar.js');

const fechaValida = f => /^\d{4}-\d{2}-\d{2}$/.test(f) && !isNaN(Date.parse(f));
const hoyISO = () => new Date().toISOString().slice(0, 10);

// ?desde=AAAA-MM-DD&hasta=AAAA-MM-DD  (por defecto: los últimos 30 días)
function paramsRango(req) {
    const hasta = req.query.hasta ?? hoyISO();
    const desde = req.query.desde ?? new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    if (!fechaValida(desde) || !fechaValida(hasta) || desde > hasta) return null;
    return { valores: [desde, hasta], subtitulo: `Del ${desde} al ${hasta}` };
}

function paramsMinimo(req) {
    const minimo = Number(req.query.minimo ?? 5);
    if (!Number.isInteger(minimo) || minimo < 0) return null;
    return { valores: [minimo], subtitulo: `Productos con ${minimo} unidades o menos` };
}

const sinParams = () => ({ valores: [], subtitulo: 'Estado actual de los pedidos' });

const REPORTES = {
    ventas: {
        titulo: 'Ventas por fecha',
        params: paramsRango,
        consulta: Reporte.ventasPorFecha,
        columnas: [
            { titulo: 'Fecha', campo: 'fecha' },
            { titulo: 'Pedidos', campo: 'pedidos', tipo: 'entero', sumar: true },
            { titulo: 'Total', campo: 'total', tipo: 'dinero', sumar: true },
        ],
    },
    'ventas-por-producto': {
        titulo: 'Ventas por producto',
        params: paramsRango,
        consulta: Reporte.ventasPorProducto,
        columnas: [
            { titulo: 'Producto', campo: 'producto', ancho: 30 },
            { titulo: 'Unidades', campo: 'unidades', tipo: 'entero', sumar: true },
            { titulo: 'Total', campo: 'total', tipo: 'dinero', sumar: true },
        ],
    },
    'pedidos-por-estado': {
        titulo: 'Pedidos por estado',
        params: sinParams,
        consulta: Reporte.pedidosPorEstado,
        columnas: [
            { titulo: 'Estado', campo: 'estado', ancho: 28 },
            { titulo: 'Pedidos', campo: 'pedidos', tipo: 'entero', sumar: true },
            { titulo: 'Total', campo: 'total', tipo: 'dinero', sumar: true },
        ],
    },
    tributario: {
        titulo: 'Reporte tributario',
        params: paramsRango,
        consulta: Reporte.tributario,
        columnas: [
            { titulo: 'Comprobante', campo: 'comprobante', ancho: 18 },
            { titulo: 'Fecha', campo: 'fecha', ancho: 12 },
            { titulo: 'Cliente', campo: 'cliente', ancho: 24 },
            { titulo: 'Cédula/RUC', campo: 'cedula_ruc', ancho: 16 },
            { titulo: 'Base imponible', campo: 'base_imponible', tipo: 'dinero', sumar: true },
            { titulo: 'IVA', campo: 'iva', tipo: 'dinero', sumar: true },
            { titulo: 'Total', campo: 'total', tipo: 'dinero', sumar: true },
            { titulo: 'Banco', campo: 'banco', ancho: 22 },
        ],
    },
    'stock-bajo': {
        titulo: 'Stock bajo',
        params: paramsMinimo,
        consulta: Reporte.stockBajo,
        columnas: [
            { titulo: 'Producto', campo: 'producto', ancho: 30 },
            { titulo: 'Categoría', campo: 'categoria', ancho: 20 },
            { titulo: 'Stock', campo: 'stock', tipo: 'entero' },
        ],
    },
};

// Crea el manejador de cada ruta: JSON por defecto, o ?formato=xlsx|pdf
function manejar(clave) {
    const def = REPORTES[clave];
    return async (req, res) => {
        const formato = req.query.formato;
        if (formato && !['xlsx', 'pdf'].includes(formato)) {
            return res.status(400).json({ error: 'formato debe ser xlsx o pdf' });
        }
        const p = def.params(req);
        if (!p) {
            return res.status(400).json({ error: 'Parámetros inválidos (fechas AAAA-MM-DD, minimo entero)' });
        }
        const filas = await def.consulta(...p.valores);
        if (!formato) return res.json(filas);

        const nombre = `${clave}-${hoyISO()}`;
        if (formato === 'xlsx') return enviarExcel(res, nombre, def.titulo, def.columnas, filas);
        return enviarPdf(res, nombre, def.titulo, p.subtitulo, def.columnas, filas);
    };
}

module.exports = {
    ventas: manejar('ventas'),
    ventasPorProducto: manejar('ventas-por-producto'),
    pedidosPorEstado: manejar('pedidos-por-estado'),
    tributario: manejar('tributario'),
    stockBajo: manejar('stock-bajo'),
};

