import type { ReviewDecision } from '../lib/types';

const META: Partial<Record<Exclude<ReviewDecision, null>, { label: string; cls: string }>> = {
  approved: { label: 'APPROVED', cls: 'prq-review-pill--approved' },
  'changes-requested': { label: 'CHANGES', cls: 'prq-review-pill--changes' },
};

export function ReviewPill({ decision }: { decision: ReviewDecision }) {
  if (!decision) return null;
  const m = META[decision];
  if (!m) return null;
  return <span className={`prq-review-pill ${m.cls}`}>{m.label}</span>;
}
