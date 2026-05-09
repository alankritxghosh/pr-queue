import { defineManifest } from '@crxjs/vite-plugin';
import pkg from './package.json';

export default defineManifest({
  manifest_version: 3,
  name: 'PR Queue',
  description: 'Your GitHub pull requests, in a side panel.',
  version: pkg.version,
  action: {
    default_title: 'PR Queue',
  },
  side_panel: {
    default_path: 'src/sidepanel/index.html',
  },
  options_page: 'src/options/index.html',
  background: {
    service_worker: 'src/background/service-worker.ts',
    type: 'module',
  },
  permissions: ['storage', 'alarms', 'sidePanel', 'idle', 'contextMenus', 'tabs'],
  host_permissions: ['https://api.github.com/*'],
  omnibox: {
    keyword: 'pr',
  },
  commands: {
    'open-panel': {
      suggested_key: {
        default: 'Ctrl+Shift+G',
        mac: 'Command+Shift+G',
      },
      description: 'Open PR Queue panel',
    },
  },
  icons: {
    16: 'icons/icon-16.png',
    32: 'icons/icon-32.png',
    48: 'icons/icon-48.png',
    128: 'icons/icon-128.png',
  },
});
