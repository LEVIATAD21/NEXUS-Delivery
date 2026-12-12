import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, Star } from "lucide-react";
import { cn } from "@/lib/cn";
import { ago, brl, STATUS_LABEL } from "@/lib/nexus/money";
import type { OrderStatus } from "@/lib/nexus/types";

export const fieldClass =
  "h-12 w-full rounded-xl border border-line bg-raised px-3 text-base text-fg outline-none placeholder:text-muted focus:border-primary";

export function Price({ cents, className }: { cents: number; className?: string }) {
  return <span className={cn("tabular-nums", className)}>{brl(cents)}</span>;
}

export function Stars({ rating, reviews }: { rating: number; reviews?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm text-fg">
      <Star className="size-3.5 fill-primary text-primary" aria-hidden="true" />
      <span className="tabular-nums font-semibold">{rating.toFixed(1)}</span>
      {reviews != null && (
        <span className="text-muted">({reviews.toLocaleString("pt-BR")})</span>
      )}
    </span>
  );
}

export function StatusPill({ status }: { status: OrderStatus }) {
  const hot = status === "novo" || status === "preparando" || status === "coletado";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold",
        status === "cancelado" && "bg-raised text-muted",
        status === "entregue" && "bg-raised text-fg",
        status === "pronto" && "bg-fg text-ink",
        hot && "bg-primary text-ink",
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Age({ at }: { at: number }) {
  const [label, setLabel] = useState("agora");
  useEffect(() => {
    const tick = () => setLabel(ago(at, Date.now()));
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [at]);
  return <span className="tabular-nums">{label}</span>;
}

export function BackBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="mb-4 flex items-center gap-2">
      <button
        type="button"
        onClick={onBack}
        className="grid size-11 place-items-center rounded-full bg-surface text-fg"
        aria-label="Voltar"
      >
        <ChevronLeft className="size-5" />
      </button>
      <h1 className="font-display text-xl font-bold tracking-tight">{title}</h1>
    </div>
  );
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-4 py-10 text-center">
      <p className="font-display text-lg font-bold">{title}</p>
      <p className="mt-1 text-sm text-muted">{body}</p>
    </div>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="flex h-12 w-full items-center justify-center rounded-xl bg-primary px-4 text-base font-bold text-ink transition-transform motion-safe:active:scale-95 disabled:opacity-40"
    >
      {children}
    </button>
  );
}
