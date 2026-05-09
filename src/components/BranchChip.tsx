import { useState } from 'react';
import { Icon } from './Icon';

type Props = {
  branch: string;
  iconSize?: number;
};

export function BranchChip({ branch, iconSize = 11 }: Props) {
  const [copied, setCopied] = useState(false);

  const onClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(branch);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // ignore
    }
  };

  return (
    <button
      type="button"
      className="prq-branch"
      title={copied ? 'Copied branch name' : `Copy branch: ${branch}`}
      onClick={onClick}
    >
      {copied ? (
        <Icon.Check size={iconSize} color="var(--state-open)" />
      ) : (
        <Icon.Branch size={iconSize} color="var(--ink-muted)" />
      )}
      <span className="prq-row__meta-truncate">{branch}</span>
    </button>
  );
}
