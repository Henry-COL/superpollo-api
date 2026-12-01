# SuperPollo API (Back-end)

API REST de **SuperPollo.co** hecha con Node.js, Express, MySQL (`mysql2`), `bcryptjs` y JWT. El front-end se encuentra en su propio repositorio (`superpollo-front`).

## Requisitos

- Node.js 18 o superior
- MySQL (puedes administrarlo con **HeidiSQL**)

## Instalación y ejecución

1. **Base de datos en HeidiSQL:**
   - Abre `database.sql` en HeidiSQL y ejecútalo para crear la base de datos `superpollo` y sus tablas.
   - Al arrancar el servidor por primera vez, si no hay datos cargados, también se crean automáticamente el usuario administrador y las categorías/productos iniciales.

2. **Variables de entorno:**
   - Copia `.env.example` y renómbralo a `.env`.
   - Completa tus credenciales de MySQL y una clave secreta para `JWT_SECRET`.

3. **Instalar dependencias y ejecutar:**
   ```bash
   npm install
   npm run dev
   ```
   La API quedará escuchando en `http://localhost:3000`.

## Seguridad y validaciones

- **Reto implementado (rol desde la base de datos):** El middleware `verificarToken` en `middlewares/auth.middleware.js` valida el JWT y consulta el rol actual del usuario directamente en MySQL en cada petición protegida, en lugar de confiar únicamente en el payload del token.
- **Errores por campo:** Cuando llegan datos inválidos (`400`) o duplicados (`409`), la API responde un objeto `errores` con un mensaje específico por cada campo para que el front-end lo muestre debajo de su input correspondiente.
- **CORS:** Habilitado para permitir peticiones desde el front-end en otro puerto.

## Administrador por defecto

- **Correo:** `admin@superpollo.co`
- **Contraseña:** `Admin1234`

## Endpoints principales (CRUD de 6 operaciones)

- **Autenticación:** `POST /api/registro`, `POST /api/login`, `GET /api/perfil`
- **Categorías:** `GET /api/categorias`, `GET /api/categorias/:id`, `POST /api/categorias`, `PUT /api/categorias/:id`, `PATCH /api/categorias/:id`, `DELETE /api/categorias/:id`
- **Productos:** `GET /api/productos`, `GET /api/productos/:id`, `POST /api/productos`, `PUT /api/productos/:id`, `PATCH /api/productos/:id`, `DELETE /api/productos/:id`
- **Pedidos:** `GET /api/pedidos`, `GET /api/pedidos/:id`, `POST /api/pedidos`, `PATCH /api/pedidos/:id/estado`
- **Usuarios (admin):** `GET /api/usuarios`

En el archivo `SuperPollo.postman_collection.json` está la colección de Postman lista para importar y probar todos los endpoints (incluyendo códigos `200`, `201`, `204`, `400`, `401`, `403`, `404` y errores por campo).
