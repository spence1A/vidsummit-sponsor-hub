/**
 * Read-only production baseline — captures row counts only, no writes.
 * Usage: DATABASE_URL="..." node scripts/baseline.mjs
 */
import { createConnection } from 'mysql2/promise';

const url = process.env.DATABASE_URL;
if (!url) { console.error('No DATABASE_URL'); process.exit(1); }

const match = url.match(/mysql:\/\/([^:]+):([^@]+)@([^:\/]+):?(\d+)?\/([^?]+)/);
const [, user, password, host, port, database] = match;

const conn = await createConnection({
  host, port: parseInt(port || '3306'), user, password, database,
  ssl: { rejectUnauthorized: false },
});

const tables = [
  'users', 'sponsor_companies', 'pipeline_stages', 'sponsor_stage_history',
  'contract_line_items', 'deliverables', 'deliverable_submissions', 'deliverable_comments',
  'pass_list_entries', 'sponsor_payments',
  'event_settings', 'event_anchors', 'venue_floors', 'venue_booths', 'booth_tasks',
  'package_presets', 'preset_deliverable_templates',
  'resources', 'activity_log',
];

const result = {};
for (const t of tables) {
  const [[{ cnt }]] = await conn.execute(`SELECT COUNT(*) AS cnt FROM \`${t}\``);
  result[t] = Number(cnt);
}
await conn.end();

console.log('BASELINE', new Date().toISOString());
console.log(JSON.stringify(result, null, 2));
