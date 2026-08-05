import { createConnection } from 'mysql2/promise';
const u = new URL(process.env.DATABASE_URL);
const conn = await createConnection({ host: u.hostname, port: parseInt(u.port||'3306'), user: u.username, password: u.password, database: u.pathname.slice(1), ssl: { rejectUnauthorized: false } });

// Check booths with sponsorCompanyId set
const [booths] = await conn.execute('SELECT id, boothNumber, sponsorCompanyId FROM venue_booths WHERE sponsorCompanyId IS NOT NULL ORDER BY boothNumber');
console.log('Booths with sponsorCompanyId set:');
console.log(JSON.stringify(booths, null, 2));

// Check contract line items that are booth_space
const [items] = await conn.execute("SELECT id, label, item_category, booth_id, sponsor_company_id FROM contract_line_items WHERE item_category = 'booth_space' OR label LIKE '%Booth%'");
console.log('\nBooth contract items:');
console.log(JSON.stringify(items, null, 2));

await conn.end();
