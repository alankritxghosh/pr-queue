import type { RateLimit } from '../lib/github';

type FooterStatus = 'live' | 'syncing' | 'offline';

const META: Record<FooterStatus, { dotClass: string; label: string }> = {
  live: { dotClass: 'prq-footer__dot--live', label: 'LIVE' },
  syncing: { dotClass: 'prq-footer__dot--syncing', label: 'SYNCING' },
  offline: { dotClass: 'prq-footer__dot--offline', label: 'OFFLINE' },
};

type Props = {
  status: FooterStatus;
  syncedLabel: string;
  rateLimit?: RateLimit | null;
};

export function Footer({ status, syncedLabel, rateLimit }: Props) {
  const m = META[status];
  return (
    <div className="prq-footer">
      <span>{syncedLabel}</span>
      <span className="prq-footer__right">
        {rateLimit && (
          <span
            className="prq-footer__rate"
            title="GraphQL rate limit (points remaining this hour)"
          >
            {rateLimit.remaining.toLocaleString()}/{rateLimit.limit.toLocaleString()}
          </span>
        )}
        <span className="prq-footer__status">
          <span className={`prq-footer__dot ${m.dotClass}`} />
          <span>{m.label}</span>
        </span>
      </span>
    </div>
  );
}
