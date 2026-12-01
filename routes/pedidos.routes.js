import { Router } from "express";
import { db } from "../db.js";
import { verificarToken, soloAdmin } from "../middlewares/auth.middleware.js";
import { validarIdParam, errorBD } from "../utils/helpers.js";

const router = Router();
router.param("id", validarIdParam("del pedido"));
const ESTADOS_PEDIDO = ["Recibido", "En preparación", "Entregado", "Cancelado"];

// GET /api/pedidos
router.get("/", verificarToken, async (req, res) => {
  try {
    const esAdmin = req.usuario.rol === "admin";
    const where = esAdmin ? "" : "WHERE p.usuario_id = ?";
    const params = esAdmin ? [] : [req.usuario.id];

    const [pedidos] = await db.query(
      `SELECT p.id, p.usuario_id, p.total, p.estado, p.creado_en,
              u.nombre AS cliente_nombre, u.email AS cliente_email,
              u.telefono AS cliente_telefono, u.direccion AS cliente_direccion
       FROM pedidos p
       JOIN usuarios u ON u.id = p.usuario_id
       ${where}
       ORDER BY p.creado_en DESC, p.id DESC`,
      params
    );

    if (!pedidos.length) return res.status(200).json([]);

    const ids = pedidos.map((p) => p.id);
    const [detalles] = await db.query(
      `SELECT pedido_id, producto_id, nombre_producto, precio_unitario, cantidad, subtotal
       FROM detalle_pedidos
       WHERE pedido_id IN (?)`,
      [ids]
    );

    const porPedido = new Map();
    for (const d of detalles) {
      if (!porPedido.has(d.pedido_id)) porPedido.set(d.pedido_id, []);
      porPedido.get(d.pedido_id).push(d);
    }

    res.status(200).json(pedidos.map((p) => ({ ...p, items: porPedido.get(p.id) || [] })));
  } catch (err) {
    errorBD(res, err);
  }
});

// GET /api/pedidos/:id
router.get("/:id", verificarToken, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [pedidos] = await db.query(
      `SELECT p.id, p.usuario_id, p.total, p.estado, p.creado_en,
              u.nombre AS cliente_nombre, u.email AS cliente_email,
              u.telefono AS cliente_telefono, u.direccion AS cliente_direccion
       FROM pedidos p
       JOIN usuarios u ON u.id = p.usuario_id
       WHERE p.id = ?`,
      [id]
    );
    if (!pedidos.length) return res.status(404).json({ error: "Pedido no encontrado" });

    const pedido = pedidos[0];
    if (req.usuario.rol !== "admin" && pedido.usuario_id !== req.usuario.id) {
      return res.status(403).json({ error: "No tienes permiso para ver este pedido" });
    }

    const [items] = await db.query(
      `SELECT producto_id, nombre_producto, precio_unitario, cantidad, subtotal
       FROM detalle_pedidos
       WHERE pedido_id = ?`,
      [id]
    );

    res.status(200).json({ ...pedido, items });
  } catch (err) {
    errorBD(res, err);
  }
});

// POST /api/pedidos
router.post("/", verificarToken, async (req, res) => {
  const { items } = req.body ?? {};
  if (!Array.isArray(items) || !items.length) {
    return res.status(400).json({
      error: "Agrega al menos un producto a tu pedido",
      errores: { items: "Agrega al menos un producto a tu pedido" },
    });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const ids = items.map((i) => Number(i.producto_id)).filter(Number.isInteger);
    if (ids.length !== items.length) {
      await conn.rollback();
      return res.status(400).json({
        error: "Productos inválidos en el pedido",
        errores: { items: "Hay productos inválidos en el carrito" },
      });
    }

    const [productosBD] = await conn.query(
      "SELECT id, nombre, precio FROM productos WHERE id IN (?)",
      [ids]
    );
    const mapaProd = new Map(productosBD.map((p) => [p.id, p]));

    let total = 0;
    const lineas = [];
    for (const item of items) {
      const prod = mapaProd.get(Number(item.producto_id));
      const cantidad = Number(item.cantidad);
      if (!prod || !Number.isInteger(cantidad) || cantidad < 1) {
        await conn.rollback();
        return res.status(400).json({
          error: "Un producto del carrito ya no está disponible o la cantidad es inválida",
          errores: { items: "Verifica los productos y cantidades del carrito" },
        });
      }
      const subtotal = prod.precio * cantidad;
      total += subtotal;
      lineas.push([prod.id, prod.nombre, prod.precio, cantidad, subtotal]);
    }

    const [resPedido] = await conn.query(
      "INSERT INTO pedidos (usuario_id, total, estado) VALUES (?, ?, 'Recibido')",
      [req.usuario.id, total]
    );

    for (const [prodId, nombre, precio, cantidad, subtotal] of lineas) {
      await conn.query(
        "INSERT INTO detalle_pedidos (pedido_id, producto_id, nombre_producto, precio_unitario, cantidad, subtotal) VALUES (?, ?, ?, ?, ?, ?)",
        [resPedido.insertId, prodId, nombre, precio, cantidad, subtotal]
      );
    }

    await conn.commit();
    res.status(201).json({ id: resPedido.insertId, total, estado: "Recibido" });
  } catch (err) {
    await conn.rollback();
    errorBD(res, err);
  } finally {
    conn.release();
  }
});

// PATCH /api/pedidos/:id/estado
router.patch("/:id/estado", verificarToken, soloAdmin, async (req, res) => {
  try {
    const { estado } = req.body ?? {};
    if (!ESTADOS_PEDIDO.includes(estado)) {
      return res.status(400).json({
        error: "Estado de pedido no válido",
        errores: { estado: "Selecciona un estado válido" },
      });
    }
    const [resultado] = await db.query(
      "UPDATE pedidos SET estado = ? WHERE id = ?",
      [estado, req.params.id]
    );
    if (!resultado.affectedRows) return res.status(404).json({ error: "Pedido no encontrado" });
    res.status(200).json({ id: Number(req.params.id), estado });
  } catch (err) {
    errorBD(res, err);
  }
});

export default router;
