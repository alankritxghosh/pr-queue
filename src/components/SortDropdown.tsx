import { useEffect, useRef, useState } from 'react';
import type { Sort } from '../lib/types';
import { Icon } from './Icon';

const OPTIONS: Array<{ key: Sort; label: string; hint: string }> = [
  { key: 'updated', label: 'Recently updated', hint: 'Default' },
  { key: 'oldest-review', label: 'Oldest review-pending', hint: 'Most stale first' },
  { key: 'ci-failing', label: 'CI failing first', hint: 'Red, then yellow' },
  { key: 'recent-approved', label: 'Recently approved', hint: 'Approved first' },
];

type Props = {
  value: Sort;
  onChange: (next: Sort) => void;
};

export function SortDropdown({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = OPTIONS.find((o) => o.key === value) ?? OPTIONS[0];

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="prq-icon-btn"
        aria-label={`Sort: ${current.label}`}
        title={`Sort: ${current.label}`}
        aria-expanded={open}
      >
        <Icon.Sort size={13} />
      </button>
      {open && (
        <div className="prq-popover prq-sort-menu">
          {OPTIONS.map((opt) => {
            const active = opt.key === value;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  onChange(opt.key);
                  setOpen(false);
                }}
                className={`prq-sort-option${active ? ' prq-sort-option--active' : ''}`}
              >
                <span style={{ fontWeight: active ? 600 : 500 }}>{opt.label}</span>
                <span className="prq-sort-option__hint">{opt.hint}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
