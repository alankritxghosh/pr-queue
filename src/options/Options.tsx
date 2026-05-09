import { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { AuthError, FetchError, type Viewer, fetchViewer } from '../lib/github';
import {
  clearToken,
  getAccent,
  getDensity,
  getToken,
  setAccent,
  setDensity,
  setToken,
} from '../lib/storage';
import { ACCENT_PRESETS, type Density } from '../lib/types';

type Status =
  | { kind: 'idle' }
  | { kind: 'testing' }
  | { kind: 'connected'; viewer: Viewer }
  | { kind: 'error'; message: string };

export function Options() {
  const [tokenInput, setTokenInput] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [density, setDensityState] = useState<Density>('card');
  const [accent, setAccentState] = useState<string>(ACCENT_PRESETS[0].hex);

  const onDensityChange = async (next: Density) => {
    setDensityState(next);
    await setDensity(next);
  };

  const onAccentChange = async (next: string) => {
    setAccentState(next);
    await setAccent(next);
  };

  useEffect(() => {
    void getDensity().then(setDensityState);
    void getAccent().then(setAccentState);
  }, []);

  useEffect(() => {
    void (async () => {
      const t = await getToken();
      if (t) {
        setTokenInput(t);
        try {
          const viewer = await fetchViewer(t);
          setStatus({ kind: 'connected', viewer });
        } catch {
          // leave as idle so user can re-enter
        }
      }
    })();
  }, []);

  const onSave = async () => {
    if (!tokenInput.trim()) return;
    setStatus({ kind: 'testing' });
    try {
      const viewer = await fetchViewer(tokenInput.trim());
      await setToken(tokenInput.trim());
      setStatus({ kind: 'connected', viewer });
    } catch (err) {
      if (err instanceof AuthError) {
        setStatus({ kind: 'error', message: 'Token rejected (401). Check it on GitHub.' });
      } else if (err instanceof FetchError) {
        setStatus({ kind: 'error', message: `GitHub error ${err.status}: ${err.message}` });
      } else {
        setStatus({ kind: 'error', message: "Couldn't reach GitHub. Check your connection." });
      }
    }
  };

  const onClear = async () => {
    await clearToken();
    setTokenInput('');
    setStatus({ kind: 'idle' });
  };

  return (
    <div className="prq-options-page">
      <div className="prq-options-topbar">
        <div className="prq-options-brand">
          <span className="prq-options-brand__icon">
            <Icon.PR size={12} color="var(--accent-ink)" strokeWidth={1.7} />
          </span>
          <span className="prq-options-brand__label">PR.QUEUE / SETTINGS</span>
        </div>
        <span className="prq-options-version">v0.1.0</span>
      </div>

      <div className="prq-options-body">
        <div className="prq-options-aside">
          <div className="prq-eyebrow" style={{ marginBottom: 6 }}>
            01 / AUTHENTICATION
          </div>
          <div className="prq-display" style={{ fontSize: 28, marginBottom: 12 }}>
            Connect to GitHub<span className="prq-accent-period">.</span>
          </div>
          <div className="prq-options-aside__caption">
            Tokens stay on this device. We never proxy your data through a server.
          </div>
        </div>

        <div className="prq-options-main">
          <div className="prq-card">
            <div className="prq-options-field-label">Personal access token</div>
            <div className="prq-options-help">
              Generate one at github.com → Settings → Developer settings. Use{' '}
              <code className="prq-code">repo</code> for private PRs or{' '}
              <code className="prq-code">public_repo</code> for public only.
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="password"
                placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxx"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                className="prq-textfield"
              />
              <button
                type="button"
                onClick={onSave}
                disabled={status.kind === 'testing' || !tokenInput.trim()}
                className="prq-pill-btn prq-pill-btn--primary"
                style={{
                  padding: '0 16px',
                  borderRadius: 10,
                  fontSize: 12,
                  opacity: !tokenInput.trim() ? 0.5 : 1,
                }}
              >
                {status.kind === 'testing' ? 'Testing…' : 'Test & save'}
              </button>
            </div>

            {status.kind === 'connected' && (
              <div className="prq-options-status prq-options-status--ok">
                <Icon.Check size={11} color="var(--state-open)" />
                <span>Connected as</span>
                <span style={{ fontWeight: 600 }}>{status.viewer.login}</span>
              </div>
            )}

            {status.kind === 'error' && (
              <div className="prq-options-status prq-options-status--err">
                <Icon.X size={11} color="var(--state-closed)" />
                <span>{status.message}</span>
              </div>
            )}
          </div>

          <div className="prq-card prq-card--tight prq-options-block">
            <div className="prq-eyebrow" style={{ marginBottom: 10 }}>
              02 / DENSITY
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['card', 'compact'] as const).map((d) => {
                const active = density === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => void onDensityChange(d)}
                    className={`prq-options-toggle${active ? ' prq-options-toggle--active' : ''}`}
                  >
                    <div>{d === 'card' ? 'Card' : 'Compact'}</div>
                    <div className="prq-options-toggle__hint">
                      {d === 'card' ? 'Roomy 3-line rows' : 'Dense 2-line rows'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="prq-card prq-card--tight prq-options-block">
            <div className="prq-eyebrow" style={{ marginBottom: 10 }}>
              03 / ACCENT
            </div>
            <div className="prq-options-swatches">
              {ACCENT_PRESETS.map((p) => {
                const active = accent.toLowerCase() === p.hex.toLowerCase();
                return (
                  <button
                    key={p.hex}
                    type="button"
                    aria-label={p.name}
                    title={p.name}
                    onClick={() => void onAccentChange(p.hex)}
                    className={`prq-options-swatch${active ? ' prq-options-swatch--active' : ''}`}
                    style={{ background: p.hex }}
                  />
                );
              })}
              <input
                type="color"
                value={accent}
                onChange={(e) => void onAccentChange(e.target.value)}
                aria-label="Custom accent"
                className="prq-options-swatch-custom"
              />
            </div>
            <div className="prq-mono-meta" style={{ marginTop: 10 }}>
              {accent.toUpperCase()}
            </div>
          </div>

          <div className="prq-options-footer">
            <span>You can revoke this token anytime on GitHub.</span>
            <button type="button" onClick={onClear} className="prq-link-btn prq-link-btn--danger">
              Clear token
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
