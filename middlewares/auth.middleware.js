import jwt from "jsonwebtoken";
import { db } from "../db.js";

// Revisa el token JWT y consulta el rol actual del usuario en MySQL
export async function verificarToken(req, res, next) {
  const header = req.headers.authorization ?? "";
  const [tipo, token] = header.split(" ");

  if (tipo !== "Bearer" || !token) {
    return res.status(401).json({ error: "Falta el token" });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: "Token inválido o vencido" });
  }

  try {
    // Reto de seguridad: leer el rol real desde la base de datos en cada petición
    const [filas] = await db.query(
      "SELECT id, nombre, email, rol FROM usuarios WHERE id = ?",
      [payload.id]
    );
    if (!filas.length) {
      return res.status(401).json({ error: "Usuario no válido" });
    }
    req.usuario = filas[0];
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al verificar el usuario" });
  }
}

// Debe ir DESPUÉS de verificarToken
export function soloAdmin(req, res, next) {
  if (req.usuario?.rol !== "admin") {
    return res.status(403).json({ error: "Solo administradores" });
  }
  next();
}
