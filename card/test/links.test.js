import { describe, it, expect } from 'vitest';
import {
  blockedInPage,
  cleanUrl,
  dashboardAt,
  drawable,
  isDashboard,
  linkKind,
  linkOf,
  pagePath,
  panelChoices,
  pathParts,
  strategyTag,
  tabsOf,
  tidyConfig,
  urlTitle,
  viewIndex,
  viewLabel,
  viewShown,
  viewsOf,
} from '../src/links.js';

// the panels of a Home Assistant: two dashboards, the default one that has no configuration, and other pages
const PANELS = {
  lovelace: { url_path: 'lovelace', component_name: 'lovelace', title: null, config: null },
  cameras: { url_path: 'cameras', component_name: 'lovelace', title: 'Caméras', icon: 'mdi:cctv', config: { mode: 'storage' } },
  'dash-yaml': { url_path: 'dash-yaml', component_name: 'lovelace', title: 'Atelier', config: { mode: 'yaml' } },
  home: { url_path: 'home', component_name: 'home', title: 'home', icon: 'mdi:home' },
  config: { url_path: 'config', component_name: 'config', title: 'config' },
  todo: { url_path: 'todo', component_name: 'todo', title: 'todo' },
  profile: { url_path: 'profile', component_name: 'profile', title: null },
};

describe('addresses', () => {
  it('keep http, https and the paths of this server', () => {
    expect(cleanUrl(' https://example.org/x?y=1 ')).toBe('https://example.org/x?y=1');
    expect(cleanUrl('HTTP://192.168.0.5:3001')).toBe('HTTP://192.168.0.5:3001');
    expect(cleanUrl('/local/plan.html')).toBe('/local/plan.html');
  });

  it('refuse anything else', () => {
    for (const bad of ['', null, undefined, 'example.org', 'javascript:alert(1)', 'data:text/html,x', '//example.org/x', 'ftp://x']) {
      expect(cleanUrl(bad)).toBe('');
    }
  });

  it('are split into the parts of a path of Home Assistant', () => {
    expect(pathParts('/cameras/jardin?edit=1#x')).toEqual(['cameras', 'jardin']);
    expect(pathParts(' cameras ')).toEqual(['cameras']);
    expect(pathParts('/cameras/vue%20nord')).toEqual(['cameras', 'vue nord']);
    expect(pathParts('/a/%E0%A4%A')).toEqual(['a', '%E0%A4%A']); // a badly encoded part is kept as it is
    expect(pathParts('')).toEqual([]);
    expect(pathParts(undefined)).toEqual([]);
  });

  it('are not shown in an https page when they are plain http', () => {
    expect(blockedInPage('http://192.168.0.5:3001/', 'https:')).toBe(true);
    expect(blockedInPage('http://192.168.0.5:3001/', 'http:')).toBe(false);
    expect(blockedInPage('https://example.org/', 'https:')).toBe(false);
    expect(blockedInPage('/local/plan.html', 'https:')).toBe(false);
    // this very machine is trusted by the browsers
    expect(blockedInPage('http://localhost:8080/', 'https:')).toBe(false);
    expect(blockedInPage('http://127.0.0.1:8080/', 'https:')).toBe(false);
    expect(blockedInPage('http://[::1]:8080/', 'https:')).toBe(false);
    expect(blockedInPage('http://', 'https:')).toBe(true);
    expect(blockedInPage(undefined, 'https:')).toBe(false);
  });

  it('give a title: the name of the link, else the host', () => {
    expect(urlTitle('https://kuma.example.org/status', 'Supervision')).toBe('Supervision');
    expect(urlTitle('https://kuma.example.org:3001/status', '')).toBe('kuma.example.org:3001');
    expect(urlTitle('/local/plan.html', '')).toBe('/local/plan.html');
  });
});

