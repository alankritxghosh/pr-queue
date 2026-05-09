export type Scope = 'all' | 'authored' | 'review';
export type State = 'open' | 'draft' | 'merged' | 'closed';
export type CheckStatus = 'pass' | 'fail' | 'pending' | null;
export type ReviewDecision = 'approved' | 'changes-requested' | 'review-required' | null;
export type Sort = 'updated' | 'oldest-review' | 'ci-failing' | 'recent-approved';

export const DEFAULT_SORT: Sort = 'updated';

export type AccentPreset = {
  name: string;
  hex: string;
};

export const ACCENT_PRESETS: AccentPreset[] = [
  { name: 'Graphite', hex: '#212121' },
  { name: 'Coral', hex: '#E89B7E' },
  { name: 'Lime', hex: '#D4F26A' },
  { name: 'Sky', hex: '#7BC9F0' },
  { name: 'Amber', hex: '#E5C46B' },
  { name: 'Violet', hex: '#B98FFF' },
  { name: 'Paper', hex: '#F4F1EA' },
];

export const DEFAULT_ACCENT = '#212121';

export type Filters = {
  scope: Scope;
  state: State;
  repo: string;
};

export type Density = 'card' | 'compact';

export type PullRequest = {
  id: number;
  nodeId: string;
  number: number;
  title: string;
  repo: string;
  branch: string;
  author: string;
  avatarUrl: string | null;
  avatarHue: number;
  avatarInitial: string;
  state: State;
  updatedAt: string;
  htmlUrl: string;
  comments: number;
  additions: number;
  deletions: number;
  checks: CheckStatus;
  reviewDecision: ReviewDecision;
  viewerIsAuthor: boolean;
};

export const DEFAULT_FILTERS: Filters = {
  scope: 'all',
  state: 'open',
  repo: '',
};
