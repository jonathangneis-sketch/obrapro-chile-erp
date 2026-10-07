export default function Loading() {
  return (
    <div
      style={{
        padding: "2rem 1.5rem 6rem",
        background: "#F4F6F9",
        minHeight: "100%",
      }}
    >
      <div style={{ marginBottom: "2rem" }}>
        <div
          style={{
            width: 220,
            maxWidth: "100%",
            height: 28,
            borderRadius: 6,
            background: "rgba(30,58,95,0.08)",
            marginBottom: 8,
            animation: "pulse 0.8s ease-in-out infinite alternate",
          }}
        />
        <div
          style={{
            width: 340,
            maxWidth: "100%",
            height: 14,
            borderRadius: 4,
            background: "rgba(30,58,95,0.05)",
            animation: "pulse 0.9s ease-in-out infinite alternate",
          }}
        />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(min(280px, 100%), 1fr))",
          gap: "1.25rem",
        }}
      >
        {([1, 2, 3] as const).map((i) => (
          <div
            key={i}
            style={{
              background: "rgba(255,255,255,0.92)",
              border: "1px solid rgba(226,232,240,0.8)",
              borderRadius: 12,
              padding: "1.75rem",
              animation: `pulse ${0.7 + i * 0.1}s ease-in-out infinite alternate`,
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                background: "rgba(45,107,228,0.08)",
                marginBottom: 16,
              }}
            />
            <div
              style={{
                width: "60%",
                height: 16,
                borderRadius: 4,
                background: "rgba(30,58,95,0.08)",
                marginBottom: 8,
              }}
            />
            <div
              style={{
                width: "80%",
                height: 12,
                borderRadius: 4,
                background: "rgba(30,58,95,0.05)",
              }}
            />
          </div>
        ))}
      </div>
      <style>{`@keyframes pulse { from { opacity: 1 } to { opacity: 0.4 } }`}</style>
    </div>
  );
}
