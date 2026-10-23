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
      className="-ml-2 inline-flex min-h-11 min-w-11 items-center rounded-md px-2 text-sm font-medium text-chalk/80 transition hover:text-pitch focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch disabled:opacity-60"
    >
      {saindo ? "Saindo..." : "Sair"}
    </button>
  );
}
