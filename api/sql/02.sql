create schema if not exists dw;
create schema if not exists ml;
create or replace view dw.tablero as select count(*)::int pedidos,count(*) filter(where estado='LISTO')::int listos, coalesce(sum(total) filter(where estado not in ('CANCELADO','PEND_PAGO')),0) ventas from pedidos;
create or replace view ml.demanda as select fecha,producto,sum(cantidad) unidades from pedidos join detalle on pedidos.id=pedido where estado not in ('CANCELADO','PEND_PAGO') group by fecha,producto;
create or replace view dw.ventas_diarias as select fecha,sum(total) ventas from pedidos where estado not in ('CANCELADO','PEND_PAGO') group by fecha;
