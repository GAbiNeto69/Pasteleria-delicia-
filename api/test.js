import assert from "node:assert/strict";
process.env.DATA_DIR = "memory://";
process.env.DATABASE_URL = "";
process.env.NODE_ENV = "test";
for (const r of ["ADMIN", "EMPLEADO", "CLIENTE"])
  process.env[r + "_PASSWORD"] = "Delicia123!";
const { default: app } = await import("./src/app.js");
const server = app.listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));
async function call(url, token, body, status = 200) {
  const response = await fetch(
    "http://127.0.0.1:" + server.address().port + "/api/" + url,
    {
      method: url.endsWith("/estado") ? "PATCH" : body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  const data = await response.json();
  assert.equal(response.status, status, url + JSON.stringify(data));
  return data;
}
try {
  await call("salud");
  await call("pedidos", null, null, 401);
  const login = async (u) =>
    (
      await call("auth/login", null, {
        correo: u + "@delicia.pe",
        password: "Delicia123!",
      })
    ).token;
  const a = await login("admin"),
    e = await login("empleado"),
    c = await login("cliente");
  await call("kpis", e, null, 403);
  await call("productos/1/imagen", a, {}, 503);
  const data = {
    fecha: "2099-01-01",
    items: [
      { id: 1, cantidad: 1, precio: 1 },
      { id: 2, cantidad: 2 },
    ],
  };
  const p = await call("pedidos", c, data, 201);
  assert.equal(p.total, 241);
  await call("pedidos/1/estado", a, { estado: "ENTREGADO" }, 409);
  await call(
    "auth/registro",
    null,
    { correo: "otro@delicia.pe", nombre: "Otro", password: "Delicia123!" },
    201,
  );
  await call("pedidos/1", await login("otro"), null, 404);
  const pay = await call("pagos/qr", c, { pedido: p.id });
  for (let i = 0; i < 2; i++) await call("pagos/simular", c, pay);
  const rows = await call("produccion/ordenes", e);
  assert.equal(rows.length, 2);
  for (const o of rows)
    for (const estado of ["EN_PROCESO", "TERMINADA"]) {
      const op = { uuid: crypto.randomUUID(), estado };
      for (let i = 0; i < 2; i++)
        await call("produccion/ordenes/" + o.id + "/estado", e, op);
    }
  assert.equal((await call("pedidos/1", c)).estado, "LISTO");
  await call("pedidos/1/estado", e, { estado: "ENTREGADO" });
  assert.equal((await call("pedidos", a))[0].historial.length, 5);
  assert.equal((await call("kpis", a)).ventas, 241);
  await call("pedidos", c, data, 201);
  await call("pedidos/2/estado", c, { estado: "CANCELADO" });
  console.log(
    "OK · permisos, fotos sin S3, importes, pago, duplicados, cocina, entrega, historial, ventas y cancelación",
  );
} finally {
  server.close();
}
