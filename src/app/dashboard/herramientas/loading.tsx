export default function HerramientasLoading() {
  return (
    <div style={{ padding: "2rem", maxWidth: 1200, margin: "0 auto" }}>
      {/* Header skeleton */}
      <div style={{ marginBottom: "2.5rem" }}>
        <div style={{ width: 260, height: 32, borderRadius: 6, background: "rgba(30,58,95,0.08)", marginBottom: 10 }} />
        <div style={{ width: 380, height: 16, borderRadius: 4, background: "rgba(30,58,95,0.06)" }} />
      </div>

      {/* Cards grid skeleton */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1.25rem" }}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            style={{
              background: "rgba(255,255,255,0.92)",
              border: "1px solid rgba(226,232,240,0.8)",
              borderRadius: 12,
              padding: "1.75rem",
              animation: `pulse ${0.7 + (i % 3) * 0.15}s ease-in-out infinite alternate`,
            }}
          >
            <div style={{ width: 44, height: 44, borderRadius: 10, background: "rgba(45,107,228,0.08)", marginBottom: 16 }} />
            <div style={{ width: "65%", height: 18, borderRadius: 4, background: "rgba(30,58,95,0.08)", marginBottom: 8 }} />
            <div style={{ width: "85%", height: 13, borderRadius: 4, background: "rgba(30,58,95,0.05)", marginBottom: 6 }} />
            <div style={{ width: "55%", height: 13, borderRadius: 4, background: "rgba(30,58,95,0.05)" }} />
          </div>
        ))}
      </div>
      <style>{`@keyframes pulse { from { opacity: 1; } to { opacity: 0.45; } }`}</style>
    </div>
  );
}
