/**
 * Turn a WG Data & Admin feed into the Partner Area leaderboard JSON.
 * WG staff IBs are never in ibs[]. A row marked as staff is dropped.
 * Aliases must match publicAlias() (WG- plus 4 or 5 unambiguous characters).
 * The output never includes net_qualifying_week_usd, ib_key, or deposit_usd.
 *
 *   node tools/sanitize-ib-weekly-leaderboard.mjs feed.json out.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { publicAlias } from '../public/assets/js/ib-weekly-event-logic.js';

const DUBAI = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+04:00$/;

function dubaiTime(value) {
  return typeof value === 'string' && DUBAI.test(value) ? value : undefined;
}

function isStaff(row) {
  return row?.staff === true || row?.is_staff === true || row?.wg_staff === true;
}

export function sanitizeLeaderboard(feed) {
  const source = Array.isArray(feed?.ibs) ? feed.ibs : [];
  const ibs = [];
  for (const row of source) {
    if (!row || typeof row !== 'object' || isStaff(row)) continue;
    const alias = publicAlias(row.ib_code_masked);
    if (!alias) continue;
    const item = { ib_code_masked: alias };
    if (typeof row.market === 'string' && /^[A-Z]{2}$/.test(row.market)) item.market = row.market;
    if (Number.isInteger(row.qualified_clients_week)) item.qualified_clients_week = row.qualified_clients_week;
    if (Number.isInteger(row.rank_week)) item.rank_week = row.rank_week;
    if (typeof row.rank_tied === 'boolean') item.rank_tied = row.rank_tied;
    if (typeof row.meets_top_prize_minimum === 'boolean') item.meets_top_prize_minimum = row.meets_top_prize_minimum;
    if (row.record_status === 'provisional' || row.record_status === 'final') item.record_status = row.record_status;
    ibs.push(item);
  }
  const snapshot = {};
  if (feed?.snapshot?.status === 'provisional' || feed?.snapshot?.status === 'final') snapshot.status = feed.snapshot.status;
  const generated = dubaiTime(feed?.snapshot?.generated_at);
  if (generated) snapshot.generated_at = generated;
  return { snapshot, ibs };
}

function isDirectRun() {
  const entry = process.argv[1];
  return Boolean(entry) && import.meta.url === pathToFileURL(entry).href;
}

if (isDirectRun()) {
  const [feedPath, outPath] = process.argv.slice(2);
  if (!feedPath || !outPath) {
    console.error('Usage: node tools/sanitize-ib-weekly-leaderboard.mjs feed.json out.json');
    process.exitCode = 1;
  } else {
    const feed = JSON.parse(readFileSync(feedPath, 'utf8'));
    writeFileSync(outPath, `${JSON.stringify(sanitizeLeaderboard(feed), null, 2)}\n`);
  }
}
