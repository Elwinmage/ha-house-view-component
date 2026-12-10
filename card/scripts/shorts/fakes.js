// Stand-ins of the parts of Home Assistant a film of the card opens and the page of the shorts does not have: the
// card helpers (the window of a camera shows a made-up stream) and the view element of a dashboard (a link opens a
// dashboard drawn from its configuration and the states of the demo). Loaded by the page of the shorts only.

// ---------------------------------------------------------------- a made-up camera stream

/** A night view of the entrance with someone walking up the path: drawn on a canvas, frame after frame. */
class FakeCameraStream extends HTMLElement {
  connectedCallback() {
    if (this._canvas) return;
    this.style.display = 'block';
    this.style.position = 'relative';
    const c = (this._canvas = document.createElement('canvas'));
    c.width = 640;
    c.height = 360;
    c.style.width = '100%';
    c.style.display = 'block';
    c.style.borderRadius = '8px';
    this.append(c);
    this._t0 = performance.now();
    const frame = () => {
      if (!this.isConnected) return;
      this._draw((performance.now() - this._t0) / 1000);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  _draw(t) {
    const g = this._canvas.getContext('2d');
    const W = 640;
    const H = 360;
    // the garden at dusk, seen from over the door: lawn, path, hedge, the gate at the back
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#2b3440');
    sky.addColorStop(0.35, '#3a4650');
    sky.addColorStop(0.36, '#34463a');
    sky.addColorStop(1, '#22301f');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#1d2a1b';
    g.fillRect(0, 112, W, 26);
    g.fillStyle = '#6d6a62';
    g.beginPath();
    g.moveTo(290, 138);
    g.lineTo(350, 138);
    g.lineTo(470, H);
    g.lineTo(170, H);
    g.closePath();
    g.fill();
    g.strokeStyle = '#4a4e52';
    g.lineWidth = 3;
    for (let x = 250; x <= 390; x += 14) {
      g.beginPath();
      g.moveTo(x, 96);
      g.lineTo(x, 132);
      g.stroke();
    }
    // the light of the porch, a cone on the path
    const lamp = g.createRadialGradient(320, 330, 10, 320, 330, 260);
    lamp.addColorStop(0, 'rgba(255,220,150,0.35)');
    lamp.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = lamp;
    g.fillRect(0, 0, W, H);
    // someone coming up the path, bigger as they come closer
    const k = Math.min(1, (t % 9) / 7);
    const s = 0.35 + k * 1.1;
    const x = 320 + Math.sin(t * 0.6) * 18 * k;
    const y = 150 + k * 150;
    const step = Math.sin(t * 6) * 6 * s;
    g.fillStyle = '#15171a';
    g.beginPath();
    g.ellipse(x, y - 92 * s, 11 * s, 13 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(x - 15 * s, y - 78 * s, 30 * s, 48 * s);
    g.fillRect(x - 13 * s + step * 0.3, y - 32 * s, 10 * s, 34 * s);
    g.fillRect(x + 3 * s - step * 0.3, y - 32 * s, 10 * s, 34 * s);
    // what the camera adds: the box of a person, the time, the dot of the recording
    g.strokeStyle = '#ff4d4d';
    g.lineWidth = 2;
    g.strokeRect(x - 26 * s, y - 112 * s, 52 * s, 118 * s);
    g.fillStyle = '#ff4d4d';
    g.font = 'bold 15px sans-serif';
    g.fillText('person 94%', x - 26 * s, y - 116 * s);
    // grain
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`;
      g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    // the time of the evening the film shows, running with the stream
    const sec = 24 * 60 + 13 + Math.floor(t);
    const hh = (n) => String(n).padStart(2, '0');
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(8, 8, 252, 28);
    g.fillStyle = '#fff';
    g.font = '15px monospace';
    g.fillText(`Entrance  19:${hh(Math.floor(sec / 60) % 60)}:${hh(sec % 60)}`, 16, 27);
    if (Math.floor(t * 2) % 2 === 0) {
      g.fillStyle = '#ff3b30';
      g.beginPath();
      g.arc(W - 24, 22, 7, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#fff';
    g.fillText('REC', W - 70, 27);
  }
}
customElements.define('fake-camera-stream', FakeCameraStream);

// ---------------------------------------------------------------- cards of a dashboard

const fmt = (hass, id) => {
  const st = hass && hass.states[id];
  if (!st) return '—';
  const u = st.attributes && st.attributes.unit_of_measurement;
  return `${st.state}${u ? ` ${u}` : ''}`;
};

/** A tile of a dashboard: an icon, a name and the state of its entity, as Home Assistant draws one. */
function tile(hass, c) {
  const st = hass && hass.states[c.entity];
  const on = st && ['on', 'open', 'home', 'playing', 'cleaning', 'armed_away'].includes(st.state);
  const name = c.name || (st && st.attributes.friendly_name) || c.entity;
  return `<div class="tile ${on ? 'on' : ''}">
    <ha-icon icon="${c.icon || 'mdi:circle-medium'}"></ha-icon>
    <div><div class="n">${name}</div><div class="s">${fmt(hass, c.entity)}</div></div>
  </div>`;
}

/** A big number with a bar under it (the gauge of a dashboard). */
function gauge(hass, c) {
  const st = hass && hass.states[c.entity];
  const v = st ? Number(st.state) : 0;
  const pct = Math.max(0, Math.min(100, (v / (c.max || 100)) * 100));
  return `<div class="gauge"><div class="n">${c.name}</div><div class="v">${fmt(hass, c.entity)}</div>
    <div class="bar"><i style="width:${pct}%"></i></div></div>`;
}

const DASH_CSS = `
  :host { display: block; padding: 150px 14px 16px; font-family: Roboto, sans-serif; color: #212121; }
  h2 { margin: 6px 4px 14px; font-size: 26px; font-weight: 500; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .tile, .gauge { background: #fff; border-radius: 14px; padding: 14px; display: flex; gap: 12px; align-items: center;
    box-shadow: 0 2px 6px rgba(0,0,0,0.12); }
  .tile ha-icon { --mdc-icon-size: 30px; width: 30px; height: 30px; color: #9e9e9e; }
  .tile.on ha-icon { color: #f9a825; }
  .n { font-size: 15px; color: #616161; }
  .s { font-size: 21px; font-weight: 500; }
  .gauge { flex-direction: column; align-items: stretch; grid-column: span 2; }
  .gauge .v { font-size: 42px; font-weight: 500; margin: 4px 0 8px; }
  .bar { height: 10px; background: #e0e0e0; border-radius: 5px; overflow: hidden; }
  .bar i { display: block; height: 100%; background: linear-gradient(90deg, #43a047, #fdd835); }
`;

/** The view element of a dashboard (`hui-view`): the cards of view `index` of `lovelace.config`, from the states. */
class FakeHuiView extends HTMLElement {
  set hass(h) {
    this._hass = h;
    this._render();
  }
  set lovelace(l) {
    this._lovelace = l;
    this._render();
  }
  set index(i) {
    this._index = i;
    this._render();
  }
  set narrow(_) {}
  connectedCallback() {
    // the states of a film come from the demo home: drawn again as they change
    this._timer = setInterval(() => this._render(), 400);
  }
  disconnectedCallback() {
    clearInterval(this._timer);
  }
  _render() {
    if (!this._lovelace || !this._hass) return;
    const hass = window.__dashHass ? window.__dashHass() || this._hass : this._hass;
    const view = this._lovelace.config.views[this._index || 0] || {};
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    const cards = (view.cards || []).map((c) => (c.type === 'gauge' ? gauge(hass, c) : tile(hass, c))).join('');
    root.innerHTML = `<style>${DASH_CSS}</style><h2>${view.title || ''}</h2><div class="grid">${cards}</div>`;
  }
}
customElements.define('hui-view', FakeHuiView);

// ---------------------------------------------------------------- the card helpers of Home Assistant

window.loadCardHelpers = async () => ({
  createCardElement(cfg) {
    // the window of a camera asks for a card of its stream: the made-up one
    if (cfg && /camera|picture|frigate|webrtc/i.test(JSON.stringify(cfg))) return document.createElement('fake-camera-stream');
    const el = document.createElement('div');
    el.textContent = cfg && cfg.type ? cfg.type : 'card';
    return el;
  },
});
