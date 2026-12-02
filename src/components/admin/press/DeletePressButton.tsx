"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Delete with an explicit confirmation (it can't be undone). */
export function DeletePressButton({ id, headline, live }: { id: number; headline: string; live: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className="link-u text-ember-soft hover:text-ember disabled:opacity-50"
      onClick={async () => {
        const warn = live ? "\n\nIt's live: visitors and Google will get “page not found”. Add a redirect in SEO → Redirects if it was shared." : "";
        if (!window.confirm(`Delete “${headline}” permanently? This can’t be undone.${warn}`)) return;
        setBusy(true);
        const res = await fetch(`/api/admin/press/${id}`, { method: "DELETE" });
        setBusy(false);
        if (!res.ok) return window.alert("Couldn’t delete the release. Please try again.");
        router.refresh();
      }}
    >
      {busy ? "Deleting…" : "Delete"}
    </button>
  );
}
