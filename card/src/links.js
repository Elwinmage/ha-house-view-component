// Links opened by a zone of the plan or by a pastille: any Lovelace card in a dialog, a dashboard of this Home
// Assistant shown full screen (its view, without the menu of Home Assistant), or an address shown full screen.
// Pure logic (no lit, no DOM): what a stored link opens, the dashboards and the views to choose from.
//
// Stored on a zone or on a placed entity:
//   { link: 'card', card }                       a Lovelace card (its configuration, JSON)
//   { link: 'dashboard', dashboard, view }       a view of a dashboard (`dashboard`: the path of its panel)
//   { link: 'dashboard', dashboard: '', path }   any other page of Home Assistant ('/config/devices')
//   { link: 'url', url }                         an address (http://, https://, or a path of this server)
// Before these kinds existed: { link: 'dashboard' | 'navigate' | nothing, path }, a path of Home Assistant or a
// full address typed by hand. linkOf reads both, so that the links already set keep working as they are.

/** Component of the panels that are dashboards. */
export const LOVELACE = 'lovelace';
/** Width under which Home Assistant lays its views out for a narrow screen. */
export const NARROW_WIDTH = 870;

const isHttp = (s) => /^https?:\/\//i.test(s);

/** An address a link may open: http(s), or a path of this server. '' for anything else (javascript:, data:...). */
export function cleanUrl(url) {
  const u = String(url || '').trim();
  if (isHttp(u)) return u;
  return u.startsWith('/') && !u.startsWith('//') ? u : '';
}

/** Parts of a path of Home Assistant: '/dash/view?x=1' gives ['dash', 'view']. */
export function pathParts(path) {
  return String(path || '')
    .trim()
    .split(/[?#]/)[0]
    .split('/')
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch (err) {
        return part;
      }
    });
}

/** Is this panel a dashboard with a configuration of its own (the views the card can draw)? */
export const isDashboard = (panel) => !!panel && panel.component_name === LOVELACE && !!panel.config;

/**
 * What a link opens, whichever way it was stored:
 *   { kind: 'card', card }                the configuration of a card
 *   { kind: 'url', url }                  an address ('' when it is not one)
 *   { kind: 'dashboard', dashboard, view } a panel of Home Assistant by its path ('' when none is chosen), and the
 *                                         view of it (its path or its number, '' for the first one)
 *   { kind: 'page', path }                another page of Home Assistant
 * `panels` (hass.panels) tells whether the path of an old link names a dashboard.
 */
export function linkOf(obj, panels) {
  const o = obj || {};
  if (o.link === 'card') return { kind: 'card', card: o.card };
  if (o.link === 'url') return { kind: 'url', url: cleanUrl(o.url) };
  if (o.dashboard) return { kind: 'dashboard', dashboard: String(o.dashboard), view: String(o.view ?? '').trim() };
  const path = String(o.path || '').trim();
  if (isHttp(path)) return { kind: 'url', url: path };
  const parts = pathParts(path);
  if (!parts.length) return { kind: 'dashboard', dashboard: '', view: '' };
  if (panels && isDashboard(panels[parts[0]])) return { kind: 'dashboard', dashboard: parts[0], view: parts[1] || '' };
  return { kind: 'page', path: `/${path.replace(/^\/+/, '')}` };
}

/** Kind of a link as its editor shows it: 'card', 'url' or 'dashboard' (a dashboard or another page). */
export function linkKind(obj, panels) {
  const kind = linkOf(obj, panels).kind;
  return kind === 'page' ? 'dashboard' : kind;
}

/** Path of Home Assistant of a dashboard link or of a page ('' when the link names none). */
export function pagePath(target) {
  if (!target) return '';
  if (target.kind === 'page') return target.path;
  if (target.kind !== 'dashboard' || !target.dashboard) return '';
  return `/${target.dashboard}${target.view ? `/${encodeURIComponent(target.view)}` : ''}`;
}

/** The view of a dashboard a path of Home Assistant names: { dashboard, view }, or null when it is no dashboard. */
export function dashboardAt(path, panels) {
  const parts = pathParts(path);
  return parts.length && panels && isDashboard(panels[parts[0]]) ? { dashboard: parts[0], view: parts[1] || '' } : null;
}

/**
 * Panels a link can open, for its picker: the dashboards (the card shows their views itself), then the other pages
 * of Home Assistant that have a title (it opens them itself, with its menu). `name` gives the title of a panel.
 */
