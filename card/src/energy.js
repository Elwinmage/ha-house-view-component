// The flow of energy of the home drawn over the view: what the sun gives, what the grid brings or takes, what the
// battery stores or gives back, and what the house uses — the power sensors of the energy dashboard of Home
// Assistant, or those chosen by hand. Pure: no lit, no DOM, unit-tested.
//
// Kept in the edits: energy: { show (shown when the view opens), solar, grid, battery, battery_soc, home (power
// sensors chosen by hand, over those of the energy dashboard), grid_invert, battery_invert (a meter that counts the
// other way round), price, tempo_today, tempo_tomorrow, offpeak, offpeak_hours (the price: pricing.js) }.

/** The power sensors of the flow, and the charge of the battery. */
export const ENERGY_KEYS = ['solar', 'grid', 'battery', 'home'];
export const POWER_DOMAINS = ['sensor', 'input_number'];

/** Below this a flow is not drawn (W): the rest of a meter at night. */
export const FLOW_MIN = 10;

/** The settings of the flow, whatever was saved. */
export function cleanEnergy(raw) {
  const e = raw && typeof raw === 'object' ? raw : {};
  const id = (v) => (typeof v === 'string' ? v : '');
  return {
    show: !!e.show,
    solar: id(e.solar),
    grid: id(e.grid),
    battery: id(e.battery),
    battery_soc: id(e.battery_soc),
    home: id(e.home),
    grid_invert: !!e.grid_invert,
    battery_invert: !!e.battery_invert,
    // the price (pricing.js): a price sensor, the Tempo colours of today and tomorrow, off-peak hours
    price: id(e.price),
    tempo_today: id(e.tempo_today),
    tempo_tomorrow: id(e.tempo_tomorrow),
    offpeak: id(e.offpeak),
    offpeak_hours: id(e.offpeak_hours),
  };
}

/**
 * The power sensors the energy dashboard of Home Assistant knows (`energy/get_prefs`): { solar, grid, battery } —
 * the `stat_rate` of each source when it has one (the first one of a kind). Empty fields when it has none.
 */
export function prefsSensors(prefs) {
  const out = { solar: '', grid: '', battery: '' };
  for (const src of (prefs && prefs.energy_sources) || []) {
    if (!src || !(src.type in out) || out[src.type]) continue;
    const rate =
      src.stat_rate ||
      (Array.isArray(src.power) && src.power[0] && src.power[0].stat_rate) ||
      (src.power_config && src.power_config.stat_rate);
    if (typeof rate === 'string') out[src.type] = rate;
  }
  return out;
}

/** The sensors of the flow: those chosen by hand, else those of the energy dashboard. */
export function energySensors(cfg, prefs) {
  const e = cleanEnergy(cfg);
  const p = prefsSensors(prefs);
  return { solar: e.solar || p.solar, grid: e.grid || p.grid, battery: e.battery || p.battery, home: e.home, battery_soc: e.battery_soc };
}

/** A power in watts from a sensor (W, kW, MW), or null when it says nothing usable. */
export function powerW(st) {
  if (!st) return null;
  const v = parseFloat(st.state);
  if (!Number.isFinite(v)) return null;
  const unit = String((st.attributes && st.attributes.unit_of_measurement) || 'W')
    .trim()
    .toLowerCase();
  if (unit === 'kw') return v * 1000;
  if (unit === 'mw') return v * 1e6;
  return v;
}

/**
 * The powers of the home (W): { solar (≥ 0), grid (+ bought, − sold), battery (+ given back, − charging), home,
 * soc (% or null) } — the house worked out from the others when no sensor says it. Null fields when nothing says.
 */
export function energyNow(cfg, prefs, states) {
  const e = cleanEnergy(cfg);
  const ids = energySensors(cfg, prefs);
  const read = (id) => (id && states ? powerW(states[id]) : null);
  const solar = read(ids.solar);
  let grid = read(ids.grid);
  let battery = read(ids.battery);
  if (grid !== null && e.grid_invert) grid = -grid;
  if (battery !== null && e.battery_invert) battery = -battery;
  let home = read(ids.home);
  if (home === null && (solar !== null || grid !== null || battery !== null))
    home = Math.max(0, (solar || 0) + (grid || 0) + (battery || 0));
  const socSt = ids.battery_soc && states ? states[ids.battery_soc] : null;
  const soc = socSt && Number.isFinite(parseFloat(socSt.state)) ? parseFloat(socSt.state) : null;
  return { solar: solar === null ? null : Math.max(0, solar), grid, battery, home, soc };
}

/**
 * Who gives to whom (W, all ≥ 0): { solar_home, solar_grid, solar_battery, grid_home, grid_battery, battery_home,
 * battery_grid }. The sun goes first to the house, then to the battery, the rest to the grid.
 */
export function energyFlows(now) {
  const s = Math.max(0, now.solar || 0);
  const g = now.grid || 0;
  const b = now.battery || 0;
  const charging = Math.max(0, -b);
  const solarBattery = Math.min(s, charging);
  const gridBattery = Math.max(0, charging - solarBattery);
  const sold = Math.max(0, -g);
  const batteryGiven = Math.max(0, b);
  // what the battery gives beyond the house goes to the grid (some batteries sell)
  const home = now.home !== null && now.home !== undefined ? Math.max(0, now.home) : Math.max(0, s + g + b);
  const batteryHome = Math.min(batteryGiven, home);
  const batteryGrid = Math.max(0, batteryGiven - batteryHome);
  const solarGrid = Math.max(0, Math.min(s - solarBattery, sold - batteryGrid));
  const solarHome = Math.max(0, s - solarBattery - solarGrid);
  const gridHome = Math.max(0, g - gridBattery);
  return {
    solar_home: solarHome,
    solar_grid: solarGrid,
    solar_battery: solarBattery,
    grid_home: gridHome,
    grid_battery: gridBattery,
    battery_home: batteryHome,
    battery_grid: batteryGrid,
  };
}

/** A power as text: "850 W", "3.2 kW". */
export function powerText(w) {
  if (w === null || w === undefined || !Number.isFinite(w)) return '—';
  const a = Math.abs(w);
  return a >= 1000 ? `${(w / 1000).toFixed(a >= 10000 ? 0 : 1)} kW` : `${Math.round(w)} W`;
}

/** How long one dash of a flow takes to run its way (s): the more power, the faster; null when it is not drawn. */
export function flowPace(w) {
  if (!Number.isFinite(w) || w < FLOW_MIN) return null;
  return Math.max(0.35, Math.min(4, 3.2 / Math.log10(10 + w / 50)));
}