describe('what a link opens', () => {
  it('a card', () => {
    expect(linkOf({ link: 'card', card: '{"type":"x"}', path: '/cameras' }, PANELS)).toEqual({ kind: 'card', card: '{"type":"x"}' });
    expect(linkKind({ link: 'card' }, PANELS)).toBe('card');
  });

  it('an address', () => {
    expect(linkOf({ link: 'url', url: ' https://example.org ' }, PANELS)).toEqual({ kind: 'url', url: 'https://example.org' });
    expect(linkOf({ link: 'url', url: 'javascript:alert(1)' }, PANELS)).toEqual({ kind: 'url', url: '' });
    expect(linkOf({ link: 'url' }, PANELS)).toEqual({ kind: 'url', url: '' });
    expect(linkKind({ link: 'url', url: 'x' }, PANELS)).toBe('url');
  });

  it('a view of a dashboard', () => {
    expect(linkOf({ link: 'dashboard', dashboard: 'cameras', view: 'jardin' }, PANELS)).toEqual({
      kind: 'dashboard',
      dashboard: 'cameras',
      view: 'jardin',
    });
    expect(linkOf({ link: 'dashboard', dashboard: 'cameras' }, PANELS)).toEqual({ kind: 'dashboard', dashboard: 'cameras', view: '' });
    // the dashboard chosen wins over a path left behind by an older version
    expect(linkOf({ link: 'dashboard', dashboard: 'cameras', view: 2, path: '/todo' }, PANELS)).toEqual({
      kind: 'dashboard',
      dashboard: 'cameras',
      view: '2',
    });
    expect(linkKind({ link: 'dashboard', dashboard: 'cameras' }, PANELS)).toBe('dashboard');
  });

  it('another page of Home Assistant, by its panel or by a path', () => {
    expect(linkOf({ link: 'dashboard', dashboard: 'todo' }, PANELS)).toEqual({ kind: 'dashboard', dashboard: 'todo', view: '' });
    expect(linkOf({ link: 'dashboard', dashboard: '', path: '/config/devices?x=1' }, PANELS)).toEqual({
      kind: 'page',
      path: '/config/devices?x=1',
    });
    expect(linkKind({ link: 'dashboard', path: '/config/devices' }, PANELS)).toBe('dashboard');
  });

  it('nothing yet', () => {
    const none = { kind: 'dashboard', dashboard: '', view: '' };
    expect(linkOf({ link: 'dashboard', dashboard: '', view: '', path: '' }, PANELS)).toEqual(none);
    expect(linkOf({}, PANELS)).toEqual(none);
    expect(linkOf(undefined, PANELS)).toEqual(none);
    expect(linkOf({ link: 'dashboard', path: ' / ' }, PANELS)).toEqual(none);
  });

  it('the links stored before these kinds existed', () => {
    // a path typed by hand, shown in the view or full screen ('navigate'), or with no kind at all
    expect(linkOf({ link: 'dashboard', path: '/cameras/jardin' }, PANELS)).toEqual({
      kind: 'dashboard',
      dashboard: 'cameras',
      view: 'jardin',
    });
    expect(linkOf({ link: 'navigate', path: 'cameras' }, PANELS)).toEqual({ kind: 'dashboard', dashboard: 'cameras', view: '' });
    expect(linkOf({ path: '/dash-yaml/0?edit=1' }, PANELS)).toEqual({ kind: 'dashboard', dashboard: 'dash-yaml', view: '0' });
    // a page that is no dashboard: Home Assistant opens it
    expect(linkOf({ link: 'navigate', path: '/todo' }, PANELS)).toEqual({ kind: 'page', path: '/todo' });
    expect(linkOf({ link: 'dashboard', path: 'config/devices' }, PANELS)).toEqual({ kind: 'page', path: '/config/devices' });
    // the default dashboard without a configuration cannot be drawn: a page as well
    expect(linkOf({ link: 'dashboard', path: '/lovelace/0' }, PANELS)).toEqual({ kind: 'page', path: '/lovelace/0' });
    // a full address was allowed in the same field
    expect(linkOf({ link: 'navigate', path: 'https://example.org/x' }, PANELS)).toEqual({ kind: 'url', url: 'https://example.org/x' });
    expect(linkKind({ link: 'dashboard', path: 'http://192.168.0.5:3001' }, PANELS)).toBe('url');
    // without the panels (Home Assistant not there yet), a path is a page
    expect(linkOf({ link: 'dashboard', path: '/cameras/jardin' }, undefined)).toEqual({ kind: 'page', path: '/cameras/jardin' });
  });

  it('the path Home Assistant opens when the card cannot show it', () => {
    expect(pagePath({ kind: 'page', path: '/config/devices' })).toBe('/config/devices');
    expect(pagePath({ kind: 'dashboard', dashboard: 'cameras', view: 'vue nord' })).toBe('/cameras/vue%20nord');
    expect(pagePath({ kind: 'dashboard', dashboard: 'todo', view: '' })).toBe('/todo');
    expect(pagePath({ kind: 'dashboard', dashboard: '', view: '' })).toBe('');
    expect(pagePath({ kind: 'url', url: 'https://example.org' })).toBe('');
    expect(pagePath({ kind: 'card' })).toBe('');
    expect(pagePath(null)).toBe('');
  });
});

