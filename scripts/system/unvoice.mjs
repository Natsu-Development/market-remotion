#!/usr/bin/env node
/**
 * After editing narration by hand: drop the voice fields of every scene whose words no longer match its track
 * (scripts/system/lib/unvoice.mjs), so verify grades the new words instead of a stale recording.
 *
 *   node scripts/system/unvoice.mjs timing stoploss      content/<name>.json, in place
 */
import {cli, die, readJson, writeJson} from '../review/lib/common.mjs';
import {unvoiceReel} from './lib/unvoice.mjs';

const {positional: args} = cli();
const R = readJson('src/shared/content-rules.json');
if (!args?.length) die('usage: node scripts/system/unvoice.mjs <name> [<name>…]');
for (const name of args) {
  const path = `content/${name}.json`;
  const reel = readJson(path);
  const ids = unvoiceReel(reel, path, R);
  if (ids.length) writeJson(path, reel);
  console.log(`${path}: ${ids.length ? `voice dropped for ${ids.join(', ')}` : 'every voiced scene still matches its track'}`);
}
