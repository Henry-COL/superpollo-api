import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../db.js";
import { verificarToken } from "../middlewares/auth.middleware.js";
import { errorBD } from "../utils/helpers.js";

const router = Router();

function firmarToken(usuario) {
  return jwt.sign(
    { id: usuario.id, email: usuario.email, nombre: usuario.nombre, rol: usuario.rol },
    process.env.JWT_SECRET,
    { expiresIn: "2h" }
  );
}

// POST /api/registro
router.post("/registro", async (req, res) => {
  try {
    const { nombre, email, telefono, direccion, password } = req.body ?? {};
    const correo = typeof email === "string" ? email.trim().toLowerCase() : "";
    const errores = {};

    if (typeof nombre !== "string" || !nombre.trim()) {
      errores.nombre = "Escribe tu nombre completo";
    }
    if (!correo || !correo.includes("@") || !correo.includes(".")) {
      errores.email = "Ingresa un correo electrónico válido";
    }
    if (typeof telefono !== "string" || !telefono.trim()) {
      errores.telefono = "Escribe tu número de teléfono";
    }
    if (typeof direccion !== "string" || !direccion.trim()) {
      errores.direccion = "Escribe tu dirección de entrega";
    }
    if (typeof password !== "string" || password.length < 8) {
      errores.password = "La contraseña debe tener mínimo 8 caracteres";
    }

    if (Object.keys(errores).length > 0) {
      return res.status(400).json({
        error: "Revisa los campos del formulario",
        errores,
      });
    }

    const hash = await bcrypt.hash(password, 10);
    // El rol no se toma del body: todo usuario nuevo es "cliente"
    const [resultado] = await db.query(
      "INSERT INTO usuarios (nombre, email, telefono, direccion, password, rol) VALUES (?, ?, ?, ?, ?, 'cliente')",
      [nombre.trim(), correo, telefono.trim(), direccion.trim(), hash]
    );

    const usuario = {
      id: resultado.insertId,
      nombre: nombre.trim(),
      email: correo,
      telefono: telefono.trim(),
      direccion: direccion.trim(),
      rol: "cliente",
    };

    res.status(201).json({ token: firmarToken(usuario), usuario });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        error: "Ya existe una cuenta con ese correo",
        errores: { email: "Ya existe una cuenta con ese correo" },
      });
    }
    errorBD(res, err);
  }
});

// POST /api/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    const correo = typeof email === "string" ? email.trim().toLowerCase() : "";
    const errores = {};

    if (!correo || !correo.includes("@")) {
      errores.email = "Ingresa un correo electrónico válido";
    }
    if (typeof password !== "string" || !password) {
      errores.password = "Ingresa tu contraseña";
    }

    if (Object.keys(errores).length > 0) {
      return res.status(400).json({
        error: "Revisa los campos del formulario",
        errores,
      });
    }

    const [filas] = await db.query(
      "SELECT id, nombre, email, telefono, direccion, password, rol FROM usuarios WHERE email = ?",
      [correo]
    );

    const row = filas[0];
    const coincide = row ? await bcrypt.compare(password, row.password) : false;
    if (!coincide) {
      return res.status(401).json({ error: "Correo o contraseña incorrectos" });
    }

    const usuario = {
      id: row.id,
      nombre: row.nombre,
      email: row.email,
      telefono: row.telefono,
      direccion: row.direccion,
      rol: row.rol,
    };

    res.status(200).json({ token: firmarToken(usuario), usuario });
  } catch (err) {
    errorBD(res, err);
  }
});

// GET /api/perfil
router.get("/perfil", verificarToken, async (req, res) => {
  try {
    const [filas] = await db.query(
      "SELECT id, nombre, email, telefono, direccion, rol FROM usuarios WHERE id = ?",
      [req.usuario.id]
    );
    if (!filas.length) return res.status(404).json({ error: "Usuario no encontrado" });
    res.status(200).json(filas[0]);
  } catch (err) {
    errorBD(res, err);
  }
});

export default router;
