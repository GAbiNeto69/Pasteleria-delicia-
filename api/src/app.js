import express from "express";
import cors from "cors";
import routes from "./routes/index.js";
const app = express();
app.use(
  cors({ origin: process.env.CORS_ORIGINS?.split(",") || false }),
  express.json(),
  express.static("public"),
);
app.use("/api", routes);
app.use((req, res) => res.status(404).json({ error: "Función no disponible" }));
app.use((e, req, res, next) => {
  const code =
    e.status ||
    (e.code === "23505"
      ? 409
      : e.code === "LIMIT_FILE_SIZE"
        ? 413
        : e.code?.startsWith("22")
          ? 400
          : 500);
  if (code === 500) console.error(e.message);
  res
    .status(code)
    .json({
      error: e.status
        ? e.message
        : {
            409: "Correo registrado",
            413: "Máximo 5 MB",
            400: "Datos inválidos",
          }[code] || "Error interno",
    });
});
export default app;
