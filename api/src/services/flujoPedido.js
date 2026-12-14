import { check } from "../config/db.js";
export async function pedido(q, id, user) {
  const [p] = await q("select * from pedidos where id=$1 for update", id);
  check(
    p && (user?.rol !== "CLIENTE" || user.id === p.usuario),
    "Pedido no encontrado",
    404,
  );
  return p;
}
export async function cambiar(q, p, estado) {
  const allowed = {
    PEND_PAGO: ["PAGADO", "CANCELADO"],
    PAGADO: ["EN_PREPARACION", "CANCELADO"],
    EN_PREPARACION: ["LISTO"],
    LISTO: ["ENTREGADO"],
  };
  check(
    allowed[p.estado]?.includes(estado),
    "No se puede pasar de " + p.estado + " a " + estado,
    409,
  );
  await q("update pedidos set estado=$1 where id=$2", estado, p.id);
  await q(
    "insert into pedido_historial(pedido,estado) values($1,$2)",
    p.id,
    estado,
  );
  if (estado === "PAGADO")
    await q(
      "insert into ordenes(pedido,producto,cantidad) select pedido,producto,cantidad from detalle where pedido=$1",
      p.id,
    );
  if (estado === "CANCELADO")
    await q("update ordenes set estado='CANCELADA' where pedido=$1", p.id);
  return { estado };
}
export async function orden(q, id, { uuid, estado }) {
  check(
    typeof uuid === "string" &&
      /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(uuid),
    "UUID inválido",
  );
  const [o] = await q("select pedido from ordenes where id=$1", id);
  check(o, "Orden inexistente", 404);
  const p = await pedido(q, o.pedido);
  const inserted = await q(
    "insert into operaciones_sync values($1,$2,$3) on conflict do nothing returning uuid",
    uuid,
    id,
    estado,
  );
  if (!inserted.length) {
    check(
      (
        await q(
          "select uuid from operaciones_sync where uuid=$1 and orden=$2 and estado=$3",
          uuid,
          id,
          estado,
        )
      ).length,
      "Operación incompatible",
      409,
    );
    return { estado };
  }
  const [current] = await q("select estado from ordenes where id=$1", id);
  check(
    estado &&
      { PENDIENTE: "EN_PROCESO", EN_PROCESO: "TERMINADA" }[current.estado] ===
        estado,
    "Cambio de orden inválido",
    409,
  );
  await q("update ordenes set estado=$1 where id=$2", estado, id);
  if (p.estado === "PAGADO") await cambiar(q, p, "EN_PREPARACION");
  if (
    !(
      await q(
        "select id from ordenes where pedido=$1 and estado!='TERMINADA'",
        p.id,
      )
    ).length
  )
    await cambiar(q, p, "LISTO");
  return { estado };
}
