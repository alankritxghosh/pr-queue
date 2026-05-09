import { useState } from 'react';
import { relativeTime } from '../lib/relativeTime';
import type { PullRequest } from '../lib/types';
import { Avatar } from './Avatar';
import { BranchChip } from './BranchChip';
import { ChecksDot } from './ChecksDot';
import { Icon } from './Icon';
import { PrActions } from './PrActions';
import { ReviewPill } from './ReviewPill';
import { StateBadge } from './StateBadge';

const STATE_COLOR: Record<PullRequest['state'], string> = {
  open: 'var(--state-open)',
  draft: 'var(--state-draft)',
  merged: 'var(--state-merged)',
  closed: 'var(--state-closed)',
};

type Props = {
  pr: PullRequest;
  last: boolean;
  index?: number;
  selected?: boolean;
  token?: string | null;
  onSelect: () => void;
  onOpen: (pr: PullRequest) => void;
  onActionDone?: () => void;
};

function actionable(pr: PullRequest): boolean {
  return pr.state === 'open' && !pr.viewerIsAuthor;
}

function indexLabel(i?: number): string | null {
  if (i === undefined) return null;
  const n = i + 1;
  return n < 10 ? `0${n}` : String(n);
}

function DiffStats({ pr }: { pr: PullRequest }) {
  if (pr.additions === 0 && pr.deletions === 0) return null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <span className="prq-diff-add">+{pr.additions}</span>
      <span className="prq-diff-del">−{pr.deletions}</span>
    </span>
  );
}

const enterAnim = (i?: number): React.CSSProperties =>
  i === undefined ? {} : { animationDelay: `${Math.min(i, 12) * 22}ms` };

const enterClass = (i?: number) => (i === undefined ? '' : ' prq-row-enter');

function dragHandlers(pr: PullRequest) {
  return {
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData('text/uri-list', pr.htmlUrl);
      e.dataTransfer.setData('text/plain', pr.htmlUrl);
      e.dataTransfer.effectAllowed = 'copyLink';
    },
  };
}

function RowActions({
  pr,
  token,
  onOpen,
  onActionDone,
}: {
  pr: PullRequest;
  token?: string | null;
  onOpen: (pr: PullRequest) => void;
  onActionDone?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const stop = (e: React.MouseEvent) => e.stopPropagation();

  const onCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(pr.htmlUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // ignore
    }
  };

  return (
    <div className="prq-row__actions" onClick={stop} onKeyDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={`prq-action-link${copied ? ' prq-action-link--ok' : ''}`}
        title={copied ? 'Copied!' : 'Copy link to PR'}
        aria-label={copied ? 'Copied' : 'Copy link'}
        onClick={onCopy}
      >
        {copied ? <Icon.Check size={11} color="var(--state-open)" /> : <Icon.Link size={11} />}
        <span>{copied ? 'Copied' : 'Copy link'}</span>
      </button>
      <button
        type="button"
        className="prq-action-link"
        title="Open PR in new tab"
        aria-label="Open in new tab"
        onClick={(e) => {
          stop(e);
          onOpen(pr);
        }}
      >
        <Icon.External size={11} />
        <span>Open</span>
      </button>
      <span className="prq-row__actions-spacer" />
      {token && actionable(pr) && (
        <PrActions
          token={token}
          prNodeId={pr.nodeId}
          canApprove={pr.reviewDecision !== 'approved'}
          onActionDone={() => onActionDone?.()}
        />
      )}
    </div>
  );
}

export function PrRow({ pr, last, index, selected, token, onSelect, onOpen, onActionDone }: Props) {
  const cls = [
    'prq-row',
    last ? 'prq-row--last' : '',
    selected ? 'prq-row--selected' : '',
    enterClass(index).trim(),
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      style={enterAnim(index)}
      className={cls}
      {...dragHandlers(pr)}
    >
      <div className="prq-row__top">
        <div className="prq-row__badges">
          {indexLabel(index) && <span className="prq-row__index">{indexLabel(index)}</span>}
          <StateBadge state={pr.state} />
          <ReviewPill decision={pr.reviewDecision} />
        </div>
        <span className="prq-row__time">
          <DiffStats pr={pr} />
          <span>{relativeTime(pr.updatedAt)}</span>
        </span>
      </div>
      <div className="prq-row__title">{pr.title}</div>
      <div className="prq-row__meta">
        <BranchChip branch={pr.branch} iconSize={11} />
        <span className="prq-row__num">#{pr.number}</span>
        <span className="prq-row__sep">·</span>
        <Avatar initial={pr.avatarInitial} hue={pr.avatarHue} url={pr.avatarUrl} size={13} />
        <span className="prq-row__meta-truncate">{pr.author}</span>
        <span className="prq-row__right">
          <ChecksDot checks={pr.checks} htmlUrl={pr.htmlUrl} />
          {pr.comments > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <Icon.Comment size={10} color="var(--ink-muted)" />
              {pr.comments}
            </span>
          )}
        </span>
      </div>
      <RowActions pr={pr} token={token} onOpen={onOpen} onActionDone={onActionDone} />
    </div>
  );
}

export function PrRowCompact({
  pr,
  last,
  index,
  selected,
  token,
  onSelect,
  onOpen,
  onActionDone,
}: Props) {
  const cls = [
    'prq-row-compact',
    selected ? 'prq-row-compact--selected' : '',
    enterClass(index).trim(),
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      className={cls}
      style={{
        ...enterAnim(index),
        borderBottom: last ? 'none' : '1px solid var(--border)',
      }}
      {...dragHandlers(pr)}
    >
      <div className="prq-row-compact__stripe" style={{ background: STATE_COLOR[pr.state] }} />
      <div className="prq-row-compact__body">
        <div className="prq-row-compact__top">
          {indexLabel(index) && <span className="prq-row__index">{indexLabel(index)}</span>}
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 10,
              color: 'var(--ink-muted)',
              fontVariantNumeric: 'tabular-nums',
              flexShrink: 0,
            }}
          >
            #{pr.number}
          </span>
          <span className="prq-row-compact__title">{pr.title}</span>
          <ReviewPill decision={pr.reviewDecision} />
        </div>
        <div className="prq-row-compact__meta">
          <Avatar initial={pr.avatarInitial} hue={pr.avatarHue} url={pr.avatarUrl} size={12} />
          <BranchChip branch={pr.branch} iconSize={10} />
          <span className="prq-row__sep">·</span>
          <span style={{ flexShrink: 0 }}>{relativeTime(pr.updatedAt)}</span>
          <span className="prq-row__right" style={{ gap: 6 }}>
            <DiffStats pr={pr} />
            <ChecksDot checks={pr.checks} htmlUrl={pr.htmlUrl} />
            {pr.comments > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                <Icon.Comment size={10} color="var(--ink-muted)" />
                {pr.comments}
              </span>
            )}
          </span>
        </div>
        <RowActions pr={pr} token={token} onOpen={onOpen} onActionDone={onActionDone} />
      </div>
    </div>
  );
}
