// node --test scripts/review/lib/board.test.mjs — a scrolling board's last beat (lib/board.mjs boardOf): the names reviewed
// next light up, and the names the user asked it to print (requests `show`, 2026-10-23) stand beside them, unlit. Synthetic
// rules and pack, so changes to rules.json cannot break these.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {boardOf} from './board.mjs';

const R = {
  screener: {board: {picksLabel: 'Xem kỹ'}},
  formats: {daily: {screener: {scenes: {shortlist: {top: 40, board: {scroll: true, columns: ['change', 'rs1m', 'filters']}}}}}},
};
const sym = (k) => `S${String(k).padStart(2, '0')}`;
const row = (symbol, rs1m, extra = {}) => ({symbol, changePercent: 1, rs1m, filters: ['RS Strong'], ...extra});
// 23 own rows (three pages), then two names the board did not list, appended by facts.mjs (`added`).
const top = [...Array.from({length: 23}, (_, k) => row(sym(k), 90 - k)), row('ADA', 20, {filters: ['Volume spike'], added: true}), row('ADB', 30, {filters: ['Volume spike'], added: true})];
const pack = (requested) => ({
  format: 'daily',
  state: {status: 'RALLY_ATTEMPT'},
  screener: {shortlist: {filter: 'RS Strong', count: 60, top}, leaders: {top: [{symbol: sym(1)}]}, requested: requested.map((symbol) => ({symbol}))},
});

test('without `show` the last beat collapses to the names reviewed next, in the order their scenes play', () => {
  const t = boardOf({scene: 'shortlist', F: pack(['ADA', sym(5)]), R});
  assert.deepEqual(t.focus, [sym(1), 'ADA', sym(5)]);
  assert.deepEqual(t.kept, t.focus);
  assert.deepEqual(t.keep, []);
  const e = t.visual.emphasis.at(-1);
  assert.deepEqual(e.collapse, [sym(1), 'ADA', sym(5)]);
  assert.ok(!t.visual.rows.some((r) => r.keep));
});

test('`show` keeps its names in its order: the reviewed ones lit, the others unlit beside them, the label names the reviews', () => {
  const t = boardOf({scene: 'shortlist', F: pack(['ADA', 'ADB', sym(5)]), R, show: [sym(3), sym(4), 'ADA', 'ADB', sym(1), sym(5)]});
  assert.deepEqual(t.kept, [sym(3), sym(4), 'ADA', 'ADB', sym(1), sym(5)]);
  assert.deepEqual(t.keep, [sym(3), sym(4)]);
  const e = t.visual.emphasis.at(-1);
  assert.deepEqual(e.collapse, t.kept);
  assert.equal(e.label, `Xem kỹ: ${[sym(1), 'ADA', 'ADB', sym(5)].join(' · ')}`);
  const flags = Object.fromEntries(t.visual.rows.filter((r) => r.focus || r.keep).map((r) => [r.symbol, r.focus ? 'focus' : 'keep']));
  assert.deepEqual(flags, {[sym(1)]: 'focus', [sym(3)]: 'keep', [sym(4)]: 'keep', [sym(5)]: 'focus', ADA: 'focus', ADB: 'focus'});
});

test('a reviewed name `show` leaves out still lands, after the shown ones; a name off the board is skipped', () => {
  const t = boardOf({scene: 'shortlist', F: pack([sym(5)]), R, show: [sym(3), 'ZZZ']});
  assert.deepEqual(t.kept, [sym(3), sym(1), sym(5)]);
  assert.deepEqual(t.keep, [sym(3)]);
});
