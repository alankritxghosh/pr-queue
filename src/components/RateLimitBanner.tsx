type Props = { resetAt: Date };

export function RateLimitBanner({ resetAt }: Props) {
  const formatted = resetAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return (
    <div className="prq-banner prq-banner--warn">
      <div className="prq-banner__head">
        <span className="prq-banner__dot" style={{ background: 'var(--check-pending)' }} />
        <span className="prq-banner__tag" style={{ color: 'var(--check-pending)' }}>
          RATE LIMITED
        </span>
      </div>
      <div className="prq-banner__body" style={{ marginTop: 6 }}>
        GitHub will let you back in at{' '}
        <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink)' }}>{formatted}</span>.
        Showing your last cached results below.
      </div>
    </div>
  );
}
