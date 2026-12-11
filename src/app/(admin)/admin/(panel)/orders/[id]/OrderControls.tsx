"use client";
import { useRouter } from "next/navigation";
import { deleteOrder, setOrderStatus } from "@/lib/admin/order-actions";
import { Button, Select, useAction, useConfirm, useT } from "@/components/admin/ui";
import { ORDER_STATUSES, statusLabel, type OrderStatus } from "@/components/admin/orderStatus";

export function OrderControls({ id, status }: { id: number; status: OrderStatus }) {
  const { run, pending } = useAction();
  const confirm = useConfirm();
  const router = useRouter();
  const t = useT();
  return (
    <div className="grid gap-4">
      <Select value={status} disabled={pending} aria-label={t("Order status")}
        onChange={(e) => run(() => setOrderStatus({ id, status: e.target.value as OrderStatus }), "Status updated.")}>
        {ORDER_STATUSES.map((s) => <option key={s} value={s}>{t(statusLabel(s))}</option>)}
      </Select>
      <Button variant="danger" disabled={pending} onClick={async () => {
        if (await confirm("Delete this order permanently? This cannot be undone.")) {
          const r = await run(() => deleteOrder({ id }), "Order deleted.");
          if (r.ok) router.push("/admin/orders");
        }
      }}>{t("Delete order")}</Button>
    </div>
  );
}
