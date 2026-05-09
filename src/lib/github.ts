import type {
  CheckStatus,
  Filters,
  PullRequest,
  ReviewDecision,
  Scope,
  Sort,
  State,
} from './types';

export class AuthError extends Error {
  constructor() {
    super('GitHub rejected the token (401).');
    this.name = 'AuthError';
  }
}

export class RateLimitError extends Error {
  resetAt: Date;
  constructor(resetAt: Date) {
    super('GitHub rate limit exceeded.');
    this.name = 'RateLimitError';
    this.resetAt = resetAt;
  }
}

export class FetchError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'FetchError';
    this.status = status;
  }
}

const SCOPE_QUALIFIER: Record<Scope, string> = {
  all: 'involves:@me',
  authored: 'author:@me',
  review: 'review-requested:@me',
};

function stateQualifier(state: State): string {
  if (state === 'open') return 'is:open draft:false';
  if (state === 'draft') return 'is:open draft:true';
  if (state === 'merged') return 'is:merged';
  return 'is:closed is:unmerged';
}

function sortQualifier(sort: Sort): string {
  // GitHub natively supports updated-asc / updated-desc; everything else stays
  // client-side after the server returns its results.
  if (sort === 'oldest-review') return 'sort:updated-asc';
  return 'sort:updated-desc';
}

function buildScopeQuery(
  scope: Scope,
  state: State,
  repo: string,
  sort: Sort,
  text: string,
): string {
  const r = repo.trim();
  const repoQual = r ? `repo:${r}` : '';
  // When a repo is selected, "All" means every PR in that repo (no involves filter).
  // Authored / Review keep their qualifiers either way.
  let scopeQual: string;
  if (scope === 'all' && r) scopeQual = '';
  else scopeQual = SCOPE_QUALIFIER[scope];
  const t = text.trim();
  return [t, 'is:pr', stateQualifier(state), repoQual, scopeQual, sortQualifier(sort)]
    .filter(Boolean)
    .join(' ');
}

function hashHue(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h) % 360;
}

const GRAPHQL_URL = 'https://api.github.com/graphql';

