"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function LogoutButton() {
  const router = useRouter();
  const [saindo, setSaindo] = useState(false);

  async function handleLogout() {
    setSaindo(true);
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={saindo}
      className="inline-flex min-h-11 shrink-0 items-center rounded-md px-3 text-sm font-medium text-painel-suave transition hover:text-painel-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 disabled:opacity-60"
    >
      {saindo ? "Saindo..." : "Sair"}
    </button>
  );
}
