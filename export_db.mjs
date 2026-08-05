import { createConnection } from 'mysql2/promise';
import { writeFileSync } from 'fs';

const url = process.env.DATABASE_URL;
if (!url) { console.error('No DATABASE_URL'); process.exit(1); }

// Parse mysql://user:pass@host:port/db?ssl=...
const match = url.match(/mysql:\/\/([^:]+):([^@]+)@([^:\/]+):?(\d+)?\/([^?]+)/);
if (!match) { console.error('Cannot parse DB URL:', url.substring(0, 40)); process.exit(1); }

const [, user, password, host, port, database] = match;

const conn = await createConnection({
  host, port: parseInt(port || '3306'), user, password, database,
  ssl: { rejectUnauthorized: false }
});

const tables = [
  'users', 'sponsor_companies', 'pipeline_stages', 'sponsor_stage_history',
  'contract_line_items', 'deliverables', 'deliverable_submissions', 'deliverable_comments',
  'pass_list_entries', 'sponsor_payments',
  'event_settings', 'event_anchors', 'venue_floors', 'venue_booths', 'booth_tasks',
  'package_presets', 'preset_deliverable_templates',
  'resources', 'activity_log', 'notification_queue', 'notification_settings'
];

const backup = {};
for (const table of tables) {
  try {
    const [rows] = await conn.execute(`SELECT * FROM \`${table}\``);
    backup[table] = rows;
    console.log(`  ${table}: ${rows.length} rows`);
  } catch (e) {
    console.log(`  ${table}: SKIP (${e.message})`);
    backup[table] = [];
  }
}

await conn.end();

backup._exported_at = new Date().toISOString();
writeFileSync('/home/ubuntu/vidsummit_db_backup_latest.json', JSON.stringify(backup, null, 2));
console.log('\nBackup written to /home/ubuntu/vidsummit_db_backup_latest.json');
