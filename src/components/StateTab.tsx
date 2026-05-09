import type { State } from '../lib/types';

type Props = {
  state: State;
  count?: number;
  active: boolean;
  onClick: () => void;
};

export function StateTab({ state, count, active, onClick }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`prq-state-tab${active ? ' prq-state-tab--active' : ''}`}
    >
      <span>{state}</span>
      {count != null && <span style={{ opacity: 0.6, fontSize: 9.5 }}>{count}</span>}
    </button>
  );
}
