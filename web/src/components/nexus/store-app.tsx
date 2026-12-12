import { useState } from "react";
import { cn } from "@/lib/cn";
import { getRestaurant, restaurants } from "@/lib/nexus/catalog";
import { brl, PAY_LABEL, platformCut, storeNet } from "@/lib/nexus/money";
import { useNexus } from "@/lib/nexus/store";
import type { OrderStatus } from "@/lib/nexus/types";
import { Age, Empty, PrimaryButton, StatusPill } from "./bits";
import { OrderTalk } from "./talk";

const lanes: { id: OrderStatus | "abertos"; label: string }[] = [
  { id: "abertos", label: "Abertos" },
  { id: "novo", label: "Novos" },
  { id: "preparando", label: "Cozinha" },
  { id: "pronto", label: "Prontos" },
  { id: "coletado", label: "Rota" },
];

export function StoreApp() {
  const screen = useNexus((s) => s.screen);
  if (screen.name === "cardapio") return <MenuManager />;
  if (screen.name === "caixa") return <Cashbox />;
  return <Queue />;
}

function StoreSelect() {
  const activeStoreId = useNexus((s) => s.activeStoreId);
  const setActiveStore = useNexus((s) => s.setActiveStore);
  const orders = useNexus((s) => s.orders);
  return (
    <label className="block">
      <span className="text-xs font-semibold tracking-wide text-muted">OPERANDO</span>
      <select
        value={activeStoreId}
        onChange={(event) => setActiveStore(event.target.value)}
        className="mt-1 h-12 w-full rounded-xl border border-line bg-surface px-3 text-base font-semibold text-fg outline-none"
      >
        {restaurants.map((place) => {
          const news = orders.filter((order) => order.restaurantId === place.id && order.status === "novo").length;
          return (
            <option key={place.id} value={place.id}>
              {place.name}
              {news ? ` · ${news} novo${news > 1 ? "s" : ""}` : ""}
            </option>
          );
        })}
      </select>
    </label>
  );
}

