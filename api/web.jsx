import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  CakeSlice,
  ShoppingBag,
  Plus,
  Minus,
  UserRound,
  X,
  Heart,
  ArrowRight,
  Search,
  Store,
  Check,
  RefreshCw,
  ChefHat,
} from "lucide-react";
const money = (n) => "S/ " + n.toFixed(2),
  today = () =>
    new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" }).format();
function App() {
  const [products, set] = state([]),
    [bag, cart] = state({}),
    [fav, like] = state(JSON.parse(localStorage.likes || "[]")),
    [modal, show] = state(""),
    [user, login] = state(JSON.parse(sessionStorage.user || "null")),
    [cat, filter] = state("Todos"),
    [query, search] = state(""),
    [error, msg] = state(""),
    [orders, list] = state([]),
    [pay, qr] = state(null),
    [busy, lock] = state(false);
  const [kitchen, produce] = state([]),
    [metrics, kpis] = state(null);
  const staff = user && user.rol !== "CLIENTE";
  async function refreshKitchen() {
    produce(await api("produccion/ordenes"));
    if (user.rol === "ADMIN") kpis(await api("kpis"));
    open("Producción");
  }
  const items = products.filter((p) => bag[p.id]),
    total = items.reduce((s, p) => s + bag[p.id] * p.precio, 0),
    count = items.reduce((s, p) => s + bag[p.id], 0);
  function open(m) {
    msg("");
    show(m);
  }
  function add(id, n) {
    cart((b) => ({ ...b, [id]: Math.max(0, Math.min(99, (b[id] || 0) + n)) }));
  }
  async function api(path, body, method = body ? "POST" : "GET") {
    const response = await fetch("/api/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + user?.token,
      },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) {
      if (response.status === 401 && user) {
        sessionStorage.clear();
        login(null);
        show("Ingresar");
      }
      throw Error(data.error);
    }
    return data;
  }
  function run(fn) {
    if (busy) return;
    lock(true);
    msg("");
    fn()
      .catch((e) =>
        msg(e instanceof TypeError ? "Sin conexión con la API" : e.message),
      )
      .finally(() => lock(false));
  }
  useEffect(() => {
    run(async () => set(await api("productos")));
    document.onkeydown = (e) => {
      if (e.key === "Escape") open("");
    };
  }, []);
  async function history() {
    list(await api("pedidos"));
    open("Mis pedidos");
  }
  async function payment(p) {
    qr(await api("pagos/qr", { pedido: p.id }));
    open("Pago QR");
  }
  const visible = products.filter(
    (p) =>
      (cat === "Todos" ||
        cat === p.categoria ||
        (cat === "Favoritos" && fav.includes(p.id))) &&
      p.nombre.toLowerCase().includes(query.toLowerCase()),
  );
  const step = (p) => (
    <div className="step">
      <button aria-label="Quitar" onClick={() => add(p.id, -1)}>
        <Minus />
      </button>
      {bag[p.id]}
      <button aria-label="Añadir" onClick={() => add(p.id, 1)}>
        <Plus />
      </button>
    </div>
  );
  return (
    <>
      <header>
        <nav>
          <a className="logo" href="#">
            <CakeSlice />
            Delicia
          </a>
          <button
            className="active"
            onClick={() => document.querySelector("main").scrollIntoView()}
          >
            Catálogo
          </button>
          <button onClick={() => (user ? run(history) : open("Ingresar"))}>
            Mis pedidos
          </button>
          {staff && (
            <button
              className="kitchen"
              aria-label="Producción"
              onClick={() => run(refreshKitchen)}
            >
              <ChefHat />
              <span>Producción</span>
            </button>
          )}
          <button
            className="account"
            aria-label="Cuenta"
            onClick={() => open(user ? "Mi cuenta" : "Ingresar")}
          >
            <UserRound />
            <span>{user?.nombre || "Ingresar"}</span>
          </button>
          <button className="solid" onClick={() => open("Mi cesta")}>
            <ShoppingBag />
            <span>Mi cesta</span> {count}
          </button>
        </nav>
      </header>
      <section className="hero">
        <small>✦　PASTELERÍA ARTESANAL</small>
        <h1>
          Chocolate
          <br />
          intenso
        </h1>
        <p>Bizcocho de cacao y ganache de chocolate.</p>
        <button
          className="solid"
          disabled={!products.length}
          onClick={() => {
            add(products[0].id, 1);
            open("Mi cesta");
          }}
        >
          Añadir por {products.length && money(products[0].precio)}{" "}
          <ArrowRight />
        </button>
      </section>
      <main>
        <div className="row">
          <h2>Nuestros postres</h2>
          <label>
            <Search />
            <input
              placeholder="Buscar postres"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        </div>
        <div className="tabs">
          {[
            ...new Set([
              "Todos",
              ...products.map((p) => p.categoria),
              "Favoritos",
            ]),
          ].map((c) => (
            <button
              key={c}
              className={cat === c ? "selected" : ""}
              onClick={() => filter(c)}
            >
              {c === "Favoritos" && <Heart />}
              {c}
            </button>
          ))}
        </div>
        {!modal && error && <p role="alert">{error}</p>}
        <div className="grid">
          {visible.map((p) => (
            <article key={p.id}>
              <div className="pic">
                <img
                  src={p.imagen_url || products[0].imagen_url}
                  alt={p.nombre}
                />
                <button
                  aria-label="Favorito"
                  aria-pressed={fav.includes(p.id)}
                  onClick={() => {
                    let a = fav.includes(p.id)
                      ? fav.filter((x) => x !== p.id)
                      : [...fav, p.id];
                    like(a);
                    localStorage.likes = JSON.stringify(a);
                  }}
                >
                  <Heart fill={fav.includes(p.id) ? "currentColor" : "none"} />
                </button>
              </div>
              <div className="info">
                <h3>{p.nombre}</h3>
                <p>{p.descripcion}</p>
                <div className="row">
                  <strong>{money(p.precio)}</strong>
                  {bag[p.id] ? (
                    step(p)
                  ) : (
                    <button
                      className="round"
                      aria-label={"Añadir " + p.nombre}
                      onClick={() => add(p.id, 1)}
                    >
                      <Plus />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
        {!visible.length && !error && (
          <p>{busy ? "Cargando…" : "No hay postres en esta selección."}</p>
        )}
      </main>
      {modal && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) open("");
          }}
        >
          <aside role="dialog" aria-label={modal}>
            <div className="row">
              <h2>{modal}</h2>
              <button aria-label="Cerrar" onClick={() => open("")}>
                <X />
              </button>
            </div>
            {modal === "Mi cesta" &&
              (count ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!user) return open("Ingresar");
                    const fecha = e.target.fecha.value;
                    run(async () => {
                      const p = await api("pedidos", {
                        fecha,
                        items: items.map((i) => ({
                          id: i.id,
                          cantidad: bag[i.id],
                        })),
                      });
                      cart({});
                      await payment(p);
                    });
                  }}
                >
                  {items.map((p) => (
                    <div className="line" key={p.id}>
                      <img src={p.imagen_url} />
                      <div>
                        {p.nombre}
                        <br />
                        {money(p.precio * bag[p.id])}
                      </div>
                      {step(p)}
                    </div>
                  ))}
                  <b>
                    <Store /> Recojo en tienda
                  </b>
                  <input
                    aria-label="Fecha de recojo"
                    required
                    name="fecha"
                    type="date"
                    defaultValue={today()}
                    min={today()}
                  />
                  <h3>Total　{money(total)}</h3>
                  <button className="solid" disabled={busy}>
                    {user ? "Confirmar pedido" : "Ingresar para continuar"}{" "}
                    <ArrowRight />
                  </button>
                </form>
              ) : (
                <p>Tu cesta está vacía.</p>
              ))}
            {["Ingresar", "Crear cuenta"].includes(modal) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = Object.fromEntries(new FormData(e.target));
                  run(async () => {
                    if (data.nombre) await api("auth/registro", data);
                    const u = await api("auth/login", data);
                    sessionStorage.user = JSON.stringify(u);
                    login(u);
                    open(count ? "Mi cesta" : "");
                  });
                }}
              >
                {modal === "Crear cuenta" && (
                  <input name="nombre" required placeholder="Nombre" />
                )}
                <input
                  type="email"
                  name="correo"
                  placeholder="Correo electrónico"
                  required
                />
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  placeholder="Contraseña (mínimo 8 caracteres)"
                />
                <button className="solid" disabled={busy}>
                  {modal}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    open(modal === "Ingresar" ? "Crear cuenta" : "Ingresar")
                  }
                >
                  {modal === "Ingresar" ? "Crear cuenta" : "Ya tengo cuenta"}
                </button>
              </form>
            )}
            {modal === "Mi cuenta" && (
              <>
                <p>
                  {user.nombre} · {user.rol}
                </p>
                <button
                  onClick={() => {
                    sessionStorage.clear();
                    login(null);
                    open("");
                  }}
                >
                  Cerrar sesión
                </button>
              </>
            )}
            {modal === "Pago QR" && (
              <center>
                <h3>Banco Andino · Simulación</h3>
                <img width="235" src={pay.qr} />
                <h2>{money(pay.total)}</h2>
                <p>Demostración sin movimiento de dinero.</p>
                <button
                  className="solid"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api("pagos/simular", {
                        total: pay.total,
                        referencia: pay.referencia,
                      });
                      await history();
                    })
                  }
                >
                  <Check />
                  Simular pago
                </button>
              </center>
            )}
            {modal === "Producción" && (
              <>
                <button onClick={() => run(refreshKitchen)}>
                  <RefreshCw />
                  Actualizar
                </button>
                {metrics && user.rol === "ADMIN" && (
                  <div className="stats">
                    <small>VENTAS ACUMULADAS</small>
                    <h2>{money(metrics.ventas)}</h2>
                    {metrics.pedidos} pedidos · {metrics.listos} listos
                  </div>
                )}
                {!kitchen.length && <p>No hay órdenes de producción.</p>}
                {kitchen.map((o) => (
                  <section key={o.id}>
                    <small>
                      PEDIDO #{o.pedido} · {o.estado.replaceAll("_", " ")}
                    </small>
                    <h3>
                      {o.cantidad} × {o.nombre}
                    </h3>
                    {["PENDIENTE", "EN_PROCESO"].includes(o.estado) && (
                      <button
                        disabled={busy}
                        className="solid"
                        onClick={() =>
                          run(async () => {
                            await api(
                              "produccion/ordenes/" + o.id + "/estado",
                              {
                                estado:
                                  o.estado === "PENDIENTE"
                                    ? "EN_PROCESO"
                                    : "TERMINADA",
                                uuid: crypto.randomUUID(),
                              },
                              "PATCH",
                            );
                            await refreshKitchen();
                          })
                        }
                      >
                        {o.estado === "PENDIENTE"
                          ? "Iniciar preparación"
                          : "Terminar"}
                      </button>
                    )}
                  </section>
                ))}
              </>
            )}
            {modal === "Mis pedidos" && (
              <>
                <button onClick={() => run(history)}>
                  <RefreshCw />
                  Actualizar
                </button>
                {!orders.length && <p>Aún no tienes pedidos.</p>}
                {orders.map((o) => (
                  <section key={o.id}>
                    <h3>
                      {o.codigo} · {money(o.total)}
                    </h3>
                    <b>{o.estado.replaceAll("_", " ")}</b>
                    <p>{o.resumen}</p>Recojo el {o.recojo}
                    <div className="tabs">
                      {staff && o.estado === "LISTO" && (
                        <button
                          className="solid"
                          onClick={() =>
                            run(async () => {
                              await api(
                                "pedidos/" + o.id + "/estado",
                                { estado: "ENTREGADO" },
                                "PATCH",
                              );
                              await history();
                            })
                          }
                        >
                          Entregar
                        </button>
                      )}
                      {o.estado === "PEND_PAGO" && (
                        <button
                          className="solid"
                          onClick={() => run(() => payment(o))}
                        >
                          Pagar
                        </button>
                      )}
                      {["PEND_PAGO", "PAGADO"].includes(o.estado) && (
                        <button
                          onClick={() =>
                            run(async () => {
                              await api(
                                "pedidos/" + o.id + "/estado",
                                { estado: "CANCELADO" },
                                "PATCH",
                              );
                              await history();
                            })
                          }
                        >
                          Cancelar pedido
                        </button>
                      )}
                    </div>
                  </section>
                ))}
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </aside>
        </div>
      )}
    </>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
