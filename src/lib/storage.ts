import {
  DEFAULT_ACCENT,
  DEFAULT_FILTERS,
  DEFAULT_SORT,
  type Density,
  type Filters,
  type PullRequest,
  type Sort,
} from './types';

const TOKEN_KEY = 'gh_token';
const FILTERS_KEY = 'filters';
const DENSITY_KEY = 'density';
const SORT_KEY = 'sort';
const ACCENT_KEY = 'accent';
const RECENT_REPOS_KEY = 'recent_repos';
const PANEL_CACHE_KEY = 'panel_cache';

const MAX_RECENT_REPOS = 30;

export async function getToken(): Promise<string | null> {
  const r = await chrome.storage.local.get(TOKEN_KEY);
  return r[TOKEN_KEY] ?? null;
}

export async function setToken(token: string): Promise<void> {
  await chrome.storage.local.set({ [TOKEN_KEY]: token });
}

export async function clearToken(): Promise<void> {
  await chrome.storage.local.remove(TOKEN_KEY);
}

export async function getFilters(): Promise<Filters> {
  const r = await chrome.storage.local.get(FILTERS_KEY);
  const raw = r[FILTERS_KEY] as
    | Filters
    | { scopes?: string[]; scope?: string; state?: string; repo?: string }
    | undefined;
  if (!raw || !raw.state) return DEFAULT_FILTERS;
  const state = raw.state as Filters['state'];
  const repo = typeof raw.repo === 'string' ? raw.repo : '';
  if ('scope' in raw && typeof raw.scope === 'string') {
    if (raw.scope === 'all' || raw.scope === 'authored' || raw.scope === 'review') {
      return { scope: raw.scope, state, repo };
    }
  }
  // legacy multi-scope shape — collapse to a single scope
  if ('scopes' in raw && Array.isArray(raw.scopes)) {
    if (raw.scopes.includes('review')) return { scope: 'review', state, repo };
    if (raw.scopes.includes('authored')) return { scope: 'authored', state, repo };
    return { scope: 'all', state, repo };
  }
  return DEFAULT_FILTERS;
}

export async function setFilters(filters: Filters): Promise<void> {
  await chrome.storage.local.set({ [FILTERS_KEY]: filters });
}

export async function getDensity(): Promise<Density> {
  const r = await chrome.storage.local.get(DENSITY_KEY);
  const d = r[DENSITY_KEY];
  return d === 'compact' ? 'compact' : 'card';
}

export async function setDensity(density: Density): Promise<void> {
  await chrome.storage.local.set({ [DENSITY_KEY]: density });
}

export async function getSort(): Promise<Sort> {
  const r = await chrome.storage.local.get(SORT_KEY);
  const v = r[SORT_KEY] as Sort | undefined;
  return v ?? DEFAULT_SORT;
}

export async function setSort(sort: Sort): Promise<void> {
  await chrome.storage.local.set({ [SORT_KEY]: sort });
}

export async function getAccent(): Promise<string> {
  const r = await chrome.storage.local.get(ACCENT_KEY);
  const v = r[ACCENT_KEY];
  return typeof v === 'string' ? v : DEFAULT_ACCENT;
}

export async function setAccent(hex: string): Promise<void> {
  await chrome.storage.local.set({ [ACCENT_KEY]: hex });
}

// ---- Recent repos (most-recent first) ----

export async function getRecentRepos(): Promise<string[]> {
  const r = await chrome.storage.local.get(RECENT_REPOS_KEY);
  const v = r[RECENT_REPOS_KEY];
  return Array.isArray(v) ? (v as string[]).filter((s) => typeof s === 'string') : [];
}

export async function recordRepos(repos: string[]): Promise<void> {
  if (repos.length === 0) return;
  const existing = await getRecentRepos();
  const seen = new Set<string>();
  const next: string[] = [];
  for (const r of [...repos, ...existing]) {
    const v = r.trim();
    if (!v || seen.has(v)) continue;
    seen.add(v);
    next.push(v);
    if (next.length >= MAX_RECENT_REPOS) break;
  }
  await chrome.storage.local.set({ [RECENT_REPOS_KEY]: next });
}

// ---- Session cache (in-memory across SW restarts; cleared on browser restart) ----
// panel_cache is filter-aware. Only hydrated when scope/state/repo match the
// current filters; carries the GraphQL `issueCount` total alongside items.

type PanelCache = {
  scope: Filters['scope'];
  state: Filters['state'];
  repo: string;
  sort: Sort;
  text: string;
  items: PullRequest[];
  total: number;
  at: number;
};

export async function getPanelCache(
  filters: Filters,
  sort: Sort,
  text: string,
): Promise<PanelCache | null> {
  if (!chrome.storage.session) return null;
  const r = await chrome.storage.session.get(PANEL_CACHE_KEY);
  const v = r[PANEL_CACHE_KEY] as PanelCache | undefined;
  if (!v || !Array.isArray(v.items)) return null;
  if (
    v.scope !== filters.scope ||
    v.state !== filters.state ||
    v.repo !== filters.repo ||
    v.sort !== sort ||
    v.text !== text
  ) {
    return null;
  }
  return v;
}

export async function setPanelCache(
  filters: Filters,
  sort: Sort,
  text: string,
  items: PullRequest[],
  total: number,
): Promise<void> {
  if (!chrome.storage.session) return;
  const value: PanelCache = {
    scope: filters.scope,
    state: filters.state,
    repo: filters.repo,
    sort,
    text,
    items,
    total,
    at: Date.now(),
  };
  await chrome.storage.session.set({ [PANEL_CACHE_KEY]: value });
}
