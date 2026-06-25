// Server Component — puede exportar metadata.
// Auth guard y ToastProvider viven en DashboardShell (client).

import type { Metadata } from "next";
import Sidebar from "@/components/kernel/Sidebar";
import { DashboardShell } from "@/components/kernel/DashboardShell";

export const metadata: Metadata = {
  title: "ObraPro Chile",
  description: "ERP de gestión integral de proyectos de construcción",
};

const BLUEPRINT_BG = {
  backgroundColor: "#F4F6F9",
  // Problema 3: opacidad subida de 0.03 → 0.08 para cuadrícula más visible
  backgroundImage:
    "linear-gradient(rgba(30,58,95,0.08) 1px, transparent 1px), " +
    "linear-gradient(90deg, rgba(30,58,95,0.08) 1px, transparent 1px)",
  backgroundSize: "24px 24px",
} as const;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        height: "100vh",
        width: "100%",
        overflow: "hidden",
        ...BLUEPRINT_BG,
      }}
    >
      {/* Sidebar fijo izquierda — su propio scroll interno */}
      <div style={{ flexShrink: 0, height: "100vh", overflowY: "auto", scrollbarWidth: "none" }}>
        <Sidebar />
      </div>

      {/* Main: scroll vertical completo, sin overflow-hidden */}
      <main style={{ flex: 1, minWidth: 0, height: "100vh", overflowY: "auto" }}>
        <DashboardShell>{children}</DashboardShell>
      </main>
    </div>
  );
}
