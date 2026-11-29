require('dotenv').config({ path: '.env.local' });
const postgres = require('postgres');

async function reset() {
    console.log('Connecting to database...');
    const sql = postgres(process.env.DATABASE_URL);
    
    try {
        const users = await sql`SELECT id FROM users WHERE email = 'anacius@gmail.com'`;
        if (users.length === 0) {
            console.log('User not found.');
        } else {
            const userId = users[0].id;
            console.log(`Found user ${userId}, deleting...`);
            // Assuming ON DELETE CASCADE is set. If not, delete messages and partners first.
            await sql`DELETE FROM messages WHERE user_id = ${userId}`;
            await sql`DELETE FROM partners WHERE user_id = ${userId}`;
            await sql`DELETE FROM users WHERE id = ${userId}`;
            console.log('User and associated data deleted successfully.');
        }
    } catch (err) {
        console.error('Error:', err);
    } finally {
        await sql.end();
    }
}

reset();
