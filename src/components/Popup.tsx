import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AuthError,
  FetchError,
  type RateLimit,
  RateLimitError,
  type ScopeCursor,
  searchPrs,
  searchRepos,
} from '../lib/github';
import {
  getDensity,
  getFilters,
  getPanelCache,
  getRecentRepos,
  getSort,
  getToken,
  setFilters as persistFilters,
  setSort as persistSort,
  recordRepos,
  setPanelCache,
} from '../lib/storage';
import type { Density, Filters, PullRequest, Scope, Sort } from '../lib/types';
import { EmptyState } from './EmptyState';
import { ErrorBanner } from './ErrorBanner';
import { FilterBar } from './FilterBar';
import { Footer } from './Footer';
import { Header } from './Header';
import { NoTokenScreen } from './NoTokenScreen';
import { PrRow, PrRowCompact } from './PrRow';
import { RateLimitBanner } from './RateLimitBanner';
import { SkeletonList } from './SkeletonRow';

type Phase =
  | { kind: 'init' }
  | { kind: 'no-token' }
  | { kind: 'loading' }
  | { kind: 'list'; items: PullRequest[]; syncedAt: number }
  | { kind: 'rate-limit'; resetAt: Date; cached: PullRequest[] }
  | { kind: 'error'; status: number; title: string; body: string };

function syncedLabel(syncedAt: number, now: number): string {
  const sec = Math.max(0, Math.floor((now - syncedAt) / 1000));
  if (sec < 60) return `SYNCED ${sec}s AGO`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `SYNCED ${min}m AGO`;
  return `SYNCED ${Math.floor(min / 60)}h AGO`;
}

const RESERVED_OWNERS = new Set([
  'orgs',
  'organizations',
  'settings',
  'notifications',
  'pulls',
  'issues',
  'marketplace',
  'explore',
  'features',
  'topics',
  'collections',
  'sponsors',
  'login',
  'join',
  'new',
  'search',
]);

function repoFromUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  const m = /^https?:\/\/github\.com\/([^/]+)\/([^/?#]+)/.exec(url);
  if (!m) return null;
  const owner = m[1];
  const name = m[2];
  if (!owner || !name) return null;
  if (RESERVED_OWNERS.has(owner.toLowerCase())) return null;
  return `${owner}/${name}`;
}

async function inferRepoFromActiveTab(): Promise<string | null> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return repoFromUrl(tab?.url);
  } catch {
    return null;
  }
}

function compareForSort(sort: Sort, a: PullRequest, b: PullRequest): number {
  if (sort === 'oldest-review') {
    const aPending = a.reviewDecision === 'review-required' ? 0 : 1;
    const bPending = b.reviewDecision === 'review-required' ? 0 : 1;
    if (aPending !== bPending) return aPending - bPending;
    return a.updatedAt < b.updatedAt ? -1 : 1; // oldest first within pending
  }
  if (sort === 'ci-failing') {
    const rank = (s: PullRequest['checks']) =>
      s === 'fail' ? 0 : s === 'pending' ? 1 : s === 'pass' ? 2 : 3;
    const r = rank(a.checks) - rank(b.checks);
    if (r !== 0) return r;
    return a.updatedAt < b.updatedAt ? 1 : -1;
  }
  if (sort === 'recent-approved') {
    const aApp = a.reviewDecision === 'approved' ? 0 : 1;
    const bApp = b.reviewDecision === 'approved' ? 0 : 1;
    if (aApp !== bApp) return aApp - bApp;
    return a.updatedAt < b.updatedAt ? 1 : -1;
  }
  return a.updatedAt < b.updatedAt ? 1 : -1;
}

