// Clock of the shorts: loaded before anything else of the page (scripts/shorts.mjs), it puts the time the page
// sees (performance.now, Date, timers, animation frames) under the control of the recorder. While the card comes
// up it follows the real time; once `window.__clock.manual()` is called it only moves when `step(ms)` is called,
// so every picture of the film is exactly 1/fps apart however slow the software rendering of this machine is.
(() => {
  const realNow = performance.now.bind(performance);
  const RealDate = Date;
  const realSetInterval = window.setInterval.bind(window);
  const realRaf = window.requestAnimationFrame.bind(window);
  const epoch = RealDate.now() - realNow();

  let manual = false;
  let vnow = realNow();
  const now = () => (manual ? vnow : (vnow = realNow()));

  let nextId = 1;
  const timers = new Map();
  const frames = new Map();

  const run = (fn, args) => {
    try {
      if (typeof fn === 'function') fn(...args);
    } catch (e) {
      console.error(e);
    }
  };

  /** Fire the timers due up to `t`, in time order; an interval is put back for its next turn. */
  const fireTimers = (t) => {
    for (;;) {
      let due = null;
      for (const [id, tm] of timers) if (tm.at <= t && (!due || tm.at < due[1].at)) due = [id, tm];
      if (!due) return;
      const [id, tm] = due;
      if (manual) vnow = Math.max(vnow, tm.at);
      if (tm.every != null) tm.at += Math.max(1, tm.every);
      else timers.delete(id);
      run(tm.fn, tm.args);
    }
  };

  const fireFrames = () => {
    const list = [...frames.values()];
    frames.clear();
    const t = now();
    for (const cb of list) run(cb, [t]);
  };

  performance.now = now;
  class ClockDate extends RealDate {
    constructor(...a) {
      if (a.length) super(...a);
      else super(epoch + now());
    }
    static now() {
      return epoch + now();
    }
  }
  window.Date = ClockDate;

  window.setTimeout = (fn, ms = 0, ...args) => {
    const id = nextId++;
    timers.set(id, { at: now() + Math.max(0, Number(ms) || 0), fn, args });
    return id;
  };
  window.setInterval = (fn, ms = 0, ...args) => {
    const id = nextId++;
    const every = Math.max(1, Number(ms) || 0);
    timers.set(id, { at: now() + every, every, fn, args });
    return id;
  };
  window.clearTimeout = window.clearInterval = (id) => timers.delete(id);
  window.requestAnimationFrame = (cb) => {
    const id = nextId++;
    frames.set(id, cb);
    return id;
  };
  window.cancelAnimationFrame = (id) => frames.delete(id);

  // real time while the card comes up
  realSetInterval(() => {
    if (!manual) fireTimers(now());
  }, 4);
  const pump = () => {
    if (!manual) fireFrames();
    realRaf(pump);
  };
  realRaf(pump);

  window.__clock = {
    now,
    /** From now on, the time only moves with step(). */
    manual() {
      vnow = realNow();
      manual = true;
    },
    /**
     * Resolved once the browser has drawn frames of its own: the touches sent to the page meanwhile were handled
     * (it hands the moves of the fingers to the page with its frames, not as they come).
     */
    settle: () => new Promise((done) => realRaf(() => realRaf(() => done()))),
    /** Move the time on by `ms`: the timers due fire, then one animation frame is drawn. */
    step(ms) {
      const target = vnow + ms;
      fireTimers(target);
      vnow = target;
      fireFrames();
    },
  };
})();
