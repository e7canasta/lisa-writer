export function HealthIndicator({
  passCount,
  warnCount,
  failCount,
}: {
  passCount: number;
  warnCount: number;
  failCount: number;
}) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 12,
        padding: '4px 10px',
        border: '1px solid #d7dde5',
        background: '#fffdf5',
        fontSize: 12,
      }}
    >
      <span>✓ {passCount}</span>
      <span>⚠ {warnCount}</span>
      <span>⛔ {failCount}</span>
    </div>
  );
}