describe('panels', () => {
  it('tell the dashboards the card can read', () => {
    expect(isDashboard(PANELS.cameras)).toBe(true);
    expect(isDashboard(PANELS.lovelace)).toBe(false); // no configuration: Home Assistant redirects it
    expect(isDashboard(PANELS.todo)).toBe(false);
    expect(isDashboard(undefined)).toBe(false);
  });

  it('are listed for the picker: dashboards, then the other pages with a title', () => {
    const names = { home: 'Vue d’ensemble', config: 'Paramètres', todo: 'Listes de tâches' };
    const choices = panelChoices(PANELS, (p) => names[p.title] || p.title);
    expect(choices.dashboards).toEqual([
      { path: 'dash-yaml', title: 'Atelier', icon: '' },
      { path: 'cameras', title: 'Caméras', icon: 'mdi:cctv' },
    ]);
    expect(choices.pages.map((p) => p.title)).toEqual(['Listes de tâches', 'Paramètres', 'Vue d’ensemble']);
    expect(choices.pages.map((p) => p.path)).toEqual(['todo', 'config', 'home']);
    expect(panelChoices(PANELS).pages.map((p) => p.title)).toEqual(['config', 'home', 'todo']);
    expect(panelChoices(undefined)).toEqual({ dashboards: [], pages: [] });
    expect(panelChoices({ x: null, y: {} })).toEqual({ dashboards: [], pages: [] });
  });

  it('name the view of a dashboard in a path Home Assistant is asked to open', () => {
    expect(dashboardAt('/cameras/jardin', PANELS)).toEqual({ dashboard: 'cameras', view: 'jardin' });
    expect(dashboardAt('/cameras', PANELS)).toEqual({ dashboard: 'cameras', view: '' });
    expect(dashboardAt('/config/info', PANELS)).toBeNull();
    expect(dashboardAt('/lovelace/0', PANELS)).toBeNull();
    expect(dashboardAt('/', PANELS)).toBeNull();
    expect(dashboardAt('/cameras', undefined)).toBeNull();
  });
});

