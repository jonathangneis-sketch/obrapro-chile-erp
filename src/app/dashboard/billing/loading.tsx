export default function BillingLoading() {
  return (
    <div style={{ padding: "32px 16px", maxWidth: 900, margin: "0 auto" }}>
      <div
        style={{
          height: 28,
          width: 200,
          background: "var(--bg-elevated)",
          borderRadius: 6,
          marginBottom: 8,
          opacity: 0.5,
        }}
      />
      <div
        style={{
          height: 14,
          width: "min(340px, 100%)",
          background: "var(--bg-elevated)",
          borderRadius: 4,
          marginBottom: 32,
          opacity: 0.35,
        }}
      />
      <div
        style={{
          height: 76,
          background: "var(--bg-elevated)",
          borderRadius: 12,
          marginBottom: 32,
          opacity: 0.4,
        }}
      />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))",
          gap: 16,
        }}
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              height: 340,
              background: "var(--bg-elevated)",
              borderRadius: 14,
              opacity: 0.35 - i * 0.05,
            }}
          />
        ))}
      </div>
    </div>
  );
}
