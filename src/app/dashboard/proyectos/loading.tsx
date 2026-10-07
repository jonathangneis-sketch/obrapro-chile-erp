export default function ProyectosLoading() {
  return (
    <div style={{ padding: "clamp(1rem, 4vw, 2rem)", maxWidth: 1200, margin: "0 auto" }}>
      {/* Header skeleton */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
          marginBottom: "2rem",
        }}
      >
        <div style={{ minWidth: 0, maxWidth: "100%" }}>
          <div
            style={{
              width: 200,
              maxWidth: "100%",
              height: 28,
              borderRadius: 6,
              background: "rgba(30,58,95,0.08)",
              marginBottom: 8,
            }}
          />
          <div
            style={{
              width: 280,
              maxWidth: "100%",
              height: 16,
              borderRadius: 4,
              background: "rgba(30,58,95,0.06)",
            }}
          />
        </div>
        <div
          style={{
            width: 160,
            height: 40,
            borderRadius: 8,
            background: "rgba(45,107,228,0.12)",
          }}
        />
      </div>

      {/* Cards skeleton */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))",
          gap: "1.25rem",
        }}
      >
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            style={{
              background: "rgba(255,255,255,0.92)",
              border: "1px solid rgba(226,232,240,0.8)",
              borderRadius: 12,
              padding: "1.5rem",
              animation: `pulse ${0.8 + i * 0.1}s ease-in-out infinite alternate`,
            }}
          >
            <div
              style={{
                width: "70%",
                height: 20,
                borderRadius: 4,
                background: "rgba(30,58,95,0.08)",
                marginBottom: 12,
              }}
            />
            <div
              style={{
                width: "50%",
                height: 14,
                borderRadius: 4,
                background: "rgba(30,58,95,0.06)",
                marginBottom: 8,
              }}
            />
            <div
              style={{
                width: "40%",
                height: 14,
                borderRadius: 4,
                background: "rgba(30,58,95,0.06)",
              }}
            />
          </div>
        ))}
      </div>
      <style>{`@keyframes pulse { from { opacity: 1; } to { opacity: 0.5; } }`}</style>
    </div>
  );
}
