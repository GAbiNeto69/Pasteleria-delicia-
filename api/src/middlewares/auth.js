import jwt from "jsonwebtoken";
import { q, secret, check } from "../config/db.js";
export const auth =
  (...roles) =>
  async (req, res, next) => {
    let id;
    try {
      id = jwt.verify(req.headers.authorization?.split(" ")[1], secret).id;
    } catch {}
    const [user] = id
      ? await q("select id,nombre,rol from usuarios where activo and id=$1", id)
      : [];
    check(user, "Tu sesión venció. Vuelve a ingresar", 401);
    check(
      !roles.length || roles.includes(user.rol),
      "No tienes permiso para esta acción",
      403,
    );
    req.user = user;
    next();
  };
