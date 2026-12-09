// Visual editor of the card options (Lovelace "edit card" dialog): a ha-form driven by a schema of HA selectors.
// The plan, the terrain and everything drawn in the view are edited in the card itself (✎ and ⚙), not here.
import { LitElement, html, nothing } from 'lit';

import { makeT } from './i18n.js';
import { cleanConfig, editorSchema, formData } from './card-options.js';
import { browserId, overridesFor, setBrowserId } from './browser-profile.js';

/** The form elements of Home Assistant are loaded on demand by the frontend: get them through a built-in editor. */
export async function loadHaForm() {
  if (customElements.get('ha-form') && customElements.get('ha-entity-picker')) return;
  try {
    const helpers = await window.loadCardHelpers();
    for (const type of ['entities', 'button']) {
      const card = await helpers.createCardElement({ type, entities: [], entity: 'sun.sun' });
      if (card && card.constructor.getConfigElement) await card.constructor.getConfigElement();
    }
  } catch (e) {
    // outside of Home Assistant (test page): the form is simply not shown
  }
}

export class HouseViewCardEditor extends LitElement {
  static properties = {
    hass: { attribute: false },
    _config: { state: true },
  };

  setConfig(config) {
    this._config = config;
  }

  get _t() {
    const lang = this.hass && this.hass.language;
    if (this._lang !== lang || !this._tr) {
      this._lang = lang;
      this._tr = makeT(lang);
      this._schema = editorSchema(this._tr, this._homes || []); // kept: a new one at every render folds the sections
    }
    return this._tr;
  }

  /** The homes of the integration, read once: the form offers them when there are several. */
  async _loadHomes() {
    if (this._homesAsked || !this.hass || !this.hass.fetchWithAuth) return;
    this._homesAsked = true;
    try {
      const res = await this.hass.fetchWithAuth('/api/house_view/homes');
      this._homes = res.ok ? await res.json() : [];
    } catch (e) {
      this._homes = [];
    }
    if (this._homes.length > 1) {
      this._schema = editorSchema(this._t, this._homes);
      this.requestUpdate();
    }
  }

  _text(key) {
    const v = this._t(key);
    return v === key ? undefined : v;
  }

  _changed(ev) {
    ev.stopPropagation();
    const config = cleanConfig({ ...this._config, ...ev.detail.value });
    this._config = config;
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config }, bubbles: true, composed: true }));
  }

  /** Name this browser: the overrides of `browsers` are looked up again, the preview of the card follows. */
  _rename(ev) {
    const typed = ev.target.value;
    const id = setBrowserId(typed);
    ev.target.value = browserId();
    if (typed.trim() && !id) ev.target.setCustomValidity(this._t('ed_browser_invalid'));
    else ev.target.setCustomValidity('');
    ev.target.reportValidity();
    this.requestUpdate();
    const config = { ...this._config };
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config }, bubbles: true, composed: true }));
  }

  /** This browser: its id (to name it), the entries of `browsers` that apply to it. */
  _renderBrowser() {
    const t = this._t;
    const id = browserId();
    const { keys } = overridesFor(this._config.browsers, id);
    return html`<div style="margin-top: 16px; padding: 12px; border: 1px solid var(--divider-color, #ccc); border-radius: 8px">
      <div style="font-weight: 500; margin-bottom: 6px">${t('ed_browser_title')}</div>
      <label style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap">
        <span>${t('ed_browser_id')}</span>
        <input style="flex: 1; min-width: 160px; padding: 6px; font: inherit" .value=${id} maxlength="64" @change=${this._rename} />
      </label>
      <p style="margin: 8px 0 0; font-size: 13px">
        ${keys.length ? `${t('ed_browser_applied')} ${keys.join(', ')}` : t('ed_browser_none')}
      </p>
      <p style="opacity: 0.7; font-size: 12px; margin: 8px 0 0; white-space: pre-line">${t('ed_browser_help')}</p>
    </div>`;
  }

  render() {
    if (!this.hass || !this._config) return nothing;
    this._loadHomes();
    const t = this._t;
    return html`<ha-form
        .hass=${this.hass}
        .data=${formData(this._config)}
        .schema=${this._schema}
        .computeLabel=${(s) => this._text(`ed_${s.name}`) || s.title || s.name}
        .computeHelper=${(s) => this._text(`ed_${s.name}_help`)}
        @value-changed=${this._changed}
      ></ha-form>
      ${this._renderBrowser()}
      <p style="opacity: 0.7; font-size: 12px; margin: 12px 0 0">${t('ed_where')}</p>`;
  }
}

if (!customElements.get('house-view-card-editor')) customElements.define('house-view-card-editor', HouseViewCardEditor);