export function panelChoices(panels, name = (p) => p.title) {
  const item = (p) => ({ path: p.url_path, title: name(p) || p.title || p.url_path, icon: p.icon || '' });
  const byTitle = (a, b) => a.title.localeCompare(b.title);
  const all = Object.values(panels || {}).filter((p) => p && p.url_path);
  return {
    dashboards: all.filter(isDashboard).map(item).sort(byTitle),
    pages: all
      .filter((p) => p.component_name !== LOVELACE && p.title)
      .map(item)
      .sort(byTitle),
  };
}

/** Can the card draw this configuration: a list of views (a strategy generates them inside Home Assistant)? */
export const drawable = (config) => !!config && !config.strategy && Array.isArray(config.views) && config.views.length > 0;

/**
 * Element that generates the dashboard of a custom strategy ('custom:x' is made by 'll-strategy-dashboard-x'),
 * '' for a strategy of Home Assistant itself (out of reach) or a configuration without one.
 */
export function strategyTag(config) {
  const type = config && config.strategy && config.strategy.type;
  return typeof type === 'string' && type.startsWith('custom:') && type.length > 7 ? `ll-strategy-dashboard-${type.slice(7)}` : '';
}

/** Does this user see the tab of the view (as Home Assistant decides it)? */
export function viewShown(view, userId) {
  const v = view ? view.visible : undefined;
  return v === undefined || v === true || (Array.isArray(v) && v.some((e) => e && e.user === userId));
}

/** Views of a dashboard, for the picker and the tabs: [{ index, path, title, icon, subview, shown }]. */
export function viewsOf(config, userId) {
  if (!drawable(config)) return [];
  return config.views.map((v, index) => ({
    index,
    path: v && v.path !== undefined && v.path !== null && v.path !== '' ? String(v.path) : String(index),
    title: (v && v.title) || '',
    icon: (v && v.icon) || '',
    subview: !!(v && v.subview),
    shown: viewShown(v, userId),
  }));
}

/**
 * Number of the view a link names, as Home Assistant reads the end of an address: its path, else its number, else
 * the first view; nothing named gives the first view this user sees. -1 for a configuration without views.
 */
export function viewIndex(config, view, userId) {
  const views = viewsOf(config, userId);
  if (!views.length) return -1;
  const name = String(view ?? '').trim();
  if (!name) {
    const first = views.find((v) => v.shown);
    return first ? first.index : 0;
  }
  const n = Number(name);
  const found = views.find((v) => v.path === name || v.index === n);
  return found ? found.index : 0;
}

/** Views that have a tab: seen by this user and not a subview. */
export const tabsOf = (config, userId) => viewsOf(config, userId).filter((v) => v.shown && !v.subview);

/** Name of a view where one is written: its title, else its path. */
export const viewLabel = (v) => v.title || v.path;

const tidySection = (section) => {
  if (!section || !section.title) return section;
  const { title, ...rest } = section;
  // the title of a section became a heading card (a section made by a strategy writes its own)
  return rest.strategy ? rest : { ...rest, cards: [{ type: 'heading', heading: title }, ...(rest.cards || [])] };
};

const tidyView = (view) => {
  if (!view || view.strategy) return view;
  const out = { ...view };
  if (Array.isArray(out.badges) && !out.badges.every(Boolean)) out.badges = out.badges.filter(Boolean);
  if (Array.isArray(out.sections)) out.sections = out.sections.map(tidySection);
  return out;
};

/** The configuration as Home Assistant cleans it before drawing it: no empty badge, section titles as headings. */
export function tidyConfig(config) {
  return drawable(config) ? { ...config, views: config.views.map(tidyView) } : config;
}

/**
 * Would the browser refuse to show this address inside the page? An http address in a page served over https is
 * blocked (mixed content), except for this very machine.
 */
export function blockedInPage(url, pageProtocol) {
  if (pageProtocol !== 'https:' || !/^http:\/\//i.test(String(url || ''))) return false;
  try {
    const host = new URL(url).hostname;
    return !(host === 'localhost' || host === '[::1]' || /^127\./.test(host));
  } catch (err) {
    return true;
  }
}

/** Title shown over an address: the name given to the link, else the host of the address. */
export function urlTitle(url, name) {
  if (name) return name;
  try {
    return new URL(url, 'http://x').host.replace(/^x$/, '') || url;
  } catch (err) {
    return url;
  }
}
