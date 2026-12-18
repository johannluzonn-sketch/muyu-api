// llamar un router express
const {Router} = require('express');

//llamamos al controlador de productos 

 const control = require('../controllers/ControllerProducto.js');

 const routesProducto = Router();

 const verificarToken = require('../middlewares/verificarToken.js');
 const soloAdmin = require('../middlewares/soloAdmin.js');
 

 // rutar de productos 
 routesProducto.get('/', control.listarProductos);
 routesProducto.get('/:id', control.obtenerProductoPorId);
 routesProducto.post('/', verificarToken, soloAdmin, control.crearProducto);
 routesProducto.put('/:id', verificarToken, soloAdmin, control.actualizarProducto);
 routesProducto.delete('/:id', verificarToken, soloAdmin, control.eliminarProducto);

 module.exports = routesProducto;

