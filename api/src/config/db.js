import "dotenv/config";
import pg from "pg";
import bcrypt from "bcryptjs";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
const env = process.env,
  remote = !!env.DATABASE_URL;
if (
  (remote || env.NODE_ENV === "production") &&
  (!remote || !env.JWT_SECRET || !env.BANK_SECRET)
)
  throw Error("Configura DATABASE_URL, JWT_SECRET y BANK_SECRET");
export const secret = env.JWT_SECRET || crypto.randomUUID(),
  bank = env.BANK_SECRET || "local-demo";
const db = remote
  ? new pg.Pool({ connectionString: env.DATABASE_URL })
  : new PGlite(env.DATA_DIR || "./datos");
for (const n of ["01", "02", "03"]) {
  const sql = readFileSync("sql/" + n + ".sql", "utf8");
  await (remote ? db.query(sql) : db.exec(sql));
}
const query =
  (c) =>
  async (sql, ...params) =>
    (await c.query(sql, params)).rows;
export const q = query(db);
for (const rol of ["ADMIN", "EMPLEADO", "CLIENTE"]) {
  const pass = env[rol + "_PASSWORD"] || (!remote && "Delicia123!");
  if (pass)
    await q(
      "insert into usuarios(nombre,correo,clave,rol) values($1,$2,$3,$4) on conflict do nothing",
      rol.toLowerCase(),
      rol.toLowerCase() + "@delicia.pe",
      bcrypt.hashSync(pass, 10),
      rol,
    );
}
export async function tx(fn) {
  if (!remote) return db.transaction((t) => fn(query(t)));
  const c = await db.connect();
  try {
    await c.query("begin");
    const result = await fn(query(c));
    await c.query("commit");
    return result;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
export function check(condition, message = "Datos incompletos", status = 400) {
  if (!condition) throw Object.assign(Error(message), { status });
}
