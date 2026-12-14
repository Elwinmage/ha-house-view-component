import { describe, expect, it } from 'vitest';

import { GpuTimer } from '../src/engine/gpu-timer.js';

const EXT = { TIME_ELAPSED_EXT: 0x88bf, GPU_DISJOINT_EXT: 0x8fbb };

/** A graphics context of make-believe: the queries answer when `ready` holds them, with the time `ns` gives them. */
function fakeGl({ ext = EXT } = {}) {
  const gl = {
    QUERY_RESULT: 1,
    QUERY_RESULT_AVAILABLE: 2,
    made: 0,
    deleted: [],
    open: null,
    ready: new Set(),
    ns: new Map(),
    disjoint: false,
    lost: false,
    getExtension: (name) => (name === 'EXT_disjoint_timer_query_webgl2' ? ext : null),
    createQuery: () => (gl.lost ? null : { id: ++gl.made }),
    deleteQuery: (q) => gl.deleted.push(q.id),
    beginQuery(target, q) {
      if (gl.open) throw new Error('a query is already open');
      gl.open = q;
    },
    endQuery() {
      if (!gl.open) throw new Error('no query is open');
      gl.open = null;
    },
    getQueryParameter: (q, what) => (what === gl.QUERY_RESULT_AVAILABLE ? gl.ready.has(q.id) : gl.ns.get(q.id)),
    getParameter() {
      const was = gl.disjoint;
      gl.disjoint = false; // reading it clears it, as in a browser
      return was;
    },
  };
  return gl;
}

/** Time one frame; returns the id of its query. */
function frame(timer, gl, tag) {
  timer.begin();
  const id = gl.open ? gl.open.id : null;
  timer.end(tag);
  return id;
}

const read = (timer) => {
  const got = [];
  timer.poll((ms, tag) => got.push([ms, tag]));
  return got;
};

describe('the time of the graphics processor', () => {
  it('is not measured where the browser does not allow it', () => {
    const gl = fakeGl({ ext: null });
    const timer = new GpuTimer(gl);
    expect(timer.ok).toBe(false);
    expect(frame(timer, gl, 0)).toBeNull();
    expect(read(timer)).toEqual([]);
    expect(gl.made).toBe(0);
  });

  it('comes a few frames later, in ms, with the tag of its frame', () => {
    const gl = fakeGl();
    const timer = new GpuTimer(gl);
    expect(timer.ok).toBe(true);
    const a = frame(timer, gl, 1);
    const b = frame(timer, gl, 2);
    expect(read(timer)).toEqual([]);
    gl.ready.add(a).add(b);
    gl.ns.set(a, 4_200_000).set(b, 12_000_000);
    expect(read(timer)).toEqual([
      [4.2, 1],
      [12, 2],
    ]);
    expect(read(timer)).toEqual([]);
  });

  it('waits for the oldest frame before the next ones', () => {
    const gl = fakeGl();
    const timer = new GpuTimer(gl);
    frame(timer, gl, 'a');
    const b = frame(timer, gl, 'b');
    gl.ready.add(b);
    gl.ns.set(b, 1e6);
    expect(read(timer)).toEqual([]);
  });

  it('uses its queries again', () => {
    const gl = fakeGl();
    const timer = new GpuTimer(gl);
    for (let i = 0; i < 5; i++) {
      const id = frame(timer, gl, i);
      gl.ready.add(id);
      gl.ns.set(id, 1e6);
      expect(read(timer)).toEqual([[1, i]]);
    }
    expect(gl.made).toBe(1);
  });

  it('stops timing while the answers do not come', () => {
    const gl = fakeGl();
    const timer = new GpuTimer(gl);
    for (let i = 0; i < 20; i++) frame(timer, gl, i);
    expect(gl.made).toBe(8);
    expect(timer.waiting).toHaveLength(8);
  });

  it('throws away what was awaited when the graphics processor was interrupted', () => {
    const gl = fakeGl();
    gl.disjoint = true; // (what happened before the timer is not its business: cleared when it is made)
    const timer = new GpuTimer(gl);
    const a = frame(timer, gl, 'a');
    const b = frame(timer, gl, 'b');
    gl.ready.add(a).add(b);
    gl.ns.set(a, 1e6).set(b, 1e6);
    gl.disjoint = true;
    expect(read(timer)).toEqual([]);
    expect(gl.deleted).toEqual([a, b]);
    // the next frames are timed as usual
    const c = frame(timer, gl, 'c');
    gl.ready.add(c);
    gl.ns.set(c, 3e6);
    expect(read(timer)).toEqual([[3, 'c']]);
  });

  it('times nothing while the context is being lost, and forgets its queries with it', () => {
    const gl = fakeGl();
    const timer = new GpuTimer(gl);
    frame(timer, gl, 'a');
    timer.drop();
    expect(read(timer)).toEqual([]);
    gl.lost = true;
    expect(frame(timer, gl, 'b')).toBeNull();
    expect(timer.waiting).toEqual([]);
  });

  it('gives its queries back at the end, the open one closed first', () => {
    const gl = fakeGl();
    const timer = new GpuTimer(gl);
    const a = frame(timer, gl, 'a');
    gl.ready.add(a);
    gl.ns.set(a, 1e6);
    read(timer); // a is spare
    frame(timer, gl, 'b'); // (a used again) awaited
    timer.begin(); // a second one, open
    timer.dispose();
    expect(gl.open).toBeNull();
    expect(gl.deleted.sort()).toEqual([1, 2]);
    expect(timer.waiting).toEqual([]);
  });
});
