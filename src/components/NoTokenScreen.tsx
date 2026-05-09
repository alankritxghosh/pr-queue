import { Icon } from './Icon';

type Props = {
  onSetUp: () => void;
  onOpenSettings: () => void;
};

export function NoTokenScreen({ onSetUp, onOpenSettings }: Props) {
  return (
    <div className="prq-popup">
      <div
        style={{
          height: 44,
          padding: '0 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <span className="prq-eyebrow">SETUP</span>
        <button
          type="button"
          aria-label="Settings"
          onClick={onOpenSettings}
          className="prq-icon-btn"
          style={{ width: 26, height: 26, background: 'transparent' }}
        >
          <Icon.Gear size={13} />
        </button>
      </div>
      <div style={{ flex: 1, padding: '40px 32px 0' }}>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            background: 'var(--accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 22,
            color: 'var(--accent-ink)',
          }}
        >
          <Icon.PR size={20} color="var(--accent-ink)" strokeWidth={1.7} />
        </div>
        <div className="prq-display" style={{ fontSize: 26, marginBottom: 8 }}>
          Connect a token<span className="prq-accent-period">.</span>
        </div>
        <div
          style={{
            fontFamily: 'var(--font-sans)',
            fontSize: 12.5,
            color: 'var(--ink-soft)',
            lineHeight: 1.55,
            marginBottom: 24,
          }}
        >
          Paste a GitHub personal access token to see your pull requests here. Stored locally on
          this device — never sent anywhere else.
        </div>
        <button
          type="button"
          onClick={onSetUp}
          className="prq-pill-btn prq-pill-btn--primary"
          style={{ padding: '10px 14px', borderRadius: 10, fontSize: 12.5, gap: 8 }}
        >
          <span>Set up token</span>
          <span style={{ fontSize: 13, lineHeight: 1 }}>→</span>
        </button>
        <div className="prq-mono-meta" style={{ marginTop: 14, fontSize: 11 }}>
          ~ 30 SECONDS
        </div>
      </div>
    </div>
  );
}
