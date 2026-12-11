"use client";
import { useRouter } from "next/navigation";
import { deleteAllAnalytics, deleteVisitorData } from "@/lib/admin/analytics-actions";
import { Button, useAction, useConfirm } from "@/components/admin/ui";

export function DeleteVisitor({ visitor, vid }: { visitor: string; vid: string | null }) {
  const { run, pending } = useAction();
  const confirm = useConfirm();
  const router = useRouter();
  return (
    <Button variant="ghost" className="!h-8 !px-3 text-[13px]" disabled={pending} onClick={async () => {
      if (await confirm("Delete all recorded activity of this visitor? This cannot be undone.")) {
        const r = await run(() => deleteVisitorData({ visitor, vid: vid ?? undefined }), "Visitor data deleted.");
        if (r.ok) router.refresh();
      }
    }}>Delete</Button>
  );
}

export function DeleteAll() {
  const { run, pending } = useAction();
  const confirm = useConfirm();
  const router = useRouter();
  return (
    <Button variant="ghost" disabled={pending} onClick={async () => {
      if (await confirm("Delete ALL visitor statistics (page views, sessions and interactions)? Leads are kept. This cannot be undone.")) {
        const r = await run(() => deleteAllAnalytics(), "All visitor statistics were deleted.");
        if (r.ok) router.refresh();
      }
    }}>Delete all statistics</Button>
  );
}
