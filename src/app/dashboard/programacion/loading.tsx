export default function ProgramacionLoading() {
  return (
    <div
      style={{
        padding: "1.5rem 1.5rem 6rem",
        background: "#F4F6F9",
        minHeight: "100vh",
      }}
    >
      {/* Header skeleton */}
      <div
        style={{
          height: 52,
          background: "rgba(255,255,255,0.92)",
          borderBottom: "1px solid rgba(226,232,240,0.6)",
          marginBottom: "1.5rem",
          borderRadius: 0,
        }}
      />

      {/* KPI cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{
              background: "rgba(255,255,255,0.92)",
              border: "1px solid rgba(226,232,240,0.6)",
              borderRadius: 12,
              padding: "1rem",
              animation: `pulse ${0.6 + i * 0.1}s ease-in-out infinite alternate`,
            }}
          >
            <div
              style={{
                width: 80,
                height: 10,
                borderRadius: 4,
                background: "rgba(30,58,95,0.06)",
                marginBottom: 12,
              }}
            />
            <div
              style={{
                width: 56,
                height: 22,
                borderRadius: 6,
                background: "rgba(30,58,95,0.10)",
              }}
            />
          </div>
        ))}
      </div>

      {/* Tabs skeleton */}
      <div
        style={{
          height: 44,
          borderRadius: 12,
          background: "#F8FAFC",
          border: "1px solid rgba(226,232,240,0.6)",
          marginBottom: "1.5rem",
        }}
      />

      {/* Table skeleton */}
      <div
        style={{
          background: "rgba(255,255,255,0.92)",
          border: "1px solid rgba(226,232,240,0.6)",
          borderRadius: 12,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: 40,
            background: "#F8FAFC",
            borderBottom: "1px solid rgba(226,232,240,0.6)",
          }}
        />
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            style={{
              height: 44,
              borderBottom: "1px solid rgba(226,232,240,0.6)",
              padding: "0 1rem",
              display: "flex",
              alignItems: "center",
              gap: 12,
              animation: `pulse ${0.5 + i * 0.08}s ease-in-out infinite alternate`,
            }}
          >
            <div
              style={{
                flex: 2,
                height: 12,
                borderRadius: 4,
                background: "rgba(30,58,95,0.06)",
              }}
            />
            <div
              style={{
                flex: 0.8,
                height: 12,
                borderRadius: 4,
                background: "rgba(30,58,95,0.04)",
              }}
            />
            <div
              style={{
                flex: 0.6,
                height: 12,
                borderRadius: 4,
                background: "rgba(30,58,95,0.04)",
              }}
            />
            <div
              style={{
                flex: 0.7,
                height: 12,
                borderRadius: 4,
                background: "rgba(30,58,95,0.04)",
              }}
            />
          </div>
        ))}
      </div>
      <style>{`@keyframes pulse { from { opacity: 1 } to { opacity: 0.45 } }`}</style>
    </div>
  );
}
