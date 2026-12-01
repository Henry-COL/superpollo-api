import { Router } from "express";
import { db } from "../db.js";
import { verificarToken, soloAdmin } from "../middlewares/auth.middleware.js";
import { guardarImagen, validarIdParam, errorBD } from "../utils/helpers.js";

const router = Router();
router.param("id", validarIdParam("de la categoría"));

// GET /api/categorias
router.get("/", async (_req, res) => {
  try {
    const [filas] = await db.query(`
      SELECT c.id, c.nombre, c.imagen, COUNT(p.id) AS total_productos
      FROM categorias c
      LEFT JOIN productos p ON p.categoria_id = c.id
      GROUP BY c.id
      ORDER BY c.id ASC
    `);
    res.status(200).json(filas);
  } catch (err) {
    errorBD(res, err);
  }
});

// GET /api/categorias/:id
router.get("/:id", async (req, res) => {
  try {
    const [filas] = await db.query(
      `SELECT c.id, c.nombre, c.imagen, COUNT(p.id) AS total_productos
       FROM categorias c
       LEFT JOIN productos p ON p.categoria_id = c.id
       WHERE c.id = ?
       GROUP BY c.id`,
      [req.params.id]
    );
    if (!filas.length) return res.status(404).json({ error: "Categoría no encontrada" });
    res.status(200).json(filas[0]);
  } catch (err) {
    errorBD(res, err);
  }
});

// POST /api/categorias
router.post("/", verificarToken, soloAdmin, async (req, res) => {
  try {
    const { nombre, imagen } = req.body ?? {};
    const errores = {};

    if (typeof nombre !== "string" || !nombre.trim()) {
      errores.nombre = "Escribe el nombre de la categoría";
    }
    if (Object.keys(errores).length > 0) {
      return res.status(400).json({ error: "Revisa los campos del formulario", errores });
    }

    const rutaImg = await guardarImagen(imagen);
    const [resultado] = await db.query(
      "INSERT INTO categorias (nombre, imagen) VALUES (?, ?)",
      [nombre.trim(), rutaImg]
    );
    res.status(201).json({
      id: resultado.insertId,
      nombre: nombre.trim(),
      imagen: rutaImg,
      total_productos: 0,
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        error: "Ya existe una categoría con ese nombre",
        errores: { nombre: "Ya existe una categoría con ese nombre" },
      });
    }
    errorBD(res, err);
  }
});

// PUT /api/categorias/:id
router.put("/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    const { nombre, imagen } = req.body ?? {};
    const errores = {};

    if (typeof nombre !== "string" || !nombre.trim()) {
      errores.nombre = "Escribe el nombre de la categoría";
    }
    if (Object.keys(errores).length > 0) {
      return res.status(400).json({ error: "Revisa los campos del formulario", errores });
    }

    const [actual] = await db.query("SELECT * FROM categorias WHERE id = ?", [req.params.id]);
    if (!actual.length) return res.status(404).json({ error: "Categoría no encontrada" });

    const rutaImg = (await guardarImagen(imagen)) ?? actual[0].imagen;
    await db.query(
      "UPDATE categorias SET nombre = ?, imagen = ? WHERE id = ?",
      [nombre.trim(), rutaImg, req.params.id]
    );
    res.status(200).json({ id: Number(req.params.id), nombre: nombre.trim(), imagen: rutaImg });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        error: "Ya existe una categoría con ese nombre",
        errores: { nombre: "Ya existe una categoría con ese nombre" },
      });
    }
    errorBD(res, err);
  }
});

// PATCH /api/categorias/:id
router.patch("/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    const body = req.body ?? {};
    const camposPermitidos = ["nombre", "imagen"];
    const camposRecibidos = Object.keys(body);

    if (
      camposRecibidos.length === 0 ||
      camposRecibidos.some((c) => !camposPermitidos.includes(c))
    ) {
      return res.status(400).json({
        error: "Envía al menos un campo válido: nombre o imagen",
      });
    }

    const [actual] = await db.query("SELECT * FROM categorias WHERE id = ?", [req.params.id]);
    if (!actual.length) return res.status(404).json({ error: "Categoría no encontrada" });

    const errores = {};
    let nombre = actual[0].nombre;
    if (body.nombre !== undefined) {
      if (typeof body.nombre !== "string" || !body.nombre.trim()) {
        errores.nombre = "Escribe el nombre de la categoría";
      } else {
        nombre = body.nombre.trim();
      }
    }

    if (Object.keys(errores).length > 0) {
      return res.status(400).json({ error: "Revisa los campos del formulario", errores });
    }

    const rutaImg = body.imagen !== undefined ? (await guardarImagen(body.imagen)) ?? actual[0].imagen : actual[0].imagen;
    await db.query(
      "UPDATE categorias SET nombre = ?, imagen = ? WHERE id = ?",
      [nombre, rutaImg, req.params.id]
    );

    res.status(200).json({ id: Number(req.params.id), nombre, imagen: rutaImg });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        error: "Ya existe una categoría con ese nombre",
        errores: { nombre: "Ya existe una categoría con ese nombre" },
      });
    }
    errorBD(res, err);
  }
});

// DELETE /api/categorias/:id
router.delete("/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    const [resultado] = await db.query("DELETE FROM categorias WHERE id = ?", [req.params.id]);
    if (!resultado.affectedRows) return res.status(404).json({ error: "Categoría no encontrada" });
    res.status(204).end();
  } catch (err) {
    errorBD(res, err);
  }
});

export default router;
