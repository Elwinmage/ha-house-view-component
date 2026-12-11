/** The editor section of the presence simulation: what is played again, from when, and its switch. */
import { html, nothing } from 'lit';
import {
  SIM_DAYS,
  SIM_DOMAINS,
  SIM_JITTER_MAX,
  SIM_WHEN,
  normalizeSimulation,
  simulationCandidates,
  simulationSwitch,
} from './simulation.js';
import { loadReplay } from './ui-replay.js';

export function renderSimulationEditor(card) {
  const t = card._t;
  const hass = card._realHass || card._hass;
  const ed = card._data.edits;
  const sim = normalizeSimulation(ed.simulation);
  const set = (patch) => {
    ed.simulation = normalizeSimulation({ ...sim, ...patch });
    card._edited(true);
    card.requestUpdate();
  };
  const sw = hass ? simulationSwitch(hass.states) : null;
  const name = (id) => (hass && hass.states[id] && hass.states[id].attributes.friendly_name) || id;
  const placed = (ed.entities || []).map((x) => x.entity);
  const more = simulationCandidates(placed, sim.entities);
  return html`<div class="hint">${t('sim_hint')}</div>
    ${
      sw
        ? html`<div class="row">
            <button
              class=${sw.state === 'on' ? 'on' : ''}
              @click=${() => hass.callService('switch', sw.state === 'on' ? 'turn_off' : 'turn_on', { entity_id: sw.entity_id })}
            >
              <ha-icon icon="mdi:home-switch-outline"></ha-icon> ${t(sw.state === 'on' ? 'sim_running' : 'sim_stopped')}
            </button>
          </div>`
        : html`<div class="hint">${t('sim_no_switch')}</div>`
    }
    <div class="grid">
      <span>${t('sim_days')}</span
      ><input
        type="number"
        min=${SIM_DAYS[0]}
        max=${SIM_DAYS[1]}
        .value=${String(sim.days)}
        @change=${(e) => set({ days: e.target.value })}
      />
      <span>${t('sim_jitter')}</span
      ><input type="number" min="0" max=${SIM_JITTER_MAX} .value=${String(sim.jitter)} @change=${(e) => set({ jitter: e.target.value })} />
      <span>${t('sim_when')}</span
      ><select @change=${(e) => set({ when: e.target.value })}>
        ${SIM_WHEN.map((w) => html`<option value=${w} ?selected=${sim.when === w}>${t(`sim_when_${w}`)}</option>`)}
      </select>
    </div>
    <b>${t('sim_entities')} (${sim.entities.length})</b>
    ${sim.entities.map(
      (id) =>
        html`<div class="row">
          <span class="grow">${name(id)}</span>
          <button title=${t('delete')} @click=${() => set({ entities: sim.entities.filter((x) => x !== id) })}>✕</button>
        </div>`,
    )}
    ${card._entityInput('', (id) => id && set({ entities: [...sim.entities, id] }), SIM_DOMAINS, '')}
    <div class="row">
      ${more.length ? html`<button @click=${() => set({ entities: [...sim.entities, ...more] })}>＋ ${t('sim_add_plan')} (${more.length})</button>` : nothing}
      <button
        @click=${() => {
          card._togglePanel('edit'); // the editor closes: the replay of that day plays on the plan
          loadReplay(card, 'day', sim.days);
        }}
      >
        <ha-icon icon="mdi:history"></ha-icon> ${t('sim_preview')}
      </button>
    </div>
    <div class="hint">${t('sim_note')}</div>`;
}
