// Apply the saved accent color as CSS custom properties on the root element.
// `--accent-ink` is computed from luminance so text on the accent stays readable.

import { getAccent } from './storage';

function accentInk(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#0E0E0C';
  const r = Number.parseInt(m[1].slice(0, 2), 16) / 255;
  const g = Number.parseInt(m[1].slice(2, 4), 16) / 255;
  const b = Number.parseInt(m[1].slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.55 ? '#0E0E0C' : '#FBFAF6';
}

export function applyAccent(hex: string): void {
  document.documentElement.style.setProperty('--accent', hex);
  document.documentElement.style.setProperty('--accent-ink', accentInk(hex));
}

export async function loadAccent(): Promise<void> {
  applyAccent(await getAccent());
}

export function watchAccent(): () => void {
  const onChange = (changes: { [k: string]: chrome.storage.StorageChange }) => {
    if (changes.accent?.newValue) applyAccent(changes.accent.newValue as string);
  };
  chrome.storage.onChanged.addListener(onChange);
  return () => chrome.storage.onChanged.removeListener(onChange);
}
