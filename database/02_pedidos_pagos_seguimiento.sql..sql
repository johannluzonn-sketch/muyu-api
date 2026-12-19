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

SELECT COUNT(*) FROM pedidos;

--==============================---
--==============================---
--==============================---


CREATE TABLE bancos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(80) NOT NULL UNIQUE,
    activo BOOLEAN NOT NULL DEFAULT TRUE
);
INSERT INTO bancos (nombre) VALUES
 ('Banco Pichincha'), ('Banco Guayaquil'), ('Banco del Pacífico'), ('Produbanco');

CREATE TABLE estados_pedido (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(40) NOT NULL UNIQUE,
    orden INTEGER NOT NULL UNIQUE
);
INSERT INTO estados_pedido (nombre, orden) VALUES
 ('Pedido recibido', 1), ('Entregado al transportista', 2), ('En reparto', 3), ('Entregado', 4);

ALTER TABLE pedidos ALTER COLUMN estado TYPE VARCHAR(40);
ALTER TABLE pedidos ALTER COLUMN estado SET DEFAULT 'Pedido recibido';
ALTER TABLE pedidos ADD CONSTRAINT fk_pedidos_estado
    FOREIGN KEY (estado) REFERENCES estados_pedido(nombre);
ALTER TABLE pedidos ADD COLUMN fecha_estimada DATE;

ALTER TABLE productos ADD COLUMN iva_porcentaje NUMERIC(4,2) NOT NULL DEFAULT 15
    CHECK (iva_porcentaje >= 0);
ALTER TABLE detalle_pedido ADD COLUMN iva_porcentaje NUMERIC(4,2) NOT NULL DEFAULT 0;


--==============================--
--==============================---
--==============================---

CREATE SEQUENCE comprobante_seq START 1;

CREATE TABLE pagos (
    id SERIAL PRIMARY KEY,
    pedido_id INTEGER NOT NULL UNIQUE REFERENCES pedidos(id),
    banco_id INTEGER NOT NULL REFERENCES bancos(id),
    metodo VARCHAR(30) NOT NULL DEFAULT 'transferencia',
    referencia VARCHAR(60),
    cedula_ruc VARCHAR(13) NOT NULL
        CHECK (cedula_ruc ~ '^[0-9]{10}([0-9]{3})?$'),
    monto NUMERIC(10,2) NOT NULL CHECK (monto > 0),
    base_imponible NUMERIC(10,2) NOT NULL,
    iva NUMERIC(10,2) NOT NULL,
    numero_comprobante VARCHAR(20) NOT NULL UNIQUE
        DEFAULT ('MUYU-' || lpad(nextval('comprobante_seq')::text, 8, '0')),
    fecha_pago TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE seguimiento_pedido (
    id SERIAL PRIMARY KEY,
    pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
    estado VARCHAR(40) NOT NULL REFERENCES estados_pedido(nombre),
    fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_estimada DATE
);

CREATE OR REPLACE FUNCTION registrar_seguimiento() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO seguimiento_pedido (pedido_id, estado, fecha_estimada)
        VALUES (NEW.id, NEW.estado, NEW.fecha_estimada);
    ELSIF NEW.estado IS DISTINCT FROM OLD.estado THEN
        INSERT INTO seguimiento_pedido (pedido_id, estado, fecha_estimada)
        VALUES (NEW.id, NEW.estado, NEW.fecha_estimada);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_seguimiento
AFTER INSERT OR UPDATE OF estado ON pedidos
FOR EACH ROW EXECUTE FUNCTION registrar_seguimiento();


--==============================--
--==============================---
--==============================---

INSERT INTO pedidos (cliente_id, total) VALUES (1, 10) RETURNING id;
UPDATE pedidos SET estado = 'En reparto' WHERE id = (SELECT MAX(id) FROM pedidos);
SELECT * FROM seguimiento_pedido ORDER BY id;


TRUNCATE pedidos, seguimiento_pedido, detalle_pedido, pagos RESTART IDENTITY CASCADE;


SELECT * FROM pagos;
SELECT * FROM seguimiento_pedido ORDER BY id;
SELECT id, nombre, stock FROM productos WHERE id = 1;






























