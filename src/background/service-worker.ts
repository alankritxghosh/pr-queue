import { omniboxSearch, searchPrs } from '../lib/github';
import { getFilters, getToken } from '../lib/storage';
import type { PullRequest } from '../lib/types';

const ALARM = 'pr-queue-poll';
const PERIOD_MIN = 5;
const IDLE_PAUSE_AFTER_SEC = 5 * 60;

const NORMAL_ICONS = {
  16: 'icons/icon-16.png',
  32: 'icons/icon-32.png',
  48: 'icons/icon-48.png',
  128: 'icons/icon-128.png',
};
const ALERT_ICONS = {
  16: 'icons/icon-16-alert.png',
  32: 'icons/icon-32-alert.png',
  48: 'icons/icon-48-alert.png',
  128: 'icons/icon-128-alert.png',
};

let isIdle = false;

async function setBadge(count: number): Promise<void> {
  await chrome.action.setBadgeText({ text: count > 0 ? String(count) : '' });
  await chrome.action.setBadgeBackgroundColor({ color: '#D4F26A' });
  if (chrome.action.setBadgeTextColor) {
    await chrome.action.setBadgeTextColor({ color: '#0E0E0C' });
  }
}

async function setIcon(failing: boolean): Promise<void> {
  await chrome.action.setIcon({ path: failing ? ALERT_ICONS : NORMAL_ICONS });
}

async function poll(): Promise<void> {
  if (isIdle) return;

  const token = await getToken();
  if (!token) {
    await setBadge(0);
    await setIcon(false);
    return;
  }

  let reviewPrs: PullRequest[] = [];
  let authoredPrs: PullRequest[] = [];
  try {
    const [reviewRes, authoredRes] = await Promise.all([
      searchPrs(token, { scope: 'review', state: 'open', repo: '' }),
      searchPrs(token, { scope: 'authored', state: 'open', repo: '' }),
    ]);
    reviewPrs = reviewRes.items;
    authoredPrs = authoredRes.items;
  } catch (err) {
    console.error('[pr-queue] poll failed', err);
    return;
  }

  // Badge from review queue
  await setBadge(reviewPrs.length);

  // Icon flip if any of MY PRs has CI failing
  const anyFailing = authoredPrs.some((p) => p.checks === 'fail');
  await setIcon(anyFailing);
}

async function configurePanel(): Promise<void> {
  try {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  } catch {
    // older Chrome — fall back to manual open
  }
}

async function ensureContextMenus(): Promise<void> {
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({
    id: 'pr-queue-refresh',
    title: 'Refresh now',
    contexts: ['action'],
  });
  chrome.contextMenus.create({
    id: 'pr-queue-options',
    title: 'Settings…',
    contexts: ['action'],
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  await configurePanel();
  await ensureContextMenus();
  await chrome.alarms.create(ALARM, { periodInMinutes: PERIOD_MIN });
  void poll();
});

chrome.runtime.onStartup.addListener(() => {
  void configurePanel();
  void ensureContextMenus();
  void chrome.alarms.create(ALARM, { periodInMinutes: PERIOD_MIN });
  void poll();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) void poll();
});

// ---- Idle handling ----
chrome.idle.setDetectionInterval(IDLE_PAUSE_AFTER_SEC);
chrome.idle.onStateChanged.addListener((state) => {
  isIdle = state !== 'active';
  if (!isIdle) void poll(); // back to active → catch up
});

// ---- Action click + global command ----
chrome.action.onClicked.addListener(async (tab) => {
  if (tab.windowId !== undefined) {
    try {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    } catch {
      // ignore
    }
  }
});

chrome.commands.onCommand.addListener(async (cmd) => {
  if (cmd !== 'open-panel') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.windowId !== undefined) {
    try {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    } catch {
      // ignore
    }
  }
});

// ---- Context menus ----
chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId === 'pr-queue-refresh') {
    void poll();
  } else if (info.menuItemId === 'pr-queue-options') {
    void chrome.runtime.openOptionsPage();
  }
});

// ---- Omnibox: type "pr <query>" in the URL bar ----
// Live GraphQL search per keystroke, debounced and abortable so we don't
// hammer GitHub while the user is typing.

let omniboxAbort: AbortController | null = null;
let omniboxTimer: ReturnType<typeof setTimeout> | null = null;

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function refreshOmniboxHint(): Promise<void> {
  const filters = await getFilters().catch(() => null);
  const repo = filters?.repo?.trim();
  chrome.omnibox.setDefaultSuggestion({
    description: repo
      ? `Search pull requests in ${escapeXml(repo)}`
      : 'Search GitHub pull requests live',
  });
}
void refreshOmniboxHint();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.filters) void refreshOmniboxHint();
});

chrome.omnibox.onInputChanged.addListener((text, suggest) => {
  if (omniboxTimer) clearTimeout(omniboxTimer);
  omniboxAbort?.abort();
  const trimmed = text.trim();
  if (!trimmed) {
    suggest([]);
    return;
  }

  omniboxTimer = setTimeout(async () => {
    const token = await getToken();
    if (!token) {
      suggest([
        {
          content: 'no-token',
          description: 'Set a GitHub token in the extension settings',
        },
      ]);
      return;
    }
    const filters = await getFilters().catch(() => null);
    const repo = filters?.repo?.trim();
    // Live server search — text goes straight to GitHub. If the user already
    // typed their own `repo:` qualifier, don't double-scope.
    const hasUserRepo = /\brepo:[^\s]+/i.test(trimmed);
    const repoQualifier = hasUserRepo || !repo ? '' : `repo:${repo}`;
    const finalQuery = [trimmed, 'is:pr', repoQualifier, 'sort:updated-desc']
      .filter(Boolean)
      .join(' ');

    const ac = new AbortController();
    omniboxAbort = ac;
    try {
      const hits = await omniboxSearch(token, finalQuery, ac.signal);
      if (ac.signal.aborted) return;
      if (hits.length === 0) {
        const where = repo ? ` in ${escapeXml(repo)}` : '';
        suggest([
          {
            content: 'no-match',
            description: `No matches for ${escapeXml(trimmed)}${where}`,
          },
        ]);
        return;
      }
      suggest(
        hits.map((h) => ({
          content: h.htmlUrl,
          description: `<match>${escapeXml(h.title)}</match> <dim>${escapeXml(h.repo)}#${h.number} · ${escapeXml(h.author)}</dim>`,
        })),
      );
    } catch {
      // ignore — user kept typing or the request failed
    }
  }, 220);
});

chrome.omnibox.onInputEntered.addListener((url) => {
  if (url.startsWith('http')) void chrome.tabs.create({ url });
});

chrome.omnibox.onInputCancelled.addListener(() => {
  if (omniboxTimer) clearTimeout(omniboxTimer);
  omniboxAbort?.abort();
});

// ---- Storage messages from the panel ----
chrome.runtime.onMessage.addListener((msg, _sender, send) => {
  if (msg?.type === 'poll-now') {
    void poll().then(() => send({ ok: true }));
    return true;
  }
  return undefined;
});
