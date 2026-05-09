import type { ComponentType, SVGProps } from 'react';
import IconSort from '~icons/lucide/arrow-up-down';
import IconCheck from '~icons/lucide/check';
import IconCopy from '~icons/lucide/copy';
import IconExternal from '~icons/lucide/external-link';
import IconBranch from '~icons/lucide/git-branch';
import IconPR from '~icons/lucide/git-pull-request';
import IconLink from '~icons/lucide/link';
import IconComment from '~icons/lucide/message-square';
import IconSearch from '~icons/lucide/search';
import IconGear from '~icons/lucide/settings';
import IconX from '~icons/lucide/x';

type IconProps = { size?: number; color?: string; strokeWidth?: number };
type SvgComp = ComponentType<SVGProps<SVGSVGElement>>;

const wrap =
  (Component: SvgComp) =>
  ({ size = 14, color = 'currentColor', strokeWidth = 1.6 }: IconProps) => (
    <Component
      width={size}
      height={size}
      color={color}
      style={{ strokeWidth }}
      aria-hidden="true"
    />
  );

export const Icon = {
  PR: wrap(IconPR),
  Gear: wrap(IconGear),
  Search: wrap(IconSearch),
  Comment: wrap(IconComment),
  Check: wrap(IconCheck),
  X: wrap(IconX),
  Sort: wrap(IconSort),
  External: wrap(IconExternal),
  Copy: wrap(IconCopy),
  Branch: wrap(IconBranch),
  Link: wrap(IconLink),
};
