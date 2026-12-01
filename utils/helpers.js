import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.join(__dirname, "..", "uploads");

// Guarda una imagen base64 en /uploads y devuelve su ruta pública
export async function guardarImagen(imagen) {
  if (!imagen || typeof imagen !== "string") return null;
  const match = imagen.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const nombreArchivo = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.png`;
  await fs.writeFile(path.join(UPLOADS_DIR, nombreArchivo), Buffer.from(match[1], "base64"));
  return `/uploads/${nombreArchivo}`;
}

// Valida que :id sea un entero positivo; si no, responde 400
export function validarIdParam(articuloNombre) {
  return (req, res, next) => {
    const raw = String(req.params.id ?? "");
    const id = Number(raw);
    if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ error: `El id ${articuloNombre} no es válido` });
    }
    next();
  };
}

// Formato uniforme para errores en la base de datos
export function errorBD(res, err) {
  console.error(err);
  res.status(500).json({ error: "Error en la base de datos" });
}
