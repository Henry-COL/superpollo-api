import { Router } from "express";
import { db } from "../db.js";
import { verificarToken, soloAdmin } from "../middlewares/auth.middleware.js";
import { guardarImagen, validarIdParam, errorBD } from "../utils/helpers.js";

const router = Router();
router.param("id", validarIdParam("del producto"));

function validarProductoCompleto(body) {
  const errores = {};
  const catId = Number(body.categoria_id);
  const precio = Number(body.precio);

  if (!Number.isInteger(catId) || catId < 1) {
    errores.categoria_id = "Selecciona una categoría válida";
  }
  if (typeof body.nombre !== "string" || !body.nombre.trim()) {
    errores.nombre = "Escribe el nombre del producto";
  }
  if (!Number.isFinite(precio) || precio < 1) {
    errores.precio = "El precio debe ser mayor a 0";
  }

  return {
    errores,
    datos: {
      categoria_id: catId,
      nombre: typeof body.nombre === "string" ? body.nombre.trim() : "",
      precio,
    },
  };
}

// GET /api/productos
router.get("/", async (req, res) => {
  try {
    const { cat, max } = req.query;
    const condiciones = [];
    const params = [];

    if (cat && cat !== "all") {
      const catId = Number(cat);
      if (!Number.isInteger(catId) || catId < 1) {
        return res.status(400).json({ error: "El parámetro cat debe ser un número entero válido" });
      }
      condiciones.push("p.categoria_id = ?");
      params.push(catId);
    }
    if (max !== undefined) {
      const precioMax = Number(max);
      if (Number.isNaN(precioMax) || precioMax < 0) {
        return res.status(400).json({ error: "El parámetro max debe ser >= 0" });
      }
      condiciones.push("p.precio <= ?");
      params.push(precioMax);
    }

    const where = condiciones.length ? `WHERE ${condiciones.join(" AND ")}` : "";
    const [filas] = await db.query(
      `SELECT p.id, p.categoria_id, p.nombre, p.precio, p.imagen,
              c.nombre AS categoria_nombre, c.imagen AS categoria_imagen
       FROM productos p
       JOIN categorias c ON c.id = p.categoria_id
       ${where}
       ORDER BY p.id ASC`,
      params
    );
    res.status(200).json(filas);
  } catch (err) {
    errorBD(res, err);
  }
});

// GET /api/productos/:id
router.get("/:id", async (req, res) => {
  try {
    const [filas] = await db.query(
      `SELECT p.id, p.categoria_id, p.nombre, p.precio, p.imagen,
              c.nombre AS categoria_nombre, c.imagen AS categoria_imagen
       FROM productos p
       JOIN categorias c ON c.id = p.categoria_id
       WHERE p.id = ?`,
      [req.params.id]
    );
    if (!filas.length) return res.status(404).json({ error: "Producto no encontrado" });
    res.status(200).json(filas[0]);
  } catch (err) {
    errorBD(res, err);
  }
});

// POST /api/productos
router.post("/", verificarToken, soloAdmin, async (req, res) => {
  try {
    const body = req.body ?? {};
    const { errores, datos } = validarProductoCompleto(body);

    if (Object.keys(errores).length > 0) {
      return res.status(400).json({ error: "Revisa los campos del formulario", errores });
    }

    const [cat] = await db.query("SELECT id FROM categorias WHERE id = ?", [datos.categoria_id]);
    if (!cat.length) {
      return res.status(404).json({
        error: "La categoría no existe",
        errores: { categoria_id: "La categoría seleccionada no existe" },
      });
    }

    const rutaImg = await guardarImagen(body.imagen);
    const [resultado] = await db.query(
      "INSERT INTO productos (categoria_id, nombre, precio, imagen) VALUES (?, ?, ?, ?)",
      [datos.categoria_id, datos.nombre, datos.precio, rutaImg]
    );

    res.status(201).json({
      id: resultado.insertId,
      categoria_id: datos.categoria_id,
      nombre: datos.nombre,
      precio: datos.precio,
      imagen: rutaImg,
    });
  } catch (err) {
    errorBD(res, err);
  }
});

