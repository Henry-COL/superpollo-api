import "dotenv/config";
import express from "express";
import { inicializarBD } from "./db.js";
import { UPLOADS_DIR } from "./utils/helpers.js";
import authRoutes from "./routes/auth.routes.js";
import categoriasRoutes from "./routes/categorias.routes.js";
import productosRoutes from "./routes/productos.routes.js";
import pedidosRoutes from "./routes/pedidos.routes.js";
import usuariosRoutes from "./routes/usuarios.routes.js";

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
  console.error("Falta JWT_SECRET en el archivo .env");
  process.exit(1);
}

// Habilitar CORS para que el front-end pueda consumir la API desde otro puerto
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: "3mb" }));
app.use("/uploads", express.static(UPLOADS_DIR));

app.get("/", (_req, res) => {
  res.json({ mensaje: "API SuperPollo funcionando" });
});

app.use("/api", authRoutes);
app.use("/api/categorias", categoriasRoutes);
app.use("/api/productos", productosRoutes);
app.use("/api/pedidos", pedidosRoutes);
app.use("/api/usuarios", usuariosRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: "Ruta no encontrada" });
});

app.use((err, _req, res, _next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "El JSON enviado no es válido" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "El contenido enviado supera el límite permitido" });
  }
  console.error(err);
  res.status(500).json({ error: "Error interno del servidor" });
});

inicializarBD()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`API SuperPollo lista en http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("No se pudo inicializar la base de datos:", err.message);
    process.exit(1);
  });
