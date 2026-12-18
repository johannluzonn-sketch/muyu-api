--CREATE DATABASE muyu;

CREATE TABLE clientes (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(100) NOT NULL,
    rol VARCHAR(20) NOT NULL DEFAULT 'cliente',
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categorias (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE productos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    precio NUMERIC(10,2) NOT NULL CHECK (precio > 0),
    stock INTEGER NOT NULL DEFAULT 0
        CONSTRAINT stock_no_negativo CHECK (stock >= 0),
    categoria_id INTEGER NOT NULL REFERENCES categorias(id),
    imagen_url TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE pedidos (
    id SERIAL PRIMARY KEY,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id),
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado VARCHAR(20) NOT NULL DEFAULT 'pendiente',
    total NUMERIC(10,2) NOT NULL DEFAULT 0,
    codigo UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    entregado_en TIMESTAMP
);

CREATE TABLE detalle_pedido (
    id SERIAL PRIMARY KEY,
    pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
    producto_id INTEGER NOT NULL REFERENCES productos(id),
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(10,2) NOT NULL,
    subtotal NUMERIC(10,2) NOT NULL
);



INSERT INTO categorias (nombre) VALUES ('Café molido'), ('Café en grano');

INSERT INTO productos (nombre, precio, stock, categoria_id, imagen_url) VALUES
 ('Loja molido 250 g',    6.50, 40, 1, 'https://placehold.co/400x300/4b2e1e/f5e6d3?text=Loja+molido'),
 ('Intag molido 500 g',  11.90, 30, 1, 'https://placehold.co/400x300/4b2e1e/f5e6d3?text=Intag+molido'),
 ('Loja en grano 250 g',  7.00, 35, 2, 'https://placehold.co/400x300/2f4f3a/f5e6d3?text=Loja+grano'),
 ('Intag en grano 500 g', 12.50, 25, 2, 'https://placehold.co/400x300/2f4f3a/f5e6d3?text=Intag+grano');




