//llamar a express
const express = require('express');

//llamar a las rutas
const routesProducto = require('./routes/routesProducto.js');
const routesCategoria = require('./routes/routesCategoria.js');
const routesAuth = require('./routes/routesAuth.js');
const routesPedido = require('./routes/routesPedido.js');
const routesReporte = require('./routes/routesReporte.js');

// crear una app de express
const app = express();
app.use(express.json());

// CORS: permite que Angular (puerto 4200) llame a la API        // NUEVO
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', process.env.FRONT_URL || 'http://localhost:4200');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
    if (req.method === 'OPTIONS') {
        return res.sendStatus(204);
    }
    next();
});

//rutas
app.use('/productos', routesProducto);
app.use('/categorias', routesCategoria);
app.use('/auth', routesAuth);
app.use('/pedidos', routesPedido);
app.use('/reportes', routesReporte);
// RUTAS NO ENCONTRADAS                                          // NUEVO
app.use((req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
});

//Manejo de errores
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Error interno del servidor' });
});

//Sirve para exportar la aplicacion
module.exports = app;