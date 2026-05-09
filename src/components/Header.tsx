import { useEffect, useRef } from 'react';
import type { Sort } from '../lib/types';
import { Icon } from './Icon';
import { SortDropdown } from './SortDropdown';

type Props = {
  count: number;
  onOpenSettings: () => void;
  searchActive: boolean;
  searchQuery: string;
  onSearchToggle: () => void;
  onSearchChange: (q: string) => void;
  sort: Sort;
  onSortChange: (next: Sort) => void;
};

export function Header({
  count,
  onOpenSettings,
  searchActive,
  searchQuery,
  onSearchToggle,
  onSearchChange,
  sort,
  onSortChange,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchActive) inputRef.current?.focus();
  }, [searchActive]);

  return (
    <div className="prq-header">
      <div className="prq-header__row">
        {searchActive ? (
          <div className="prq-search-shell">
            <Icon.Search size={13} color="var(--ink-muted)" />
            <input
              ref={inputRef}
              type="text"
              className="prq-input"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  onSearchToggle();
                }
              }}
              placeholder="Filter title, repo, or author"
            />
            <button
              type="button"
              aria-label="Close search"
              onClick={onSearchToggle}
              className="prq-icon-btn"
              style={{ width: 18, height: 18, background: 'transparent' }}
            >
              <Icon.X size={12} />
            </button>
          </div>
        ) : (
          <div className="prq-display prq-header__title">
            <span>
              {count} pull request{count === 1 ? '' : 's'}
            </span>
            <span className="prq-accent-period">.</span>
          </div>
        )}
        <div className="prq-header__actions">
          {!searchActive && (
            <>
              <button
                type="button"
                aria-label="Search"
                onClick={onSearchToggle}
                className="prq-icon-btn"
              >
                <Icon.Search size={13} />
              </button>
              <SortDropdown value={sort} onChange={onSortChange} />
            </>
          )}
          <button
            type="button"
            aria-label="Settings"
            onClick={onOpenSettings}
            className="prq-icon-btn"
          >
            <Icon.Gear size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
