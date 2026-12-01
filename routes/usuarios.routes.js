import { Router } from "express";
import { db } from "../db.js";
import { verificarToken, soloAdmin } from "../middlewares/auth.middleware.js";
import { errorBD } from "../utils/helpers.js";

const router = Router();

// GET /api/usuarios (solo admin)
router.get("/", verificarToken, soloAdmin, async (_req, res) => {
  try {
    const [filas] = await db.query(
      "SELECT id, nombre, email, telefono, direccion, rol, creado_en FROM usuarios ORDER BY id ASC"
    );
    res.status(200).json(filas);
  } catch (err) {
    errorBD(res, err);
  }
});

export default router;
