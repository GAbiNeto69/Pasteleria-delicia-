import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import sharp from "sharp";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { q, tx, secret, check } from "../config/db.js";
import { auth } from "../middlewares/auth.js";
import { pedido, cambiar, orden } from "../services/flujoPedido.js";
import * as pedidos from "../controllers/pedidos.js";
const r = Router(),
  staff = auth("ADMIN", "EMPLEADO"),
  admin = auth("ADMIN"),
  all = auth();
const send =
  (fn, status = 200) =>
  async (req, res) =>
    res.status(status).json(await fn(req));
r.get(
  "/salud",
  send(async () => {
    await q("select now()");
    return { estado: "ok" };
  }),
);
r.post(
  "/auth/login",
  send(async ({ body: { correo, password } }) => {
    check(correo && password, "Faltan correo y contraseña");
    const [u] = await q(
      "select * from usuarios where correo=$1 and activo",
      correo.toLowerCase(),
    );
    check(
      u && (await bcrypt.compare(password, u.clave)),
      "Datos de acceso incorrectos",
      401,
    );
    return {
      nombre: u.nombre,
      rol: u.rol,
      token: jwt.sign({ id: u.id }, secret, { expiresIn: "8h" }),
    };
  }),
);
r.post(
  "/auth/registro",
  send(async ({ body: { nombre, correo, password } }) => {
    check(
      nombre?.trim() && /^\S+@\S+\.\S+$/.test(correo) && password?.length >= 8,
      "Revisa tus datos. Usa al menos 8 caracteres",
    );
    await q(
      "insert into usuarios(nombre,correo,clave,rol) values($1,$2,$3,'CLIENTE')",
      nombre,
      correo.toLowerCase(),
      await bcrypt.hash(password, 10),
    );
    return { ok: true };
  }, 201),
);
r.get(
  "/productos",
  send(() => q("select * from productos order by id")),
);
r.post(
  "/productos",
  admin,
  send(async ({ body: { nombre, descripcion, precio, categoria } }) => {
    check(nombre?.trim() && precio > 0 && categoria, "Revisa el producto");
    return (
      await q(
        "insert into productos(nombre,descripcion,precio,categoria) values($1,$2,$3,$4) returning *",
        nombre,
        descripcion,
        precio,
        categoria,
      )
    )[0];
  }, 201),
);
r.post(
  "/productos/:id/imagen",
  admin,
  multer({ limits: { fileSize: 5242880 } }).single("imagen"),
  send(async ({ file, params }) => {
    const env = process.env;
    check(
      env.AWS_ENDPOINT_URL_S3 &&
        env.AWS_REGION &&
        env.AWS_ACCESS_KEY_ID &&
        env.AWS_SECRET_ACCESS_KEY,
      "Almacenamiento sin configurar",
      503,
    );
    check(
      file &&
        ["png", "jpeg"].includes(
          (
            await sharp(file.buffer)
              .metadata()
              .catch(() => ({}))
          ).format,
        ),
      "Usa JPG o PNG",
    );
    const Key = crypto.randomUUID() + ".jpg";
    await new S3Client({
      endpoint: env.AWS_ENDPOINT_URL_S3,
      forcePathStyle: true,
    }).send(
      new PutObjectCommand({
        Bucket: "productos",
        Key,
        Body: await sharp(file.buffer)
          .rotate()
          .resize({ width: 1400, withoutEnlargement: true })
          .jpeg()
          .toBuffer(),
        ContentType: "image/jpeg",
      }),
    );
    return (
      await q(
        "update productos set imagen_url=$1 where id=$2 returning imagen_url",
        (env.PUBLIC_IMAGES_URL || env.AWS_ENDPOINT_URL_S3 + "/productos") +
          "/" +
          Key,
        params.id,
      )
    )[0];
  }),
);
r.get("/pedidos", all, send(pedidos.listar));
r.get("/pedidos/:id", all, send(pedidos.listar));
r.post("/pedidos", all, send(pedidos.crear, 201));
r.patch(
  "/pedidos/:id/estado",
  all,
  send(({ params, user, body }) =>
    tx(async (sql) => {
      const p = await pedido(sql, params.id, user);
      check(
        body.estado === "CANCELADO" ||
          (user.rol !== "CLIENTE" && body.estado === "ENTREGADO"),
        "Cambio no permitido",
        409,
      );
      return cambiar(sql, p, body.estado);
    }),
  ),
);
r.post("/pagos/qr", all, send(pedidos.qr));
r.post("/pagos/webhook", send(pedidos.pagar));
if (!process.env.DATABASE_URL || process.env.DEMO_PAYMENTS === "true")
  r.post("/pagos/simular", all, send(pedidos.pagar));
r.get(
  "/produccion/ordenes",
  staff,
  send(() =>
    q(
      "select o.*,nombre from ordenes o join productos on producto=productos.id order by o.id desc",
    ),
  ),
);
r.patch(
  "/produccion/ordenes/:id/estado",
  staff,
  send(({ params, body }) => tx((sql) => orden(sql, params.id, body))),
);
r.get(
  "/kpis",
  admin,
  send(async () => (await q("select * from dw.tablero"))[0]),
);
export default r;
