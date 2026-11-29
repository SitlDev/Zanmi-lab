const fs = require('fs');
const path = require('path');
const postgres = require('postgres');
require('dotenv').config({ path: './.env.local' });
require('dotenv').config({ path: './.env' });

async function run() {
    if (!process.env.DATABASE_URL) {
        console.error("DATABASE_URL is not set.");
        process.exit(1);
    }
    const sql = postgres(process.env.DATABASE_URL);
    try {
        const sqlContent = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/20260730_promo_codes.sql'), 'utf8');
        await sql.unsafe(sqlContent);
        console.log("Migration executed successfully!");
    } catch (e) {
        console.error("Migration failed:", e);
    } finally {
        await sql.end();
    }
}

run();
