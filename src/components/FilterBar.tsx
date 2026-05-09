import type { Filters, Scope, State } from '../lib/types';
import { Chip } from './Chip';
import { RepoPicker } from './RepoPicker';
import { StateTab } from './StateTab';

type Props = {
  filters: Filters;
  recentRepos: string[];
  onChange: (next: Filters) => void;
  onSearchRepos: (q: string, signal?: AbortSignal) => Promise<string[]>;
};

const SCOPES: Array<{ key: Scope; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'authored', label: 'Authored' },
  { key: 'review', label: 'Review' },
];

const STATES: State[] = ['open', 'draft', 'merged', 'closed'];

export function FilterBar({ filters, recentRepos, onChange, onSearchRepos }: Props) {
  const setScope = (s: Scope) => {
    if (s === filters.scope) return;
    onChange({ ...filters, scope: s });
  };

  const setState = (s: State) => {
    if (s === filters.state) return;
    onChange({ ...filters, state: s });
  };

  const setRepo = (r: string) => {
    if (r === filters.repo) return;
    onChange({ ...filters, repo: r });
  };

  return (
    <div className="prq-filter-bar">
      <div style={{ marginBottom: 8 }}>
        <RepoPicker
          value={filters.repo}
          recents={recentRepos}
          onChange={setRepo}
          onSearch={onSearchRepos}
        />
      </div>
      <div className="prq-filter-bar__row">
        {SCOPES.map((s) => (
          <Chip key={s.key} active={filters.scope === s.key} onClick={() => setScope(s.key)}>
            {s.label}
          </Chip>
        ))}
      </div>
      <div className="prq-filter-bar__states">
        {STATES.map((s) => (
          <StateTab key={s} state={s} active={s === filters.state} onClick={() => setState(s)} />
        ))}
      </div>
    </div>
  );
}
