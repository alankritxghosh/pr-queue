import type { State } from '../lib/types';

const COLOR: Record<State, string> = {
  open: 'var(--state-open)',
  draft: 'var(--state-draft)',
  merged: 'var(--state-merged)',
  closed: 'var(--state-closed)',
};

const LABEL: Record<State, string> = {
  open: 'OPEN',
  draft: 'DRAFT',
  merged: 'MERGED',
  closed: 'CLOSED',
};

export function StateBadge({ state }: { state: State }) {
  const color = COLOR[state];
  return (
    <span className="prq-state-badge" style={{ color }}>
      <span className="prq-state-badge__dot" style={{ background: color }} />
      {LABEL[state]}
    </span>
  );
}
