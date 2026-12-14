create table if not exists usuarios(id serial primary key, nombre text, correo text unique, clave text, rol text, activo boolean default true);
create table if not exists productos(id serial primary key,nombre text,descripcion text,precio float8 check(precio>0),imagen_url text,categoria text);
create table if not exists pedidos(id serial primary key,usuario int references usuarios,cliente_nombre text,fecha date,total float8,estado text default 'PEND_PAGO' check(estado in ('PEND_PAGO','PAGADO','EN_PREPARACION','LISTO','ENTREGADO','CANCELADO')));
create table if not exists detalle(pedido int references pedidos,producto int references productos,cantidad int,precio float8);
create table if not exists pedido_historial(pedido int references pedidos,estado text,momento timestamptz default now());
create table if not exists pagos(pedido int primary key references pedidos,referencia text unique,confirmado boolean default false);
create table if not exists ordenes(id serial primary key,pedido int references pedidos,producto int references productos,cantidad int,estado text default 'PENDIENTE' check(estado in ('PENDIENTE','EN_PROCESO','TERMINADA','CANCELADA')));
create table if not exists operaciones_sync(uuid uuid primary key,orden int,estado text);
