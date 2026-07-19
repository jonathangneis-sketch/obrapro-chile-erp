import { Loader2 } from "lucide-react";

export default function DashboardLoading() {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "60vh",
      }}
    >
      <Loader2
        size={32}
        style={{
          color: "var(--text-muted)",
          animation: "spin 1s linear infinite",
        }}
      />
    </div>
  );
}