async function graphql<T>(
  token: string,
  query: string,
  variables: Record<string, unknown> = {},
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch(GRAPHQL_URL, {
    method: 'POST',
    signal,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (res.status === 401) throw new AuthError();
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get('X-RateLimit-Remaining');
    if (remaining === '0') {
      const resetSec = Number(res.headers.get('X-RateLimit-Reset') ?? '0');
      throw new RateLimitError(new Date(resetSec * 1000));
    }
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new FetchError(res.status, body || res.statusText);
  }
  const json = (await res.json()) as {
    data?: T;
    errors?: Array<{ message: string }>;
  };
  if (json.errors?.length) {
    throw new FetchError(200, json.errors.map((e) => e.message).join('; '));
  }
  if (!json.data) throw new FetchError(200, 'No data returned');
  return json.data;
}

const PR_FRAGMENT = `
fragment PR on PullRequest {
  id
  databaseId
  number
  title
  url
  state
  isDraft
  updatedAt
  reviewDecision
  viewerDidAuthor
  additions
  deletions
  headRefName
  comments { totalCount }
  repository { nameWithOwner }
  author { login avatarUrl }
  commits(last: 1) {
    nodes { commit { statusCheckRollup { state } } }
  }
}
`;

type GqlPR = {
  id: string;
  databaseId: number;
  number: number;
  title: string;
  url: string;
  state: 'OPEN' | 'CLOSED' | 'MERGED';
  isDraft: boolean;
  updatedAt: string;
  reviewDecision: 'APPROVED' | 'CHANGES_REQUESTED' | 'REVIEW_REQUIRED' | null;
  viewerDidAuthor: boolean;
  additions: number;
  deletions: number;
  headRefName: string;
  comments: { totalCount: number };
  repository: { nameWithOwner: string };
  author: { login: string; avatarUrl: string } | null;
  commits: {
    nodes: Array<{
      commit: {
        statusCheckRollup: {
          state: 'SUCCESS' | 'FAILURE' | 'ERROR' | 'PENDING' | 'EXPECTED';
        } | null;
      };
    }>;
  };
};

function mapState(p: GqlPR): State {
  if (p.state === 'MERGED') return 'merged';
  if (p.state === 'CLOSED') return 'closed';
  if (p.isDraft) return 'draft';
  return 'open';
}

function mapChecks(p: GqlPR): CheckStatus {
  const rollup = p.commits.nodes[0]?.commit.statusCheckRollup;
  if (!rollup) return null;
  if (rollup.state === 'SUCCESS') return 'pass';
  if (rollup.state === 'FAILURE' || rollup.state === 'ERROR') return 'fail';
  return 'pending';
}

function mapReview(p: GqlPR): ReviewDecision {
  if (p.reviewDecision === 'APPROVED') return 'approved';
  if (p.reviewDecision === 'CHANGES_REQUESTED') return 'changes-requested';
  if (p.reviewDecision === 'REVIEW_REQUIRED') return 'review-required';
  return null;
}

function mapPr(p: GqlPR): PullRequest {
  const author = p.author?.login ?? 'unknown';
  return {
    id: p.databaseId,
    nodeId: p.id,
    number: p.number,
    title: p.title,
    repo: p.repository.nameWithOwner,
    branch: p.headRefName,
    author,
    avatarUrl: p.author?.avatarUrl ?? null,
    avatarHue: hashHue(author),
    avatarInitial: (author[0] ?? '?').toUpperCase(),
    state: mapState(p),
    updatedAt: p.updatedAt,
    htmlUrl: p.url,
    comments: p.comments.totalCount,
    additions: p.additions,
    deletions: p.deletions,
    checks: mapChecks(p),
    reviewDecision: mapReview(p),
    viewerIsAuthor: p.viewerDidAuthor,
  };
}

export type ScopeCursor = { endCursor: string | null; hasNextPage: boolean };
export type RateLimit = { remaining: number; limit: number };
export type SearchResult = {
  items: PullRequest[];
  total: number;
  cursors: Partial<Record<Scope, ScopeCursor>>;
  rateLimit: RateLimit | null;
};

const PAGE_SIZE = 20;

export async function searchPrs(
  token: string,
  filters: Filters,
  signal?: AbortSignal,
  after: Partial<Record<Scope, string | null>> = {},
  sort: Sort = 'updated',
  text = '',
): Promise<SearchResult> {
  const scope = filters.scope;
  const query = `${PR_FRAGMENT}
    query Q($q: String!, $a: String) {
      rateLimit { remaining limit }
      search(query: $q, type: ISSUE, first: ${PAGE_SIZE}, after: $a) {
        issueCount
        pageInfo { endCursor hasNextPage }
        nodes { ... on PullRequest { ...PR } }
      }
    }`;
  const variables = {
    q: buildScopeQuery(scope, filters.state, filters.repo, sort, text),
    a: after[scope] ?? null,
  };
  type Resp = {
    rateLimit: { remaining: number; limit: number } | null;
    search: {
      issueCount: number;
      pageInfo: { endCursor: string | null; hasNextPage: boolean };
      nodes: GqlPR[];
    };
  };
  const data = await graphql<Resp>(token, query, variables, signal);
  const items = data.search.nodes.map(mapPr).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  return {
    items,
    total: data.search.issueCount,
    cursors: {
      [scope]: {
        endCursor: data.search.pageInfo.endCursor,
        hasNextPage: data.search.pageInfo.hasNextPage,
      },
    },
    rateLimit: data.rateLimit
      ? { remaining: data.rateLimit.remaining, limit: data.rateLimit.limit }
      : null,
  };
}

// Minimal live search used by the omnibox (no rollup / review decision so it's fast).
export type OmniboxHit = {
  number: number;
  title: string;
  repo: string;
  author: string;
  htmlUrl: string;
};

/**
 * Live GitHub search for the omnibox. The caller composes the full search
 * query string (text + qualifiers) and we forward it to GraphQL. No client
 * filter, no caching — the server is the source of truth.
 */
export async function omniboxSearch(
  token: string,
  finalQuery: string,
  signal?: AbortSignal,
): Promise<OmniboxHit[]> {
  const query = `
    query Q($q: String!) {
      search(query: $q, type: ISSUE, first: 8) {
        nodes {
          ... on PullRequest {
            number
            title
            url
            repository { nameWithOwner }
            author { login }
          }
        }
      }
    }`;
  type Resp = {
    search: {
      nodes: Array<{
        number: number;
        title: string;
        url: string;
        repository: { nameWithOwner: string };
        author: { login: string } | null;
      }>;
    };
  };
  const data = await graphql<Resp>(token, query, { q: finalQuery.trim() }, signal);
  return data.search.nodes.map((n) => ({
    number: n.number,
    title: n.title,
    repo: n.repository.nameWithOwner,
    author: n.author?.login ?? 'unknown',
    htmlUrl: n.url,
  }));
}

// Live repository search for the picker. Uses the user's PAT permissions, so
// private repos are visible too. Layer GitHub qualifiers (e.g. "user:foo") in
// the text if you need to scope further.
export async function searchRepos(
  token: string,
  text: string,
  signal?: AbortSignal,
): Promise<string[]> {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const query = `
    query Q($q: String!) {
      search(query: $q, type: REPOSITORY, first: 10) {
        nodes {
          ... on Repository { nameWithOwner }
        }
      }
    }`;
  type Resp = {
    search: { nodes: Array<{ nameWithOwner?: string }> };
  };
  const data = await graphql<Resp>(token, query, { q: trimmed }, signal);
  return data.search.nodes
    .map((n) => n.nameWithOwner)
    .filter((s): s is string => typeof s === 'string');
}

export type Viewer = {
  login: string;
  rateRemaining: number;
  rateLimit: number;
};

export async function fetchViewer(token: string): Promise<Viewer> {
  const res = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
    },
  });
  if (res.status === 401) throw new AuthError();
  if (!res.ok) throw new FetchError(res.status, res.statusText);
  const json = (await res.json()) as { login: string };
  const rateLimit = Number(res.headers.get('X-RateLimit-Limit') ?? '0');
  const rateRemaining = Number(res.headers.get('X-RateLimit-Remaining') ?? '0');
  return { login: json.login, rateLimit, rateRemaining };
}

// ---- Mutations ----

export async function approvePr(token: string, prNodeId: string): Promise<void> {
  const query = `
    mutation Approve($id: ID!) {
      addPullRequestReview(input: { pullRequestId: $id, event: APPROVE }) {
        pullRequestReview { id }
      }
    }
  `;
  await graphql(token, query, { id: prNodeId });
}

export async function commentOnPr(token: string, prNodeId: string, body: string): Promise<void> {
  const query = `
    mutation Comment($id: ID!, $body: String!) {
      addComment(input: { subjectId: $id, body: $body }) {
        commentEdge { node { id } }
      }
    }
  `;
  await graphql(token, query, { id: prNodeId, body });
}
