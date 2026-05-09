import { useState } from 'react';

type Props = {
  initial: string;
  hue: number;
  url?: string | null;
  size?: number;
};

export function Avatar({ initial, hue, url, size = 16 }: Props) {
  const [errored, setErrored] = useState(false);
  const showImg = !!url && !errored;
  const bg = `oklch(0.78 0.10 ${hue})`;

  if (showImg) {
    return (
      <img
        className="prq-avatar"
        src={`${url}${url!.includes('?') ? '&' : '?'}s=${size * 2}`}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setErrored(true)}
        style={{ width: size, height: size, background: bg }}
      />
    );
  }

  const fg = `oklch(0.30 0.05 ${hue})`;
  return (
    <span
      className="prq-avatar prq-avatar--initial"
      style={{
        width: size,
        height: size,
        background: bg,
        color: fg,
        fontSize: size * 0.55,
      }}
    >
      {initial}
    </span>
  );
}