export function Popup() {
  const [token, setTokenState] = useState<string | null>(null);
  const [filters, setFiltersState] = useState<Filters | null>(null);
  const [density, setDensityState] = useState<Density>('card');
  const [sort, setSortState] = useState<Sort>('updated');
  const [phase, setPhase] = useState<Phase>({ kind: 'init' });
  const [now, setNow] = useState(() => Date.now());
  const [searchActive, setSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [cursors, setCursors] = useState<Partial<Record<Scope, ScopeCursor>>>({});
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [rateLimit, setRateLimitState] = useState<RateLimit | null>(null);
  const [recentRepos, setRecentReposState] = useState<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const cachedRef = useRef<PullRequest[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  const onSearchToggle = useCallback(() => {
    setSearchActive((v) => {
      const next = !v;
      if (!next) setSearchQuery('');
      return next;
    });
  }, []);

  // Initial load — once we know the final filters, hydrate from a matching
  // panel cache for instant feel; fall through to fetch otherwise.
  useEffect(() => {
    (async () => {
      const [t, f, d, s, recents] = await Promise.all([
        getToken(),
        getFilters(),
        getDensity(),
        getSort(),
        getRecentRepos(),
      ]);
      setTokenState(t);
      setDensityState(d);
      setSortState(s);
      setRecentReposState(recents);

      // First-run seed: if no repo and no recents, try to grab one from the
      // active github.com tab so the picker isn't empty on day one.
      let filtersToUse = f;
      if (!f.repo && recents.length === 0) {
        const inferred = await inferRepoFromActiveTab();
        if (inferred) {
          filtersToUse = { ...f, repo: inferred };
          await recordRepos([inferred]);
          setRecentReposState([inferred]);
        }
      }
      setFiltersState(filtersToUse);

      if (!t) {
        setPhase({ kind: 'no-token' });
        return;
      }

      // Filter-aware cache lookup — only hydrate when scope/state/repo/sort/text match.
      const cache = await getPanelCache(filtersToUse, s, '');
      if (cache && cache.items.length > 0) {
        cachedRef.current = cache.items;
        setTotalCount(cache.total);
        setPhase({ kind: 'list', items: cache.items, syncedAt: cache.at });
      }
    })();
  }, []);

  useEffect(() => {
    const onChange = (changes: { [k: string]: chrome.storage.StorageChange }) => {
      if (changes.density?.newValue) setDensityState(changes.density.newValue as Density);
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, []);

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(i);
  }, []);

  const queryKeyRef = useRef<string>('');

  const fetchData = useCallback(async (tk: string, fs: Filters, srt: Sort, txt: string) => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const key = `${fs.scope}|${fs.state}|${fs.repo}|${srt}|${txt}`;
    const isQueryChange = queryKeyRef.current !== '' && queryKeyRef.current !== key;
    queryKeyRef.current = key;
    if (isQueryChange) {
      cachedRef.current = [];
      setCursors({});
      setTotalCount(null);
      setPhase({ kind: 'loading' });
    } else if (cachedRef.current.length === 0) {
      setPhase({ kind: 'loading' });
    }
    try {
      const {
        items,
        total,
        cursors: nextCursors,
        rateLimit: nextRate,
      } = await searchPrs(tk, fs, ac.signal, undefined, srt, txt);
      if (ac.signal.aborted) return;
      cachedRef.current = items;
      setCursors(nextCursors);
      setTotalCount(total);
      if (nextRate) setRateLimitState(nextRate);
      setPhase({ kind: 'list', items, syncedAt: Date.now() });
      void setPanelCache(fs, srt, txt, items, total);
      // Accumulate recents from results so the picker grows with use
      const repos = Array.from(new Set(items.map((p) => p.repo))).filter(Boolean);
      if (repos.length > 0) {
        void recordRepos(repos).then(() => {
          void getRecentRepos().then(setRecentReposState);
        });
      }
    } catch (err) {
      if (ac.signal.aborted) return;
      if (err instanceof AuthError) {
        setPhase({
          kind: 'error',
          status: 401,
          title: "Your token isn't working anymore.",
          body: 'It may have expired or been revoked. Generate a new one and re-enter it on the options page.',
        });
      } else if (err instanceof RateLimitError) {
        setPhase({ kind: 'rate-limit', resetAt: err.resetAt, cached: cachedRef.current });
      } else if (err instanceof FetchError) {
        setPhase({
          kind: 'error',
          status: err.status,
          title: 'GitHub returned an error.',
          body: err.message || 'Try again in a moment.',
        });
      } else {
        setPhase({
          kind: 'error',
          status: 0,
          title: "Couldn't reach GitHub.",
          body: 'Check your connection and retry.',
        });
      }
    }
  }, []);

  // Debounced server fetch — runs whenever the query (filters / sort / search) changes.
  // The debounce is mostly to coalesce keystrokes in the search box; for filter
  // and sort clicks, 200ms is below the perceptual threshold.
  useEffect(() => {
    if (!token || !filters) return;
    const handle = setTimeout(() => {
      void fetchData(token, filters, sort, searchQuery);
    }, 200);
    return () => clearTimeout(handle);
  }, [token, filters, sort, searchQuery, fetchData]);

  // Clear the toolbar badge when the panel renders the review queue.
  useEffect(() => {
    if (phase.kind !== 'list' || !filters) return;
    if (filters.scope !== 'review' && filters.scope !== 'all') return;
    void chrome.action.setBadgeText({ text: '' });
  }, [phase, filters]);

  const onFiltersChange = useCallback((next: Filters) => {
    setFiltersState(next);
    void persistFilters(next);
  }, []);

  const onSortChange = useCallback((next: Sort) => {
    setSortState(next);
    void persistSort(next);
  }, []);

  const openSettings = useCallback(() => {
    chrome.runtime.openOptionsPage();
  }, []);

  const openPr = useCallback((pr: PullRequest) => {
    chrome.tabs.create({ url: pr.htmlUrl });
  }, []);

  const retry = useCallback(() => {
    if (token && filters) void fetchData(token, filters, sort, searchQuery);
  }, [token, filters, sort, searchQuery, fetchData]);

  const onSearchRepos = useCallback(
    async (q: string, signal?: AbortSignal): Promise<string[]> => {
      if (!token) return [];
      try {
        return await searchRepos(token, q, signal);
      } catch {
        return [];
      }
    },
    [token],
  );

  const hasMore = useMemo(() => Object.values(cursors).some((c) => c?.hasNextPage), [cursors]);

  const loadMore = useCallback(async () => {
    if (!token || !filters || !hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const after: Partial<Record<Scope, string | null>> = {};
      for (const k of Object.keys(cursors) as Scope[]) {
        const c = cursors[k];
        if (c?.hasNextPage) after[k] = c.endCursor;
      }
      const {
        items: more,
        total,
        cursors: nextCursors,
        rateLimit: nextRate,
      } = await searchPrs(token, filters, undefined, after, sort, searchQuery);
      const seen = new Set(cachedRef.current.map((p) => p.id));
      const fresh = more.filter((p) => !seen.has(p.id));
      const merged = [...cachedRef.current, ...fresh];
      cachedRef.current = merged;
      setCursors((prev) => ({ ...prev, ...nextCursors }));
      setTotalCount(total);
      if (nextRate) setRateLimitState(nextRate);
      setPhase((p) =>
        p.kind === 'list' ? { kind: 'list', items: merged, syncedAt: p.syncedAt } : p,
      );
      void setPanelCache(filters, sort, searchQuery, merged, total);
    } catch {
      // swallow — keep current items visible
    } finally {
      setLoadingMore(false);
    }
  }, [token, filters, sort, searchQuery, hasMore, loadingMore, cursors]);

  // The server already filtered + sorted via the GraphQL query. For the two
  // sort options GitHub doesn't natively support (ci-failing, recent-approved)
  // we re-sort the loaded subset client-side as a best-effort.
  const visibleItems = useMemo<PullRequest[]>(() => {
    let items: PullRequest[] = [];
    if (phase.kind === 'list') items = phase.items;
    else if (phase.kind === 'rate-limit') items = phase.cached;
    if (sort === 'ci-failing' || sort === 'recent-approved') {
      return [...items].sort((a, b) => compareForSort(sort, a, b));
    }
    return items;
  }, [phase, sort]);

  // Reset selection + scroll to top when the underlying query changes.
  // (Append-via-loadMore keeps the same filters/search/sort so this won't fire.)
  useEffect(() => {
    setSelectedIndex(0);
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [searchQuery, filters, sort]);

  // Esc still closes the search input when it's focused (handled inline on the
  // input itself in Header.tsx). No global keyboard navigation otherwise.

  const RowComp = density === 'compact' ? PrRowCompact : PrRow;

  const loadedCount =
    phase.kind === 'list'
      ? phase.items.length
      : phase.kind === 'rate-limit'
        ? phase.cached.length
        : 0;
  const displayCount = totalCount != null ? Math.max(totalCount, loadedCount) : loadedCount;

  const headerProps = {
    onOpenSettings: openSettings,
    searchActive,
    searchQuery,
    onSearchToggle,
    onSearchChange: setSearchQuery,
    sort,
    onSortChange,
  };

  if (phase.kind === 'init' || !filters) {
    return (
      <div className="prq-popup">
        <Header count={0} {...headerProps} />
        <SkeletonList />
      </div>
    );
  }

  if (phase.kind === 'no-token') {
    return <NoTokenScreen onSetUp={openSettings} onOpenSettings={openSettings} />;
  }

  if (phase.kind === 'loading') {
    return (
      <div className="prq-popup">
        <Header count={0} {...headerProps} />
        <FilterBar
          filters={filters}
          recentRepos={recentRepos}
          onChange={onFiltersChange}
          onSearchRepos={onSearchRepos}
        />
        <SkeletonList />
        <Footer status="syncing" syncedLabel="SYNCING…" rateLimit={rateLimit} />
      </div>
    );
  }

  if (phase.kind === 'error') {
    return (
      <div className="prq-popup">
        <Header count={0} {...headerProps} />
        <FilterBar
          filters={filters}
          recentRepos={recentRepos}
          onChange={onFiltersChange}
          onSearchRepos={onSearchRepos}
        />
        <ErrorBanner
          status={phase.status}
          title={phase.title}
          body={phase.body}
          onOpenSettings={openSettings}
          onRetry={retry}
        />
        <div style={{ flex: 1 }} />
        <Footer status="offline" syncedLabel="OFFLINE" rateLimit={rateLimit} />
      </div>
    );
  }

  if (phase.kind === 'rate-limit') {
    return (
      <div className="prq-popup">
        <Header count={displayCount} {...headerProps} />
        <FilterBar
          filters={filters}
          recentRepos={recentRepos}
          onChange={onFiltersChange}
          onSearchRepos={onSearchRepos}
        />
        <RateLimitBanner resetAt={phase.resetAt} />
        <div ref={listRef} className="prq-list prq-list--dim">
          {visibleItems.slice(0, 3).map((pr, i, a) => (
            <RowComp
              key={pr.id}
              pr={pr}
              index={i}
              last={i === a.length - 1}
              selected={i === selectedIndex}
              token={token}
              onSelect={() => setSelectedIndex(i)}
              onOpen={openPr}
              onActionDone={retry}
            />
          ))}
        </div>
        <Footer status="offline" syncedLabel="OFFLINE" rateLimit={rateLimit} />
      </div>
    );
  }

  return (
    <div className="prq-popup">
      <Header count={displayCount} {...headerProps} />
      <FilterBar
        filters={filters}
        recentRepos={recentRepos}
        onChange={onFiltersChange}
        onSearchRepos={onSearchRepos}
      />
      {visibleItems.length === 0 ? (
        <EmptyState
          filters={filters}
          searchQuery={searchQuery}
          onFiltersChange={onFiltersChange}
          onClearSearch={() => {
            setSearchQuery('');
            setSearchActive(false);
          }}
        />
      ) : (
        <div ref={listRef} className="prq-list">
          {visibleItems.map((pr, i) => (
            <RowComp
              key={pr.id}
              pr={pr}
              index={i}
              last={i === visibleItems.length - 1 && !hasMore}
              selected={i === selectedIndex}
              token={token}
              onSelect={() => setSelectedIndex(i)}
              onOpen={openPr}
              onActionDone={retry}
            />
          ))}
          {hasMore && (
            <div className="prq-load-more-row">
              <button
                type="button"
                onClick={() => void loadMore()}
                disabled={loadingMore}
                className="prq-pill-btn prq-pill-btn--load-more"
              >
                {loadingMore ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </div>
      )}
      <Footer status="live" syncedLabel={syncedLabel(phase.syncedAt, now)} rateLimit={rateLimit} />
    </div>
  );
}