// PUT /api/productos/:id
router.put("/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    const body = req.body ?? {};
    const { errores, datos } = validarProductoCompleto(body);

    if (Object.keys(errores).length > 0) {
      return res.status(400).json({ error: "Revisa los campos del formulario", errores });
    }

    const [actual] = await db.query("SELECT * FROM productos WHERE id = ?", [req.params.id]);
    if (!actual.length) return res.status(404).json({ error: "Producto no encontrado" });

    const [cat] = await db.query("SELECT id FROM categorias WHERE id = ?", [datos.categoria_id]);
    if (!cat.length) {
      return res.status(404).json({
        error: "La categoría no existe",
        errores: { categoria_id: "La categoría seleccionada no existe" },
      });
    }

    const rutaImg = (await guardarImagen(body.imagen)) ?? actual[0].imagen;
    await db.query(
      "UPDATE productos SET categoria_id = ?, nombre = ?, precio = ?, imagen = ? WHERE id = ?",
      [datos.categoria_id, datos.nombre, datos.precio, rutaImg, req.params.id]
    );

    res.status(200).json({
      id: Number(req.params.id),
      categoria_id: datos.categoria_id,
      nombre: datos.nombre,
      precio: datos.precio,
      imagen: rutaImg,
    });
  } catch (err) {
    errorBD(res, err);
  }
});

// PATCH /api/productos/:id
router.patch("/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    const body = req.body ?? {};
    const camposPermitidos = ["categoria_id", "nombre", "precio", "imagen"];
    const camposRecibidos = Object.keys(body);

    if (
      camposRecibidos.length === 0 ||
      camposRecibidos.some((c) => !camposPermitidos.includes(c))
    ) {
      return res.status(400).json({
        error: "Envía al menos un campo válido: categoria_id, nombre, precio o imagen",
      });
    }

    const [actual] = await db.query("SELECT * FROM productos WHERE id = ?", [req.params.id]);
    if (!actual.length) return res.status(404).json({ error: "Producto no encontrado" });

    const errores = {};
    let categoriaId = actual[0].categoria_id;
    let nombre = actual[0].nombre;
    let precio = actual[0].precio;

    if (body.categoria_id !== undefined) {
      const catId = Number(body.categoria_id);
      if (!Number.isInteger(catId) || catId < 1) {
        errores.categoria_id = "Selecciona una categoría válida";
      } else {
        categoriaId = catId;
      }
    }

    if (body.nombre !== undefined) {
      if (typeof body.nombre !== "string" || !body.nombre.trim()) {
        errores.nombre = "Escribe el nombre del producto";
      } else {
        nombre = body.nombre.trim();
      }
    }

    if (body.precio !== undefined) {
      const valPrecio = Number(body.precio);
      if (!Number.isFinite(valPrecio) || valPrecio < 1) {
        errores.precio = "El precio debe ser mayor a 0";
      } else {
        precio = valPrecio;
      }
    }

    if (Object.keys(errores).length > 0) {
      return res.status(400).json({ error: "Revisa los campos del formulario", errores });
    }

    if (body.categoria_id !== undefined) {
      const [cat] = await db.query("SELECT id FROM categorias WHERE id = ?", [categoriaId]);
      if (!cat.length) {
        return res.status(404).json({
          error: "La categoría no existe",
          errores: { categoria_id: "La categoría seleccionada no existe" },
        });
      }
    }

    const rutaImg = body.imagen !== undefined ? (await guardarImagen(body.imagen)) ?? actual[0].imagen : actual[0].imagen;
    await db.query(
      "UPDATE productos SET categoria_id = ?, nombre = ?, precio = ?, imagen = ? WHERE id = ?",
      [categoriaId, nombre, precio, rutaImg, req.params.id]
    );

    res.status(200).json({
      id: Number(req.params.id),
      categoria_id: categoriaId,
      nombre,
      precio,
      imagen: rutaImg,
    });
  } catch (err) {
    errorBD(res, err);
  }
});

// DELETE /api/productos/:id
router.delete("/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    const [resultado] = await db.query("DELETE FROM productos WHERE id = ?", [req.params.id]);
    if (!resultado.affectedRows) return res.status(404).json({ error: "Producto no encontrado" });
    res.status(204).end();
  } catch (err) {
    errorBD(res, err);
  }
});

export default router;
