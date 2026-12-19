const { Router } = require('express');
const control = require('../controllers/ControllerReporte.js');
const verificarToken = require('../middlewares/verificarToken.js');
const soloAdmin = require('../middlewares/soloAdmin.js');

const routesReporte = Router();

// Todos los reportes son solo para el administrador
routesReporte.use(verificarToken, soloAdmin);

routesReporte.get('/ventas', control.ventas);
routesReporte.get('/ventas-por-producto', control.ventasPorProducto);
routesReporte.get('/pedidos-por-estado', control.pedidosPorEstado);
routesReporte.get('/tributario', control.tributario);
routesReporte.get('/stock-bajo', control.stockBajo);

module.exports = routesReporte;

