// Run with: node tools/check-modes.mjs
import assert from 'node:assert/strict';
import { MODES, MODE_IDS, availableModes } from '../src/data/modes.js';
import { resolveMode, withMode } from '../src/lib/modeUrl.js';

assert.equal(resolveMode({ search: '?mode=3d', stored: 'video', allowed: MODE_IDS }), '3d');
assert.equal(resolveMode({ search: '?mode=abc', stored: 'video', allowed: MODE_IDS }), 'video');
assert.equal(resolveMode({ search: '?mode=video', stored: 'video', allowed: ['ux'] }), 'ux');
assert.equal(resolveMode({ allowed: MODE_IDS }), 'ux');

assert.equal(withMode('/#work', 'video'), '/?mode=video#work');
assert.equal(withMode('/projects/edura?ray=1', '3d'), '/projects/edura?ray=1&mode=3d');
assert.equal(withMode('/?mode=video#work', 'ux'), '/#work');
assert.equal(withMode('/?mode=video', 'video'), '/?mode=video');

// Production shows only finished modes, and each mode visits the same chapters in its own order.
assert.deepEqual(availableModes(false), ['ux']);
assert.deepEqual(availableModes(true), ['ux', 'video']);
assert.deepEqual([...MODES.video.sections].sort(), [...MODES.ux.sections].sort());

// The store: the last of several quick choices wins; an unknown mode changes nothing.
globalThis.__DRAFT_MODES__ = true;
const { useModeStore } = await import('../src/stores/useModeStore.js');
const mode = () => useModeStore.getState();
assert.equal(mode().mode, 'ux');
await mode().request('nowhere');
assert.equal(mode().target, 'ux');
useModeStore.setState({ target: 'video', phase: 'out' });
mode().commit();
assert.deepEqual([mode().mode, mode().phase], ['video', 'in']);
await mode().request('ux');
assert.deepEqual([mode().mode, mode().target, mode().phase], ['video', 'ux', 'in']);
mode().settle();
await new Promise(done => setTimeout(done));
assert.equal(mode().phase, 'out');
mode().commit();
mode().settle();
assert.deepEqual([mode().mode, mode().phase], ['ux', 'idle']);
// Changing one's mind before the text has fallen in brings the same mode back.
useModeStore.setState({ target: 'video', phase: 'out' });
await mode().request('ux');
mode().commit();
assert.equal(mode().mode, 'ux');
mode().settle();
// Code that cannot load (here: JSX in Node) keeps the current mode and says so.
await mode().request('video');
assert.deepEqual([mode().mode, mode().target, mode().failed], ['ux', 'ux', true]);
mode().adopt('?mode=video');
assert.equal(mode().mode, 'video');
mode().adopt('');
assert.equal(mode().mode, 'ux');
console.log('PASS: mode address, production gate, chapter order and switching rules.');
