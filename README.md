# PR Queue

A Chrome side panel for triaging GitHub pull requests. Live data via GitHub's
GraphQL API — no scraping, no proxying, no third-party servers. Your PAT
stays in `chrome.storage.local`.

## What it does

- **Side panel** that follows you around Chrome, showing a paginated, filterable
  list of pull requests scoped to a repo you pick.
- **Repo picker** with live GitHub search — any repo your token can see.
- **Filters**: scope (All / Authored / Review-requested), state (Open / Draft
  / Merged / Closed), free-text search.
- **Sort** by recently updated, oldest review-pending, CI failing, or recently
  approved. Server-side where GitHub natively supports it.
- **Quick actions** per row: copy link, open in new tab, approve, drag the PR
  URL into another app.
- **Branch chip** — click to copy the head branch name.
- **Density toggle** (card / compact) and **accent color picker** with light
  + dark mode (system-driven).
- **Omnibox** keyword `pr` — live GitHub search from the address bar.
- **Global shortcut** `⌘⇧G` (`Ctrl+Shift+G` on Linux/Windows) to open the panel.
- **Background polling** every 5 minutes — toolbar badge shows your
  review-requested count; icon flips red when one of your authored PRs has
  CI failing. Pauses while you're idle.
- **Rate-limit display** in the panel footer (GraphQL points remaining this
  hour, exact numbers).
- **Filter-aware session cache** for instant repaints when filters match.

## Tech

- Manifest V3, side panel as the primary surface.
- Vite + React 18 + TypeScript, [`@crxjs/vite-plugin`](https://crxjs.dev/vite-plugin)
  for HMR + manifest authoring.
- [`unplugin-icons`](https://github.com/unplugin/unplugin-icons) for inlined
  Lucide SVGs (only the glyphs we use ship to the bundle).
- [Biome](https://biomejs.dev/) for formatting + linting.
- All UI styles live in `src/styles/{tokens,components,global}.css` — tokens
  for colors/fonts, components for shared classes, global for resets and
  animation keyframes. Components reference classes via `className`; only
  truly-dynamic values (avatar hue, row stagger delay, etc.) stay inline.

## Develop

```bash
pnpm install
pnpm dev          # vite dev server with crxjs HMR (writes to dist/)
pnpm build        # tsc -b && vite build → dist/
pnpm check        # biome format + lint with --write
pnpm lint         # biome lint only
```

After `pnpm build`, load `dist/` as an unpacked extension:

1. `chrome://extensions` → toggle **Developer mode** on
2. **Load unpacked** → pick the `dist/` directory
3. Click the toolbar icon to open the side panel; or press `⌘⇧G`
4. First run → click the gear in the panel header → paste a GitHub PAT

## Tokens & permissions

- The PAT lives in `chrome.storage.local` only. Never sent anywhere except
  `https://api.github.com/graphql` and `/user` over TLS.
- Manifest permissions: `storage`, `alarms`, `sidePanel`, `idle`,
  `contextMenus`, `tabs` (for the active-tab repo inference on first run).
- `host_permissions`: `https://api.github.com/*` only.

PAT scopes:
- `repo` — needed to see private repo PRs and to perform Approve mutations
- `public_repo` — fine if you only care about public repos

## Project layout

```
src/
  background/
    service-worker.ts    # alarms, polling, badge/icon, omnibox, commands
  components/            # all React components (panel UI)
  lib/
    github.ts            # GraphQL client, search, mutations
    storage.ts           # typed chrome.storage helpers + filter-aware cache
    relativeTime.ts      # dayjs wrapper for "12m ago" formatting
    theme.ts             # accent color CSS-var applier
    types.ts             # PullRequest, Filters, Scope, Sort, etc.
  options/
    Options.tsx          # PAT entry, density toggle, accent picker
  sidepanel/             # mounts the panel React tree
  styles/
    tokens.css           # design tokens (colors, fonts, shadows)
    components.css       # shared component classes
    global.css           # resets + animation keyframes (imports components)
public/icons/            # toolbar icons (regular + red CI-fail variant)
manifest.config.ts       # crxjs typed MV3 manifest
biome.json               # formatter + linter config
```

## Data flow

```
PAT (chrome.storage.local)
  └─→ POST https://api.github.com/graphql
      Authorization: Bearer <pat>
      query { search(query: "is:pr is:open repo:foo/bar ...") { ... } }
  └─→ JSON
  └─→ mapPr() → PullRequest[]
  └─→ rendered in the side panel
```

The panel debounces 200ms before refetching whenever filters / sort / search
text changes; that's enough to coalesce keystrokes and still feel immediate
on filter/sort clicks. The service worker polls (review + authored, open) on
a 5-minute alarm, gates that polling on `chrome.idle` state, and updates the
toolbar badge + icon based on the result.

## License

Private project.
