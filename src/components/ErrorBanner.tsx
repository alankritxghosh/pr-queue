type Props = {
  status: number;
  title: string;
  body: string;
  onOpenSettings: () => void;
  onRetry: () => void;
};

export function ErrorBanner({ status, title, body, onOpenSettings, onRetry }: Props) {
  return (
    <div className="prq-banner prq-banner--error">
      <div className="prq-banner__head">
        <span className="prq-banner__dot" style={{ background: 'var(--state-closed)' }} />
        <span className="prq-banner__tag" style={{ color: 'var(--state-closed)' }}>
          REQUEST FAILED · {status}
        </span>
      </div>
      <div className="prq-banner__title">{title}</div>
      <div className="prq-banner__body">{body}</div>
      <div className="prq-banner__actions">
        <button
          type="button"
          className="prq-pill-btn prq-pill-btn--primary"
          onClick={onOpenSettings}
        >
          Open settings
        </button>
        <button type="button" className="prq-pill-btn" onClick={onRetry}>
          Retry
        </button>
      </div>
    </div>
  );
}
