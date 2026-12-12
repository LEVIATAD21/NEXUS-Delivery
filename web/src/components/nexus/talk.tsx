import { useState } from "react";
import { brl, isLate } from "@/lib/nexus/money";
import { useNexus } from "@/lib/nexus/store";
import type { ChatFrom, Order } from "@/lib/nexus/types";
import { fieldClass } from "./bits";

const who: Record<ChatFrom, string> = {
  cliente: "Cliente",
  loja: "Loja",
  entregador: "Entrega",
};

const quick: Record<ChatFrom, string[]> = {
  cliente: ["Tô na portaria", "Pode deixar na porta", "Cadê o pedido?"],
  loja: ["Sai em 10 min", "Esse item acabou", "Pode trocar por outro?"],
  entregador: ["Cheguei", "Tô na rua", "Não achei o número"],
};

export function OrderTalk({ order, from }: { order: Order; from: ChatFrom }) {
  const sendMessage = useNexus((s) => s.sendMessage);
  const [text, setText] = useState("");
  const messages = order.messages ?? [];
  return (
    <div className="mt-3 rounded-2xl border border-line bg-bg p-3">
      <p className="text-xs font-semibold tracking-wide text-muted">CONVERSA</p>
      {messages.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Sem fila de robô. A mensagem cai do outro lado na hora.</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {messages.map((message) => (
            <li key={message.id} className="text-sm">
              <span className="font-semibold">{who[message.from]}</span>
              <span className="text-muted"> · {message.text}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {quick[from].map((line) => (
          <button
            key={line}
            type="button"
            onClick={() => sendMessage(order.id, from, line)}
            className="h-9 rounded-full bg-raised px-3 text-xs font-semibold"
          >
            {line}
          </button>
        ))}
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          sendMessage(order.id, from, text);
          setText("");
        }}
      >
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Escreve aqui"
          className={fieldClass}
          maxLength={240}
        />
        <button type="submit" className="h-12 shrink-0 rounded-xl bg-primary px-4 text-sm font-bold text-ink">
          Enviar
        </button>
      </form>
    </div>
  );
}

export function HelpDesk({ order, etaMax }: { order: Order; etaMax: number }) {
  const resolveIssue = useNexus((s) => s.resolveIssue);
  const rateOrder = useNexus((s) => s.rateOrder);
  const [picking, setPicking] = useState(false);
  const late = isLate(order.createdAt, etaMax, Date.now());
  const refunded = order.refunded ?? 0;
  if (!order.mine || order.status === "cancelado" || order.status === "novo") return null;
  return (
    <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
      <p className="font-display text-lg font-bold">Deu ruim?</p>
      <p className="mt-1 text-sm text-muted">
        Resolve aqui. O valor volta pro saldo na hora, inteiro. Sem cupom menor e sem chat de 22 horas.
      </p>
      {order.issue && (
        <p className="mt-2 text-sm">
          {order.issue}
          {refunded > 0 ? ` · ${brl(refunded)} no saldo` : ""}
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <HelpButton
          label="Faltou item"
          onClick={() => {
            if (order.items.length > 1) setPicking(true);
            else resolveIssue(order.id, "faltou", order.items[0]?.itemId);
          }}
        />
        <HelpButton label="Veio errado" onClick={() => resolveIssue(order.id, "errado")} />
        <HelpButton label="Não chegou" onClick={() => resolveIssue(order.id, "nao-chegou")} />
        <HelpButton
          label={late ? "Frete de volta" : "Ainda no prazo"}
          disabled={!late || (order.fulfillment ?? "entrega") === "retirada"}
          onClick={() => resolveIssue(order.id, "atrasou")}
        />
      </div>
      {picking && (
        <ul className="mt-2 flex flex-col gap-2">
          {order.items.map((item) => (
            <li key={item.itemId + item.note}>
              <button
                type="button"
                className="flex h-11 w-full items-center justify-between rounded-xl bg-bg px-3 text-sm font-semibold"
                onClick={() => {
                  resolveIssue(order.id, "faltou", item.itemId);
                  setPicking(false);
                }}
              >
                <span>
                  {item.qty}× {item.name}
                </span>
                <span className="tabular-nums">{brl(item.price * item.qty)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!late && order.fee > 0 && (
        <p className="mt-2 text-xs text-muted">
          Se passar de {etaMax} min, o frete volta cheio. Não tem taxa turbo pra vender pressa.
        </p>
      )}
      {order.status === "entregue" && order.foodRating == null && (
        <RateRow
          onRate={(food, ride) => {
            rateOrder(order.id, food, ride);
          }}
        />
      )}
      {order.foodRating != null && (
        <p className="mt-3 text-sm text-muted">
          Comida {order.foodRating} · entrega {order.rideRating}
        </p>
      )}
    </div>
  );
}

function HelpButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="h-11 rounded-xl bg-raised px-2 text-sm font-semibold disabled:opacity-40"
    >
      {label}
    </button>
  );
}

function RateRow({ onRate }: { onRate: (food: number, ride: number) => void }) {
  const [food, setFood] = useState(0);
  const [ride, setRide] = useState(0);
  return (
    <div className="mt-4">
      <p className="text-sm font-semibold">Nota separada</p>
      <Score label="Comida" value={food} onChange={setFood} />
      <Score label="Entrega" value={ride} onChange={setRide} />
      <button
        type="button"
        disabled={food < 1 || ride < 1}
        onClick={() => onRate(food, ride)}
        className="mt-2 h-11 w-full rounded-xl bg-primary text-sm font-bold text-ink disabled:opacity-40"
      >
        Enviar nota
      </button>
    </div>
  );
}

function Score({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="mt-2 flex items-center justify-between gap-2">
      <span className="text-sm text-muted">{label}</span>
      <span className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={n <= value ? "h-9 w-9 rounded-lg bg-primary text-sm font-bold text-ink" : "h-9 w-9 rounded-lg bg-bg text-sm text-muted"}
          >
            {n}
          </button>
        ))}
      </span>
    </div>
  );
}
