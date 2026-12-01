import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, ".env") });

const DB_CONFIG = {
  host: process.env.MYSQL_HOST || "localhost",
  user: process.env.MYSQL_USER || "root",
  password: process.env.MYSQL_PASSWORD,
  decimalNumbers: true,
};

const DB_NAME = process.env.MYSQL_DATABASE || "superpollo";

export const db = mysql.createPool({
  ...DB_CONFIG,
  database: DB_NAME,
});

const MENU_INICIAL = [
  {
    nombre: "Pollo a la broaster",
    imagen: "resources/img/Pollo_Broaster.png",
    productos: [
      { nombre: "1/4 de pollo con papas", precio: 16000 },
      { nombre: "1/2 pollo con papas", precio: 29000 },
      { nombre: "Pollo entero con papas", precio: 54000 },
    ],
  },
  {
    nombre: "Comidas rápidas",
    imagen: "resources/img/Comida_Rapida.png",
    productos: [
      { nombre: "Hamburguesa sencilla", precio: 14000 },
      { nombre: "Hamburguesa doble", precio: 20000 },
      { nombre: "Perro caliente", precio: 10000 },
      { nombre: "Salchipapa", precio: 13000 },
    ],
  },
  {
    nombre: "Alitas de pollo",
    imagen: "resources/img/Alitas_Pollo.png",
    productos: [
      { nombre: "6 alitas BBQ", precio: 18000 },
      { nombre: "12 alitas BBQ", precio: 32000 },
      { nombre: "Alitas picantes x6", precio: 19000 },
    ],
  },
  {
    nombre: "Platos especiales",
    imagen: "resources/img/Platos_Especiales.png",
    productos: [
      { nombre: "Arroz con pollo", precio: 18000 },
      { nombre: "Pechuga a la plancha", precio: 22000 },
      { nombre: "Bandeja SuperPollo", precio: 28000 },
    ],
  },
];

export async function inicializarBD() {
  const conn = await mysql.createConnection(DB_CONFIG);
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await conn.query(`USE \`${DB_NAME}\``);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS usuarios (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(80) NOT NULL,
        email VARCHAR(150) NOT NULL UNIQUE,
        telefono VARCHAR(25) NOT NULL,
        direccion VARCHAR(160) NOT NULL,
        password VARCHAR(255) NOT NULL,
        rol ENUM('admin', 'cliente') NOT NULL DEFAULT 'cliente',
        creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS categorias (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(60) NOT NULL UNIQUE,
        imagen VARCHAR(255) NULL,
        creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS productos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        categoria_id INT NOT NULL,
        nombre VARCHAR(80) NOT NULL,
        precio DECIMAL(10, 2) NOT NULL,
        imagen VARCHAR(255) NULL,
        creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_productos_categoria
          FOREIGN KEY (categoria_id) REFERENCES categorias(id)
          ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS pedidos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        usuario_id INT NOT NULL,
        total DECIMAL(10, 2) NOT NULL,
        estado ENUM('Recibido', 'En preparación', 'Entregado', 'Cancelado') NOT NULL DEFAULT 'Recibido',
        creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_pedidos_usuario
          FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
          ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS detalle_pedidos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        pedido_id INT NOT NULL,
        producto_id INT NULL,
        nombre_producto VARCHAR(80) NOT NULL,
        precio_unitario DECIMAL(10, 2) NOT NULL,
        cantidad INT NOT NULL,
        subtotal DECIMAL(10, 2) NOT NULL,
        CONSTRAINT fk_detalle_pedido
          FOREIGN KEY (pedido_id) REFERENCES pedidos(id)
          ON DELETE CASCADE,
        CONSTRAINT fk_detalle_producto
          FOREIGN KEY (producto_id) REFERENCES productos(id)
          ON DELETE SET NULL
      )
    `);

    const [[{ totalAdmins }]] = await conn.query(
      "SELECT COUNT(*) AS totalAdmins FROM usuarios WHERE rol = 'admin'"
    );
    if (totalAdmins === 0) {
      const hash = await bcrypt.hash("Admin1234", 10);
      await conn.query(
        "INSERT INTO usuarios (nombre, email, telefono, direccion, password, rol) VALUES (?, ?, ?, ?, ?, 'admin')",
        ["Administrador SuperPollo", "admin@superpollo.co", "3168026744", "Aguachica, Cesar", hash]
      );
    }

    const [[{ totalCats }]] = await conn.query(
      "SELECT COUNT(*) AS totalCats FROM categorias"
    );
    if (totalCats === 0) {
      for (const cat of MENU_INICIAL) {
        const [resCat] = await conn.query(
          "INSERT INTO categorias (nombre, imagen) VALUES (?, ?)",
          [cat.nombre, cat.imagen]
        );
        for (const prod of cat.productos) {
          await conn.query(
            "INSERT INTO productos (categoria_id, nombre, precio, imagen) VALUES (?, ?, ?, NULL)",
            [resCat.insertId, prod.nombre, prod.precio]
          );
        }
      }
    }
  } finally {
    await conn.end();
  }
}
