import type { CheckStatus } from '../lib/types';

const VARIANT: Record<Exclude<CheckStatus, null>, string> = {
  pass: 'prq-checks-dot--pass',
  fail: 'prq-checks-dot--fail',
  pending: 'prq-checks-dot--pending',
};

const LABEL: Record<Exclude<CheckStatus, null>, string> = {
  pass: 'Checks passing',
  fail: 'Checks failing — open Checks',
  pending: 'Checks running',
};

type Props = {
  checks: CheckStatus;
  htmlUrl?: string;
};

export function ChecksDot({ checks, htmlUrl }: Props) {
  if (!checks) return null;
  const variantClass = VARIANT[checks];
  const label = LABEL[checks];

  if (!htmlUrl) {
    return <span className={`prq-checks-dot ${variantClass}`} title={label} />;
  }

  return (
    <button
      type="button"
      className={`prq-checks-dot prq-checks-dot--button ${variantClass}`}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        chrome.tabs.create({ url: `${htmlUrl}/checks` });
      }}
    />
  );
}
