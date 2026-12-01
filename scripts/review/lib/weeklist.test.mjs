// node --test scripts/review/lib/weeklist.test.mjs — the daily's weekly list (lib/weeklist.mjs, user 2026-11-22): which
// weekly a daily tracks, when a name drops off (first close under THỦNG, then out until the next weekly) and its chip.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {statusLabel, weeklistOrder, weeklistStatus, weeklyCandidates} from './weeklist.mjs';

const pack = (asOf, extra = {}) => ({format: 'weekly', asOf, ...extra});

test('a daily tracks the newest weekly strictly before its session; the live pack wins over its own archive', () => {
  const packs = [
    {path: 'archive/2026-11-13-weekly.facts.json', pack: pack('2026-11-13')},
    {path: 'archive/2026-11-06-weekly.facts.json', pack: pack('2026-11-06')},
    {path: 'content/review-weekly.facts.json', pack: pack('2026-11-20', {live: 1}), live: true},
    {path: 'archive/2026-11-20-weekly.facts.json', pack: pack('2026-11-20')},
    {path: 'content/review-daily.facts.json', pack: {format: 'daily', asOf: '2026-11-19'}},
  ];
  // Friday 20/11 still tracks the week that is ending (the 13/11 list), Monday 23/11 the one built after it.
  assert.deepEqual(weeklyCandidates('2026-11-20', packs).map((c) => c.week), ['2026-11-13', '2026-11-06']);
  const mon = weeklyCandidates('2026-11-23', packs);
  assert.equal(mon[0].week, '2026-11-20');
  assert.equal(mon[0].path, 'content/review-weekly.facts.json');
});

test('a name drops on its first close under THỦNG and stays out; a close above VƯỢT is mạnh lên', () => {
  const rows = [
    {symbol: 'AAA', watchUp: 14, watchDown: 13},
    {symbol: 'BBB', watchUp: 22, watchDown: 21},
    {symbol: 'CCC', watchUp: 31, watchDown: 30},
    {symbol: 'DDD', watchUp: 10, watchDown: 9},
    {symbol: 'EEE', watchUp: 50, watchDown: null},
  ];
  const closes = {
    AAA: {'2026-11-16': 12.9, '2026-11-17': 13.5, '2026-11-18': 14.2}, // out on 16/11, back above VƯỢT later: still out
    BBB: {'2026-11-16': 21.5, '2026-11-17': 21.2, '2026-11-18': 20.95}, // out today
    CCC: {'2026-11-16': 30.5, '2026-11-17': 30.0, '2026-11-18': 31.4}, // a close AT THỦNG is not under it; above VƯỢT today
    DDD: {'2026-11-16': 9.5, '2026-11-18': 9.2}, // 17/11 unknown, never under
    EEE: {'2026-11-16': 40, '2026-11-17': 39, '2026-11-18': 38}, // no THỦNG price: never dropped
  };
  const out = weeklistStatus({rows, sessions: ['2026-11-16', '2026-11-17', '2026-11-18'], date: '2026-11-18', closeOn: (s, d) => closes[s][d] ?? null});
  const by = Object.fromEntries(out.map((r) => [r.symbol, r]));
  assert.equal(by.AAA.status, 'outBefore');
  assert.equal(by.AAA.outOn, '2026-11-16');
  assert.equal(by.AAA.outClose, 12.9);
  assert.equal(by.BBB.status, 'out');
  assert.equal(by.BBB.outOn, '2026-11-18');
  assert.equal(by.CCC.status, 'above');
  assert.equal(by.DDD.status, 'in');
  assert.deepEqual(by.DDD.unknown, ['2026-11-17']);
  assert.equal(by.EEE.status, 'in');
  assert.equal(by.EEE.noDown, true);
});

test('a basic stock is never dropped: under THỦNG it is "low" (user 2026-11-22: "its price already low")', () => {
  const rows = [
    {symbol: 'VCB', group: 'basic', watchUp: 53.89, watchDown: 53.1},
    {symbol: 'BID', group: 'basic', watchUp: 34.36, watchDown: 31.6},
    {symbol: 'STB', group: 'leader', watchUp: 72.3, watchDown: 70.9},
  ];
  const closes = {VCB: {d1: 52.1, d2: 50.2}, BID: {d1: 31.9, d2: 32.0}, STB: {d1: 70.2, d2: 70.8}};
  const out = weeklistStatus({rows, sessions: ['d1', 'd2'], date: 'd2', closeOn: (s, d) => closes[s][d], neverDrop: ['basic']});
  assert.deepEqual(out.map((r) => r.status), ['low', 'in', 'outBefore']);
  assert.equal(out[0].outOn, null);
});

test('names still on the list come first, then today\'s drops, then earlier drops, each in the weekly order', () => {
  const rows = ['A:outBefore', 'B:in', 'C:out', 'D:low', 'E:outBefore', 'F:above', 'G:out'].map((x) => ({symbol: x.split(':')[0], status: x.split(':')[1]}));
  assert.deepEqual(weeklistOrder(rows).map((r) => r.symbol), ['B', 'D', 'F', 'C', 'G', 'A', 'E']);
});

test('the chip names the drop date for an earlier drop', () => {
  assert.equal(statusLabel({status: 'outBefore', outOn: '2026-11-17'}), 'ĐÃ LOẠI 17/11');
  assert.equal(statusLabel({status: 'out', outOn: '2026-11-20'}), 'LOẠI HÔM NAY');
  assert.equal(statusLabel({status: 'above'}), 'MẠNH LÊN');
  assert.equal(statusLabel({status: 'low'}), 'VÙNG GIÁ THẤP');
  assert.equal(statusLabel({status: 'in'}, {in: 'CÒN'}), 'CÒN');
});
