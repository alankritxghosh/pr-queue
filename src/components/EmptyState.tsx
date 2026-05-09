import type { Filters } from '../lib/types';
import { Icon } from './Icon';

type Props = {
  filters: Filters;
  searchQuery: string;
  onFiltersChange: (next: Filters) => void;
  onClearSearch: () => void;
};

type Suggestion = {
  title: string;
  body: string;
  ctaLabel: string;
  onCta: () => void;
} | null;

function pick(
  filters: Filters,
  searchQuery: string,
  onFiltersChange: (next: Filters) => void,
  onClearSearch: () => void,
): { title: string; body: string; suggestion: Suggestion } {
  const repo = filters.repo.trim();

  // 1) Search came back empty — narrowest dimension; clear that first.
  if (searchQuery.trim()) {
    return {
      title: 'Nothing matched.',
      body: `No PRs match “${searchQuery.trim()}” with the current filters.`,
      suggestion: {
        title: '',
        body: '',
        ctaLabel: 'Clear search',
        onCta: onClearSearch,
      },
    };
  }

  // 2) Closed/Merged/Draft state — suggest Open as the default.
  if (filters.state !== 'open') {
    return {
      title: 'No PRs in this state.',
      body: `Nothing ${filters.state} matches the current scope${repo ? ` in ${repo}` : ''}.`,
      suggestion: {
        title: '',
        body: '',
        ctaLabel: 'Show open PRs',
        onCta: () => onFiltersChange({ ...filters, state: 'open' }),
      },
    };
  }

  // 3) Authored / Review with nothing — suggest All.
  if (filters.scope !== 'all') {
    const label = filters.scope === 'authored' ? 'authored' : 'awaiting your review';
    return {
      title: filters.scope === 'review' ? 'No reviews waiting.' : 'No PRs here.',
      body: `Nothing ${label}${repo ? ` in ${repo}` : ''}. Try widening the scope.`,
      suggestion: {
        title: '',
        body: '',
        ctaLabel: repo ? `All in ${repo}` : 'All involving you',
        onCta: () => onFiltersChange({ ...filters, scope: 'all' }),
      },
    };
  }

  // 4) Scope=All with a repo set — suggest dropping the repo.
  if (repo) {
    return {
      title: 'No open PRs.',
      body: `Nothing open in ${repo} right now.`,
      suggestion: {
        title: '',
        body: '',
        ctaLabel: 'Show all PRs involving you',
        onCta: () => onFiltersChange({ ...filters, repo: '' }),
      },
    };
  }

  // 5) Truly empty inbox.
  return {
    title: 'Inbox zero.',
    body: 'Nothing matches your current filters.',
    suggestion: null,
  };
}

export function EmptyState({ filters, searchQuery, onFiltersChange, onClearSearch }: Props) {
  const { title, body, suggestion } = pick(filters, searchQuery, onFiltersChange, onClearSearch);

  return (
    <div className="prq-empty">
      <div className="prq-empty__icon">
        <Icon.PR size={22} color="var(--ink-muted)" strokeWidth={1.4} />
      </div>
      <div className="prq-empty__title">
        {title.replace(/\.$/, '')}
        <span className="prq-accent-period">.</span>
      </div>
      <div className="prq-empty__body">{body}</div>
      {suggestion && (
        <button
          type="button"
          onClick={suggestion.onCta}
          className="prq-pill-btn prq-pill-btn--primary"
          style={{ marginTop: 14, padding: '8px 14px' }}
        >
          {suggestion.ctaLabel}
        </button>
      )}
    </div>
  );
}
