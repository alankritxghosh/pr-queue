import { useEffect, useMemo, useRef, useState } from 'react';

type Props = {
  value: string;
  recents: string[];
  onChange: (next: string) => void;
  onSearch: (q: string, signal?: AbortSignal) => Promise<string[]>;
};

export function RepoPicker({ value, recents, onChange, onSearch }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const remoteAbortRef = useRef<AbortController | null>(null);
  const remoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const filteredRecents = useMemo(() => {
    const q = query.trim().toLowerCase();
    const seen = new Set<string>();
    const list: string[] = [];
    for (const r of recents) {
      if (seen.has(r)) continue;
      seen.add(r);
      if (!q || r.toLowerCase().includes(q)) list.push(r);
      if (list.length >= 8) break;
    }
    return list;
  }, [recents, query]);

  useEffect(() => {
    const trimmed = query.trim();
    if (remoteTimerRef.current) clearTimeout(remoteTimerRef.current);
    remoteAbortRef.current?.abort();
    if (trimmed.length < 2) {
      setRemote([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    remoteTimerRef.current = setTimeout(async () => {
      const ac = new AbortController();
      remoteAbortRef.current = ac;
      try {
        const hits = await onSearch(trimmed, ac.signal);
        if (ac.signal.aborted) return;
        setRemote(hits);
      } catch {
        // ignore
      } finally {
        if (!ac.signal.aborted) setSearching(false);
      }
    }, 220);
    return () => {
      if (remoteTimerRef.current) clearTimeout(remoteTimerRef.current);
    };
  }, [query, onSearch]);

  const remoteFiltered = useMemo(() => {
    const recentsSet = new Set(filteredRecents);
    return remote.filter((r) => !recentsSet.has(r)).slice(0, 10);
  }, [remote, filteredRecents]);

  const select = (next: string) => {
    setOpen(false);
    setQuery('');
    setRemote([]);
    if (next === value) return;
    onChange(next);
  };

  const submitLiteral = () => {
    const trimmed = query.trim();
    if (trimmed && /^[^/\s]+\/[^/\s]+$/.test(trimmed)) {
      select(trimmed);
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="prq-repo-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="prq-eyebrow" style={{ letterSpacing: '0.12em' }}>
          REPO
        </span>
        <span
          className={`prq-repo-trigger__value${value ? '' : ' prq-repo-trigger__value--placeholder'}`}
        >
          {value || 'All involving you'}
        </span>
        <span className="prq-repo-trigger__caret">▾</span>
      </button>
      {open && (
        <div className="prq-popover prq-repo-popover" role="listbox">
          <input
            ref={inputRef}
            type="text"
            className="prq-repo-input"
            value={query}
            spellCheck={false}
            autoComplete="off"
            placeholder="search repos…"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (filteredRecents[0] && !query.trim().includes('/')) {
                  select(filteredRecents[0]);
                } else if (remoteFiltered[0]) {
                  select(remoteFiltered[0]);
                } else {
                  submitLiteral();
                }
              }
            }}
          />
          <button
            type="button"
            onClick={() => select('')}
            className={`prq-sort-option${!value ? ' prq-sort-option--active' : ''}`}
          >
            <span style={{ fontWeight: !value ? 600 : 500 }}>All involving you</span>
            <span className="prq-sort-option__hint">involves:@me</span>
          </button>

          {filteredRecents.length > 0 && <div className="prq-section-label">RECENT</div>}
          {filteredRecents.map((r) => (
            <button
              key={`recent-${r}`}
              type="button"
              onClick={() => select(r)}
              className={`prq-repo-row${r === value ? ' prq-repo-row--active' : ''}`}
            >
              {r}
            </button>
          ))}

          {(searching || remoteFiltered.length > 0) && (
            <div className="prq-section-label">{searching ? 'SEARCHING GITHUB…' : 'GITHUB'}</div>
          )}
          {remoteFiltered.map((r) => (
            <button
              key={`remote-${r}`}
              type="button"
              onClick={() => select(r)}
              className={`prq-repo-row${r === value ? ' prq-repo-row--active' : ''}`}
            >
              {r}
            </button>
          ))}

          {query.trim() &&
            /^[^/\s]+\/[^/\s]+$/.test(query.trim()) &&
            !filteredRecents.includes(query.trim()) &&
            !remoteFiltered.includes(query.trim()) && (
              <button type="button" onClick={submitLiteral} className="prq-repo-fallback">
                Use {query.trim()} ↵
              </button>
            )}
        </div>
      )}
    </div>
  );
}