function Queue() {
  const activeStoreId = useNexus((s) => s.activeStoreId);
  const orders = useNexus((s) => s.orders);
  const setOrderStatus = useNexus((s) => s.setOrderStatus);
  const flash = useNexus((s) => s.flash);
  const [lane, setLane] = useState<(typeof lanes)[number]["id"]>("abertos");
  const place = getRestaurant(activeStoreId);
  const mine = orders.filter((order) => order.restaurantId === activeStoreId && order.status !== "cancelado" && order.status !== "entregue");
  const shown = mine.filter((order) => (lane === "abertos" ? true : order.status === lane));

  return (
    <div className="pt-4">
      <h1 className="font-display text-3xl font-extrabold">Fila</h1>
      <p className="mt-1 text-sm text-muted">Cozinha de {place?.name ?? "sua loja"}.</p>
      <div className="mt-4">
        <StoreSelect />
      </div>
      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
        {lanes.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setLane(item.id)}
            className={cn(
              "h-10 shrink-0 rounded-full px-3 text-sm font-semibold",
              lane === item.id ? "bg-primary text-ink" : "bg-surface text-fg",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="mt-4">
          <Empty title="Fila limpa" body="Quando um cliente pedir, o ticket cai aqui." />
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {shown.map((order) => (
            <li key={order.id} className={cn("rounded-2xl border bg-surface p-4", order.status === "novo" ? "border-primary" : "border-line")}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-xl font-bold">{order.code}</p>
                  <p className="text-sm text-muted">
                    {order.customerLabel} · <Age at={order.createdAt} />
                  </p>
                </div>
                <StatusPill status={order.status} />
              </div>
              <ul className="mt-3 space-y-1 text-sm">
                {order.items.map((item) => (
                  <li key={item.itemId + item.note}>
                    <span className="font-semibold">
                      {item.qty}× {item.name}
                    </span>
                    {item.note && <span className="block text-muted">{item.note}</span>}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-muted">
                {PAY_LABEL[order.payment]} · {order.address}
                {order.complement ? ` · ${order.complement}` : ""}
              </p>
              {order.dropoff && <p className="mt-1 text-sm font-semibold">{order.dropoff}</p>}
              {order.schedule && order.schedule !== "agora" && (
                <p className="mt-1 text-sm text-muted">Agendado: {order.schedule}</p>
              )}
              <p className="mt-2 text-sm text-muted">
                Comida {brl(order.subtotal)}
                {order.fee > 0 ? ` · frete ${brl(order.fee)} não é da loja` : " · frete grátis"}
              </p>
              <p className="mt-1 font-semibold tabular-nums">Cozinha fica com {brl(storeNet(order.subtotal))}</p>
              <p className="text-xs text-muted">12% fixo só na comida. Frete e gorjeta ficam fora.</p>
              <OrderTalk order={order} from="loja" />
              {order.issue && <p className="mt-2 text-sm font-semibold">Cliente: {order.issue}</p>}
              {(order.fulfillment ?? "entrega") === "retirada" && (
                <p className="mt-1 text-sm text-muted">Retirada no balcão. Sem corrida.</p>
              )}
              {order.cancelRequested && order.status !== "cancelado" && (
                <button
                  type="button"
                  className="mt-3 h-12 w-full rounded-xl bg-raised font-semibold"
                  onClick={() => {
                    setOrderStatus(order.id, "cancelado");
                    flash(`${order.code} cancelado a pedido do cliente`);
                  }}
                >
                  Aceitar cancelamento
                </button>
              )}
              {order.status === "novo" && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="h-12 rounded-xl bg-raised font-semibold"
                    onClick={() => {
                      setOrderStatus(order.id, "cancelado");
                      flash(`${order.code} recusado`);
                    }}
                  >
                    Recusar
                  </button>
                  <button
                    type="button"
                    className="h-12 rounded-xl bg-primary font-bold text-ink"
                    onClick={() => {
                      setOrderStatus(order.id, "preparando");
                      flash(`${order.code} na cozinha`);
                    }}
                  >
                    Aceitar
                  </button>
                </div>
              )}
              {order.status === "preparando" && (
                <div className="mt-3">
                  <PrimaryButton
                    onClick={() => {
                      setOrderStatus(order.id, "pronto");
                      flash(`${order.code} pronto pra retirada`);
                    }}
                  >
                    Marcar pronto
                  </PrimaryButton>
                </div>
              )}
              {order.status === "pronto" && (order.fulfillment ?? "entrega") === "retirada" && (
                <div className="mt-3">
                  <PrimaryButton
                    onClick={() => {
                      setOrderStatus(order.id, "entregue");
                      flash(`${order.code} entregue no balcão`);
                    }}
                  >
                    Cliente retirou
                  </PrimaryButton>
                </div>
              )}
              {order.status === "pronto" && (order.fulfillment ?? "entrega") !== "retirada" && (
                <p className="mt-3 text-sm text-muted">Na bancada. O entregador pega no modo Entrega.</p>
              )}
              {order.status === "coletado" && (
                <p className="mt-3 text-sm text-muted">
                  Saiu com {order.courierLabel ?? "o entregador"}.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MenuManager() {
  const activeStoreId = useNexus((s) => s.activeStoreId);
  const unavailable = useNexus((s) => s.unavailable);
  const toggleItem = useNexus((s) => s.toggleItem);
  const place = getRestaurant(activeStoreId);
  if (!place) return null;
  return (
    <div className="pt-4">
      <h1 className="font-display text-3xl font-extrabold">Cardápio</h1>
      <p className="mt-1 text-sm text-muted">Esgotar tira o item do cliente na hora.</p>
      <div className="mt-4">
        <StoreSelect />
      </div>
      <ul className="mt-4 flex flex-col gap-2">
        {place.items.map((item) => {
          const off = unavailable.includes(item.id);
          return (
            <li key={item.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{item.name}</p>
                <p className="text-sm text-muted">{brl(item.price)}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={!off}
                onClick={() => toggleItem(item.id)}
                className={cn(
                  "h-11 shrink-0 rounded-full px-4 text-sm font-bold",
                  off ? "bg-raised text-muted" : "bg-primary text-ink",
                )}
              >
                {off ? "Esgotado" : "No ar"}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Cashbox() {
  const activeStoreId = useNexus((s) => s.activeStoreId);
  const allOrders = useNexus((s) => s.orders);
  const orders = allOrders.filter((order) => order.restaurantId === activeStoreId);
  const place = getRestaurant(activeStoreId);
  const kept = orders.filter((order) => order.status !== "cancelado");
  const done = orders.filter((order) => order.status === "entregue");
  const open = orders.filter((order) => order.status !== "cancelado" && order.status !== "entregue");
  const food = kept.reduce((sum, order) => sum + order.subtotal, 0);
  const net = kept.reduce((sum, order) => sum + storeNet(order.subtotal), 0);
  const cut = kept.reduce((sum, order) => sum + platformCut(order.subtotal), 0);
  const freight = kept.reduce((sum, order) => sum + order.fee, 0);
  const claims = orders.filter((order) => (order.refunded ?? 0) > 0);
  const marketCut = Math.round(food * 0.262);
  return (
    <div className="pt-4">
      <h1 className="font-display text-3xl font-extrabold">Caixa</h1>
      <p className="mt-1 text-sm text-muted">{place?.name} · comissão fixa, sem surpresa no frete.</p>
      <div className="mt-4">
        <StoreSelect />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Stat label="Em aberto" value={String(open.length)} />
        <Stat label="Entregues" value={String(done.length)} />
        <Stat label="Sua parte" value={brl(net)} />
        <Stat label="Comissão 12%" value={brl(cut)} />
      </div>
      <p className="mt-3 text-sm text-muted">
        Frete {freight === 0 ? "grátis" : brl(freight)} não entra nesse corte. Vai inteiro pra quem entrega.
      </p>
      <p className="mt-2 text-sm text-muted">
        Num plano de entrega comum, 23% mais 3,2% de pagamento neste movimento seria {brl(marketCut)}. Aqui a comissão é {brl(cut)}, 12% e só na comida.
      </p>
      <p className="mt-2 text-sm text-muted">Reembolso do cliente não sai do seu caixa. Sai da plataforma.</p>
      {claims.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {claims.map((order) => (
            <li key={order.id} className="rounded-xl bg-surface px-3 py-3 text-sm">
              <span className="font-semibold">{order.code}</span>
              <span className="text-muted"> · {order.issue} · {brl(order.refunded ?? 0)} no saldo do cliente</span>
            </li>
          ))}
        </ul>
      )}
      <h2 className="mt-6 mb-2 font-display text-lg font-bold">Histórico</h2>
      {orders.length === 0 ? (
        <Empty title="Caixa zerado" body="Aceita um pedido pra ver o movimento." />
      ) : (
        <ul className="flex flex-col gap-2">
          {orders.map((order) => (
            <li key={order.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-3">
              <span>
                <span className="block font-semibold">{order.code}</span>
                <span className="text-sm text-muted">
                  {order.customerLabel} · <Age at={order.createdAt} />
                </span>
              </span>
              <span className="text-right">
                <span className="block font-semibold tabular-nums">
                  {order.status === "cancelado" ? "—" : brl(storeNet(order.subtotal))}
                </span>
                <StatusPill status={order.status} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-display text-xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