describe('views of a dashboard', () => {
  const CONFIG = {
    title: 'Maison',
    views: [
      { title: 'Salon', path: 'salon', icon: 'mdi:sofa' },
      { title: 'Jardin' },
      { title: 'Détail', path: 'detail', subview: true },
      { title: 'Privé', path: 'prive', visible: [{ user: 'u1' }] },
      { title: 'Cachée', path: 'cachee', visible: false },
    ],
  };

  it('can be drawn when they are listed', () => {
    expect(drawable(CONFIG)).toBe(true);
    expect(drawable({ strategy: { type: 'original-states' } })).toBe(false);
    expect(drawable({ strategy: { type: 'custom:x' }, views: [{}] })).toBe(false);
    expect(drawable({ views: [] })).toBe(false);
    expect(drawable({})).toBe(false);
    expect(drawable(null)).toBe(false);
  });

  it('name the element of a custom strategy', () => {
    expect(strategyTag({ strategy: { type: 'custom:mushroom-strategy' } })).toBe('ll-strategy-dashboard-mushroom-strategy');
    expect(strategyTag({ strategy: { type: 'original-states' } })).toBe('');
    expect(strategyTag({ strategy: { type: 'custom:' } })).toBe('');
    expect(strategyTag({ strategy: {} })).toBe('');
    expect(strategyTag({ views: [] })).toBe('');
    expect(strategyTag(null)).toBe('');
  });

  it('are listed with their path, their number when they have none', () => {
    expect(viewsOf(CONFIG, 'u1')).toEqual([
      { index: 0, path: 'salon', title: 'Salon', icon: 'mdi:sofa', subview: false, shown: true },
      { index: 1, path: '1', title: 'Jardin', icon: '', subview: false, shown: true },
      { index: 2, path: 'detail', title: 'Détail', icon: '', subview: true, shown: true },
      { index: 3, path: 'prive', title: 'Privé', icon: '', subview: false, shown: true },
      { index: 4, path: 'cachee', title: 'Cachée', icon: '', subview: false, shown: false },
    ]);
    expect(viewsOf({ strategy: {} }, 'u1')).toEqual([]);
    expect(viewsOf({ views: [null, { path: 0 }] }, 'u1').map((v) => v.path)).toEqual(['0', '0']);
    expect(viewLabel({ title: 'Salon', path: 'salon' })).toBe('Salon');
    expect(viewLabel({ title: '', path: '3' })).toBe('3');
  });

  it('are shown to the users Home Assistant shows them to', () => {
    expect(viewShown({}, 'u1')).toBe(true);
    expect(viewShown({ visible: true }, 'u1')).toBe(true);
    expect(viewShown({ visible: false }, 'u1')).toBe(false);
    expect(viewShown({ visible: [{ user: 'u1' }] }, 'u1')).toBe(true);
    expect(viewShown({ visible: [{ user: 'u1' }, null] }, 'u2')).toBe(false);
    expect(viewShown(undefined, 'u1')).toBe(true);
  });

  it('have a tab unless they are a subview or hidden from the user', () => {
    expect(tabsOf(CONFIG, 'u1').map((v) => v.path)).toEqual(['salon', '1', 'prive']);
    expect(tabsOf(CONFIG, 'u2').map((v) => v.path)).toEqual(['salon', '1']);
  });

  it('are found as Home Assistant reads the end of an address', () => {
    expect(viewIndex(CONFIG, 'detail', 'u1')).toBe(2);
    expect(viewIndex(CONFIG, '1', 'u1')).toBe(1); // by its number
    expect(viewIndex(CONFIG, 3, 'u1')).toBe(3);
    expect(viewIndex(CONFIG, 'cachee', 'u1')).toBe(4); // a hidden view is reached by its address
    expect(viewIndex(CONFIG, 'inconnue', 'u1')).toBe(0); // an unknown one gives the first view
    expect(viewIndex(CONFIG, '', 'u1')).toBe(0);
    expect(viewIndex(CONFIG, undefined, 'u1')).toBe(0);
    // nothing named: the first view this user sees
    expect(viewIndex({ views: [{ visible: false }, { visible: [{ user: 'u2' }] }, {}] }, '', 'u1')).toBe(2);
    expect(viewIndex({ views: [{ visible: false }] }, '', 'u1')).toBe(0);
    expect(viewIndex({ strategy: {} }, 'x', 'u1')).toBe(-1);
    expect(viewIndex({ views: [] }, '', 'u1')).toBe(-1);
  });

  it('are cleaned as Home Assistant cleans them before drawing', () => {
    const raw = {
      title: 'T',
      views: [
        {
          title: 'A',
          badges: [{ entity: 'a.b' }, null, undefined],
          sections: [
            { title: 'Lumières', cards: [{ type: 'tile' }] },
            { title: 'Vide' },
            { title: 'Générée', strategy: { type: 'x' } },
            { cards: [{ type: 'tile' }] },
            null,
          ],
        },
        { strategy: { type: 'y' }, badges: [null] },
        { title: 'B', badges: [{ entity: 'a.b' }] },
        null,
      ],
    };
    const tidy = tidyConfig(raw);
    expect(tidy.views[0].badges).toEqual([{ entity: 'a.b' }]);
    expect(tidy.views[0].sections).toEqual([
      { cards: [{ type: 'heading', heading: 'Lumières' }, { type: 'tile' }] },
      { cards: [{ type: 'heading', heading: 'Vide' }] },
      { strategy: { type: 'x' } },
      { cards: [{ type: 'tile' }] },
      null,
    ]);
    expect(tidy.views[1]).toBe(raw.views[1]); // a view made by a strategy is left alone
    expect(tidy.views[2].badges).toBe(raw.views[2].badges);
    expect(tidy.views[3]).toBeNull();
    // what was read is not changed
    expect(raw.views[0].badges).toHaveLength(3);
    expect(raw.views[0].sections[0].title).toBe('Lumières');
    const generated = { strategy: { type: 'original-states' } };
    expect(tidyConfig(generated)).toBe(generated);
  });
});
