import type { ReactNode } from 'react';

type Props = {
  active: boolean;
  count?: number;
  onClick?: () => void;
  children: ReactNode;
};

export function Chip({ active, count, onClick, children }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`prq-chip${active ? ' prq-chip--active' : ''}`}
    >
      <span>{children}</span>
      {count != null && <span className="prq-chip__count">{count}</span>}
    </button>
  );
}
