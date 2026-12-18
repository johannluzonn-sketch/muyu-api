const pool = require('../config/db.js'); 

async function listarProductos(){
    const r = await pool.query(`SELECT p.id, p.nombre, p.precio, p.stock,
                p.categoria_id, p.imagen_url, c.nombre AS categoria
         FROM productos p
         JOIN categorias c ON c.id = p.categoria_id
         WHERE p.activo = true
         ORDER BY p.id`);
    return r.rows;
}

async function obtenerProductoPorId(id){
    const r = await pool.query(`SELECT p.id, p.nombre, p.precio, p.stock,
                p.categoria_id, p.imagen_url, c.nombre AS categoria
         FROM productos p
         JOIN categorias c ON c.id = p.categoria_id
         WHERE p.id = $1 AND p.activo = true`, [id]);
    return r.rows;
}

async function crearProducto(nombre, precio, stock, categoria_id, imagen_url){
    const r = await pool.query('INSERT INTO productos (nombre, precio, stock, categoria_id, imagen_url) VALUES ($1, $2, $3, $4, $5) RETURNING *', [nombre, precio, stock, categoria_id, imagen_url]);
    return r.rows;
}   

async function actualizarProducto(id, nombre, precio, stock ,categoria_id, imagen_url){
    const r = await pool.query(`UPDATE productos SET nombre = $1, precio = $2, stock = $3, categoria_id=$4, imagen_url=$5 WHERE id = $6 AND activo = true RETURNING* `, [nombre, precio, stock, categoria_id, imagen_url, id]);
    return r.rows;
}

 
async function eliminarProducto(id){
    const r = await pool.query(`UPDATE productos SET activo = false
         WHERE id = $1 AND activo = true RETURNING *`, [id]);
    return r.rowCount;
}  

module.exports = {
    listarProductos,
    obtenerProductoPorId,
    crearProducto,
    actualizarProducto,
    eliminarProducto
}





