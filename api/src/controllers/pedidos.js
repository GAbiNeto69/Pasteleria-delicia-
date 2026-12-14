import { q, tx, check, bank } from "../config/db.js";
import { pedido, cambiar } from "../services/flujoPedido.js";
import QR from "qrcode";
export async function crear({ user, body: { items, fecha, cliente_nombre } }) {
  const hoy = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Lima",
  }).format();
  check(
    /^\d{4}-\d\d-\d\d$/.test(fecha) && fecha >= hoy,
    "Revisa la fecha de recojo",
  );
  check(
    Array.isArray(items) && items.length && items.length <= 50,
    "Revisa tu cesta",
  );
  return tx(async (sql) => {
    const [p] = await sql(
      "insert into pedidos(usuario,cliente_nombre,fecha) values($1,$2,$3) returning id",
      user.id,
      cliente_nombre?.trim() || user.nombre,
      fecha,
    );
    for (const item of items) {
      check(
        Number.isInteger(item.cantidad) &&
          item.cantidad > 0 &&
          item.cantidad <= 99,
        "Cantidad inválida",
      );
      check(
        (
          await sql(
            "insert into detalle select $1,id,$2,precio from productos where id=$3 returning producto",
            p.id,
            item.cantidad,
            item.id,
          )
        ).length,
        "Producto inexistente",
      );
    }
    await sql(
      "insert into pedido_historial(pedido,estado) values($1,'PEND_PAGO')",
      p.id,
    );
    return (
      await sql(
        "update pedidos set total=(select round(sum(precio*cantidad)::numeric,2) from detalle where pedido=$1) where id=$1 returning id,total,estado",
        p.id,
      )
    )[0];
  });
}
export async function listar({ user, params }) {
  const rows = await q(
    `select p.*,fecha::text as recojo,'DEL-'||lpad(p.id::text,6,'0') codigo,
 (select string_agg(cantidad||' × '||nombre,', ') from detalle join productos on producto=productos.id where pedido=p.id) resumen,
 (select json_agg(h order by momento) from pedido_historial h where pedido=p.id) historial
 from pedidos p where ($1::int is null or usuario=$1) and ($2::int is null or p.id=$2) order by id desc`,
    user.rol === "CLIENTE" ? user.id : null,
    params.id || null,
  );
  if (!params.id) return rows;
  check(rows.length, "Pedido no encontrado", 404);
  return rows[0];
}
export const qr = ({ body, user }) =>
  tx(async (sql) => {
    const p = await pedido(sql, body.pedido, user);
    check(p.estado === "PEND_PAGO", "Pago no disponible", 409);
    const [pay] = await sql(
      "insert into pagos(pedido,referencia) values($1,$2) on conflict(pedido) do update set pedido=excluded.pedido returning referencia",
      p.id,
      crypto.randomUUID(),
    );
    return {
      ...pay,
      total: p.total,
      qr: await QR.toDataURL(
        JSON.stringify({ banco: "Andino DEMO", ...pay, total: p.total }),
      ),
    };
  });
export const pagar = ({ body, user, headers }) =>
  tx(async (sql) => {
    if (!user)
      check(headers["x-bank-secret"] === bank, "Banco no autorizado", 403);
    const [pay] = await sql(
      "select * from pagos where referencia=$1",
      body.referencia,
    );
    check(pay, "Pago inexistente", 404);
    const p = await pedido(sql, pay.pedido, user);
    check(body.total === p.total, "Importe incorrecto");
    if (
      !(
        await sql(
          "update pagos set confirmado=true where pedido=$1 and not confirmado returning pedido",
          p.id,
        )
      ).length
    )
      return { estado: p.estado };
    return cambiar(sql, p, "PAGADO");
  });
