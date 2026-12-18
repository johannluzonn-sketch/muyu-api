// Va después de verificarToken: revisa que el usuario sea admin
function soloAdmin(req, res, next) {
    if (req.usuario?.rol !== 'admin') {
        return res.status(403).json({ error: 'Solo un administrador puede hacer esto' });
    }
    next();
}

module.exports = soloAdmin;
