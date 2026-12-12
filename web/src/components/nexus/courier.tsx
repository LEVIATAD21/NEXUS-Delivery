import { useState } from "react";
import { Power } from "lucide-react";
import { cn } from "@/lib/cn";
import { getRestaurant } from "@/lib/nexus/catalog";
import { brl, PAY_LABEL } from "@/lib/nexus/money";
import { useNexus } from "@/lib/nexus/store";
import type { Order } from "@/lib/nexus/types";
import { Age, Empty, fieldClass, PrimaryButton, StatusPill } from "./bits";
import { AccountPanel } from "./customer";
import { OrderTalk } from "./talk";

export function CourierApp() {
  const screen = useNexus((s) => s.screen);
  if (screen.name === "ganhos") return <Earnings />;
  if (screen.name === "account") return <AccountPanel />;
  return <Radar />;
}

function Radar() {
  const online = useNexus((s) => s.courierOnline);
  const setOnline = useNexus((s) => s.setCourierOnline);
  const courierName = useNexus((s) => s.courierName);
  const orders = useNexus((s) => s.orders);
  const claim = useNexus((s) => s.claimDelivery);
  const name = courierName.trim() || "Entregador";
  const active = orders.filter(
    (order) => order.status === "coletado" && order.courierLabel === name && (order.fulfillment ?? "entrega") !== "retirada",
  );
  const open = orders.filter(
    (order) => order.status === "pronto" && !order.courierLabel && (order.fulfillment ?? "entrega") !== "retirada",
  );

  return (
    <div className="pt-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold">Corridas</h1>
          <p className="mt-1 text-sm text-muted">{name} · Queimados</p>
          <p className="mt-1 text-xs text-muted">Recusar não tira ponto. Sem corrida obrigatória.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={online}
          onClick={() => setOnline(!online)}
          className={cn(
            "flex h-12 items-center gap-2 rounded-full px-4 text-sm font-bold",
            online ? "bg-primary text-ink" : "bg-surface text-muted",
          )}
        >
          <Power className="size-4" aria-hidden="true" />
          {online ? "Online" : "Offline"}
        </button>
      </div>

      {!online && (
        <p className="mt-4 rounded-2xl border border-dashed border-line px-4 py-6 text-sm text-muted">
          Você está offline. Liga pra ver o que está pronto nas lojas.
        </p>
      )}

      {online && active.length > 0 && (
        <div className="mt-4">
          <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted">EM MÃOS</h2>
          <ul className="flex flex-col gap-3">
            {active.map((order) => (
              <ActiveRun key={order.id} order={order} />
            ))}
          </ul>
        </div>
      )}

      {online && (
        <div className="mt-5">
          <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted">PRONTOS PRA RETIRADA</h2>
          {open.length === 0 ? (
            <Empty title="Nada na bancada" body="Quando a loja marcar pronto, a corrida aparece aqui." />
          ) : (
            <ul className="flex flex-col gap-3">
              {open.map((order) => {
                const place = getRestaurant(order.restaurantId);
                return (
                  <li key={order.id} className="rounded-2xl border border-line bg-surface p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-xl font-bold">{place?.name}</p>
                        <p className="text-sm text-muted">
                          {order.code} · {place?.km} · <Age at={order.createdAt} />
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-lg font-bold text-primary tabular-nums">{brl(order.payout)}</p>
                        <p className="text-xs text-muted">{(order.tip ?? 0) > 0 ? "frete + gorjeta" : "frete inteiro"}</p>
                      </div>
                    </div>
                    <ul className="mt-2 text-sm text-muted">
                      {order.items.map((item) => (
                        <li key={item.itemId}>
                          {item.qty}× {item.name}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-sm">{order.address}</p>
                    {order.dropoff && <p className="mt-1 text-sm font-semibold">{order.dropoff}</p>}
                    <div className="mt-3">
                      <PrimaryButton onClick={() => claim(order.id)}>Pegar corrida</PrimaryButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function ActiveRun({ order }: { order: Order }) {
  const finishDelivery = useNexus((s) => s.finishDelivery);
  const [code, setCode] = useState("");
  const place = getRestaurant(order.restaurantId);
  const tip = order.tip ?? 0;
  return (
    <li className="rounded-2xl border border-primary bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-display text-xl font-bold">{order.code}</p>
        <StatusPill status={order.status} />
      </div>
      <p className="mt-1 text-sm">{place?.name}</p>
      <p className="text-sm text-muted">{order.address}</p>
      {order.complement && <p className="text-sm text-muted">{order.complement}</p>}
      {order.dropoff && <p className="mt-2 rounded-xl bg-bg px-3 py-2 text-sm font-semibold">{order.dropoff}</p>}
      <p className="mt-2 text-sm text-muted">
        {order.customerLabel} · {PAY_LABEL[order.payment]}
        {order.payment === "dinheiro" ? " — leva troco" : ""}
      </p>
      <p className="mt-2 text-sm">
        Frete inteiro {brl(order.fee)}
        {tip > 0 ? ` + gorjeta ${brl(tip)}` : ""}
      </p>
      <p className="font-semibold tabular-nums">Você recebe {brl(order.payout)}</p>
      <p className="mt-1 text-sm text-muted">Sai na bag térmica. O código só depois da sacola na mão do cliente.</p>
      {order.payment === "dinheiro" && (
        <p className="mt-1 text-sm font-semibold">
          {(order.changeFor ?? 0) > order.total
            ? `Troco ${brl((order.changeFor ?? 0) - order.total)} · cliente paga ${brl(order.changeFor ?? 0)}`
            : "Dinheiro sem troco"}
        </p>
      )}
      {order.confirmCode && (
        <input
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 4))}
          inputMode="numeric"
          placeholder="Código da porta"
          aria-label="Código da porta"
          className={cn(fieldClass, "mt-3")}
        />
      )}
      <div className="mt-3">
        <PrimaryButton onClick={() => finishDelivery(order.id, code)}>Confirmar na porta</PrimaryButton>
      </div>
      <OrderTalk order={order} from="entregador" />
    </li>
  );
}

function Earnings() {
  const courierName = useNexus((s) => s.courierName);
  const orders = useNexus((s) => s.orders);
  const name = courierName.trim() || "Entregador";
  const done = orders.filter((order) => order.status === "entregue" && order.courierLabel === name);
  const sum = done.reduce((total, order) => total + order.payout, 0);
  return (
    <div className="pt-4">
      <h1 className="font-display text-3xl font-extrabold">Ganhos</h1>
      <p className="mt-1 text-sm text-muted">100% do frete pago pelo cliente, mais a gorjeta. Nada fica retido.</p>
      <p className="mt-4 font-display text-4xl font-extrabold tabular-nums">{brl(sum)}</p>
      <p className="text-sm text-muted">
        {done.length} {done.length === 1 ? "entrega" : "entregas"}
      </p>
      {done.length === 0 ? (
        <div className="mt-4">
          <Empty title="Ainda zerado" body="Pega uma corrida pronta e confirma a entrega." />
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {done.map((order) => {
            const place = getRestaurant(order.restaurantId);
            return (
              <li key={order.id} className="flex items-center justify-between rounded-xl bg-surface px-3 py-3">
                <span>
                  <span className="block font-semibold">{place?.name}</span>
                  <span className="text-sm text-muted">
                    {order.code} · <Age at={order.createdAt} />
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{brl(order.payout)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
