const { Router } = require('express');

const control = require('../controllers/ControllerPedido.js');
const verificarToken = require('../middlewares/verificarToken.js');
const soloAdmin = require('../middlewares/soloAdmin.js');

const routesPedido = Router();

// Ruta libre: es lo que abre el celular al escanear el QR
routesPedido.get('/verificar/:codigo', control.verificarQR);

// Solo admin
routesPedido.patch('/verificar/:codigo/entregar', verificarToken, soloAdmin, control.entregarPedido);
routesPedido.get('/admin/todos', verificarToken, soloAdmin, control.listarTodos);
routesPedido.patch('/:id/estado', verificarToken, soloAdmin, control.cambiarEstado);

// Cualquier cliente con sesión
routesPedido.post('/', verificarToken, control.crearPedido);
routesPedido.get('/', verificarToken, control.listarMisPedidos);
routesPedido.get('/:id/qr', verificarToken, control.generarQR);
// Rutas libres: las usa el formulario de pago y el panel
routesPedido.get('/bancos', control.listarBancos);
routesPedido.get('/estados', control.listarEstados);

routesPedido.get('/:id', verificarToken, control.obtenerPedido);

module.exports = routesPedido;
