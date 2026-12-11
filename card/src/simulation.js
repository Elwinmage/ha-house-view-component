/**
 * Presence simulation: the settings the integration reads (presence_sim.py), and what the card shows of it.
 * Kept in the edits of the home: `simulation: { entities, days, jitter, when }`.
 */

export const SIM_DOMAINS = ['light', 'switch', 'fan', 'input_boolean', 'cover'];
export const SIM_DAYS = [1, 28];
export const SIM_DAYS_DEFAULT = 7;
export const SIM_JITTER_MAX = 60;
export const SIM_JITTER_DEFAULT = 10;
export const SIM_WHEN = ['away', 'always'];

const domainOf = (id) => String(id).split('.')[0];
export const simulable = (id) => typeof id === 'string' && SIM_DOMAINS.includes(domainOf(id));

const clamp = (v, lo, hi, dflt) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};

/** The settings whatever was saved (the same rules as the integration). */
export function normalizeSimulation(raw) {
  const s = raw || {};
  return {
    entities: [...new Set((s.entities || []).filter(simulable))],
    days: clamp(s.days ?? SIM_DAYS_DEFAULT, SIM_DAYS[0], SIM_DAYS[1], SIM_DAYS_DEFAULT),
    jitter: clamp(s.jitter ?? SIM_JITTER_DEFAULT, 0, SIM_JITTER_MAX, SIM_JITTER_DEFAULT),
    when: SIM_WHEN.includes(s.when) ? s.when : 'away',
  };
}

/** The switch of the simulation of this home (the one of its entry when known, else the first one). */
export function simulationSwitch(states, entryId) {
  const all = Object.values(states || {}).filter(
    (st) => st.entity_id.startsWith('switch.') && st.attributes && st.attributes.house_view === 'presence_simulation',
  );
  return all.find((st) => entryId && st.attributes.entry_id === entryId) || all[0] || null;
}

/** The entities of the plan worth playing again: its lights and shutters (and switches), not yet in the list. */
export function simulationCandidates(ids, chosen) {
  const have = new Set(chosen || []);
  return [...new Set(ids || [])].filter((id) => simulable(id) && !have.has(id) && ['light', 'cover'].includes(domainOf(id)));
}
