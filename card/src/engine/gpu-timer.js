// The time the graphics processor spends on a frame, where the browser lets it be measured (the extension
// EXT_disjoint_timer_query_webgl2: Chrome and Firefox on a computer, not Safari, seldom on a phone). The answer comes
// a few frames later. Only used while the frames are measured (probe.js). The graphics context is only called here:
// unit-tested with a make-believe one.

const WAITING = 8; // frames whose time may be awaited at once: beyond, the frames are not timed

export class GpuTimer {
  /** @param {WebGL2RenderingContext} gl */
  constructor(gl) {
    this.gl = gl;
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.waiting = []; // { query, tag }, oldest first
    this.spare = []; // queries read, used again
    this.query = null; // the one of the frame being drawn
    if (this.ext) gl.getParameter(this.ext.GPU_DISJOINT_EXT); // (read to be cleared: what happened before is not ours)
  }

  /** Can the graphics processor be timed here? */
  get ok() {
    return !!this.ext;
  }

  /** Before the frame is drawn. */
  begin() {
    if (!this.ext || this.query || this.waiting.length >= WAITING) return;
    const query = this.spare.pop() || this.gl.createQuery();
    if (!query) return; // (the context is being lost)
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, query);
    this.query = query;
  }

  /** After the frame is drawn; `tag` is given back with its time. */
  end(tag) {
    if (!this.query) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.waiting.push({ query: this.query, tag });
    this.query = null;
  }

  /** The times known by now: `done(ms, tag)` for each frame, oldest first. */
  poll(done) {
    const gl = this.gl;
    while (this.waiting.length) {
      const w = this.waiting[0];
      if (!gl.getQueryParameter(w.query, gl.QUERY_RESULT_AVAILABLE)) return;
      // the graphics processor was interrupted meanwhile (another page, a power state): no time awaited means anything
      if (gl.getParameter(this.ext.GPU_DISJOINT_EXT)) {
        for (const lost of this.waiting) gl.deleteQuery(lost.query);
        this.waiting = [];
        return;
      }
      done(gl.getQueryParameter(w.query, gl.QUERY_RESULT) / 1e6, w.tag);
      this.waiting.shift();
      this.spare.push(w.query);
    }
  }

  /** The graphics context was lost: its queries went with it. */
  drop() {
    this.waiting = [];
    this.spare = [];
    this.query = null;
  }

  dispose() {
    const gl = this.gl;
    if (this.query) gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    for (const query of [this.query, ...this.spare, ...this.waiting.map((w) => w.query)]) if (query) gl.deleteQuery(query);
    this.drop();
  }
}
