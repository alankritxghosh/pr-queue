import { useState } from 'react';
import { approvePr } from '../lib/github';
import { Icon } from './Icon';

type Props = {
  token: string;
  prNodeId: string;
  canApprove: boolean;
  onActionDone: () => void;
};

type Phase =
  | { kind: 'idle' }
  | { kind: 'approving' }
  | { kind: 'approved' }
  | { kind: 'error'; message: string };

export function PrActions({ token, prNodeId, canApprove, onActionDone }: Props) {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });

  const stop = (e: React.MouseEvent | React.KeyboardEvent) => e.stopPropagation();

  const onApprove = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (phase.kind === 'approving' || phase.kind === 'approved') return;
    setPhase({ kind: 'approving' });
    try {
      await approvePr(token, prNodeId);
      setPhase({ kind: 'approved' });
      onActionDone();
    } catch (err) {
      setPhase({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Approve failed',
      });
    }
  };

  if (phase.kind === 'approved') {
    return (
      <span
        onClick={stop}
        className="prq-mono-meta prq-actions-status prq-actions-status--ok"
        style={{ animation: 'prq-pop 280ms cubic-bezier(0.2, 0.8, 0.2, 1) both' }}
      >
        <Icon.Check size={11} color="var(--state-open)" />
        <span>APPROVED</span>
      </span>
    );
  }

  if (phase.kind === 'error') {
    return (
      <span onClick={stop} className="prq-mono-meta prq-actions-status prq-actions-status--err">
        <Icon.X size={11} color="var(--state-closed)" />
        <span className="prq-actions-status__msg">{phase.message}</span>
        <button
          type="button"
          onClick={(e) => {
            stop(e);
            setPhase({ kind: 'idle' });
          }}
          className="prq-pill-btn prq-pill-btn--row"
          style={{ padding: '0 6px', fontSize: 10 }}
        >
          Dismiss
        </button>
      </span>
    );
  }

  if (!canApprove) return null;

  const approving = phase.kind === 'approving';
  return (
    <button
      type="button"
      onClick={onApprove}
      disabled={approving}
      className="prq-pill-btn prq-pill-btn--primary prq-pill-btn--row"
    >
      <Icon.Check size={10} color="var(--accent-ink)" />
      {approving ? 'Approving…' : 'Approve'}
    </button>
  );
}
