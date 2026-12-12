import { getRestaurant } from "@/lib/nexus/catalog";
import { STATUS_LABEL } from "@/lib/nexus/money";
import { useNexus } from "@/lib/nexus/store";
import type { Order, OrderStatus } from "@/lib/nexus/types";
import { Age, StatusPill } from "./bits";

const flow: OrderStatus[] = ["novo", "preparando", "pronto", "coletado", "entregue"];

export function LiveBoard() {
  const orders = useNexus((s) => s.orders);
  const setRole = useNexus((s) => s.setRole);
  const setScreen = useNexus((s) => s.setScreen);
  const setActiveStore = useNexus((s) => s.setActiveStore);
  const live = orders.filter((order) => order.status !== "cancelado" && order.status !== "entregue");

  function open(order: Order) {
    if (order.status === "novo" || order.status === "preparando") {
      setActiveStore(order.restaurantId);
      setRole("loja");
      return;
    }
    if (order.status === "pronto" || order.status === "coletado") {
      setRole("entregador");
      return;
    }
    setRole("cliente");
    setScreen({ name: "track", id: order.id });
  }

  return (
    <aside className="hidden h-full min-w-0 flex-1 overflow-y-auto border-l border-line px-6 py-6 lg:block">
      <p className="text-xs font-semibold tracking-widest text-muted">AO VIVO</p>
      <h2 className="mt-1 font-display text-3xl font-extrabold">Os 3 lados, um pedido</h2>
      <p className="mt-2 max-w-md text-sm text-muted">
        Cliente pede, a loja cozinha, o entregador fecha. Troca o modo e o mesmo código continua.
      </p>
      <ol className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-muted">
        {flow.map((status) => (
          <li key={status} className="rounded-full bg-surface px-2.5 py-1">
            {STATUS_LABEL[status]}
          </li>
        ))}
      </ol>
      {live.length === 0 ? (
        <p className="mt-8 text-sm text-muted">Nenhum pedido cruzando os três lados agora.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {live.map((order) => {
            const place = getRestaurant(order.restaurantId);
            const index = flow.indexOf(order.status);
            return (
              <li key={order.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-lg font-bold">{order.code}</p>
                    <p className="text-sm text-muted">
                      {place?.name} · {order.customerLabel} · <Age at={order.createdAt} />
                    </p>
                  </div>
                  <StatusPill status={order.status} />
                </div>
                <div className="mt-3 flex gap-1" aria-hidden="true">
                  {flow.slice(0, 4).map((status, step) => (
                    <span key={status} className={step <= index ? "h-1 flex-1 rounded-full bg-primary" : "h-1 flex-1 rounded-full bg-line"} />
                  ))}
                </div>
                <button type="button" onClick={() => open(order)} className="mt-3 h-10 rounded-xl bg-raised px-3 text-sm font-semibold">
                  Abrir neste lado
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
