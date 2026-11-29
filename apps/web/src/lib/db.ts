import postgres from 'postgres';

// Lazy singleton — only instantiated on first call, never at module load time.
// This prevents Next.js build-time errors when DATABASE_URL is not set.
let _sql: postgres.Sql | null = null;

function getClient(): postgres.Sql {
    if (!_sql) {
        if (!process.env.DATABASE_URL) {
            throw new Error('DATABASE_URL environment variable is not set');
        }
        _sql = postgres(process.env.DATABASE_URL);
    }
    return _sql;
}

// Postgres SQL client — use as a tagged template literal:
//   const rows = await sql`SELECT * FROM users WHERE id = ${userId}`;
export const sql: postgres.Sql = new Proxy((() => {}) as any, {
    apply(_target, _thisArg, args) {
        return (getClient() as any)(...args);
    },
    get(_target, prop) {
        return (getClient() as any)[prop];
    },
});

export async function updateTable(
    table: string,
    where: { [key: string]: any },
    data: { [key: string]: any }
) {
    const setParts: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    for (const [key, val] of Object.entries(data)) {
        if ((key === 'metadata' || key === 'dynamic_profile') && val !== null && typeof val === 'object') {
            setParts.push(`"${key}" = $${paramIndex}::jsonb`);
            values.push(JSON.stringify(val));
        } else {
            setParts.push(`"${key}" = $${paramIndex}`);
            values.push(val);
        }
        paramIndex++;
    }

    const whereParts: string[] = [];
    for (const [key, val] of Object.entries(where)) {
        whereParts.push(`"${key}" = $${paramIndex}`);
        values.push(val);
        paramIndex++;
    }

    const query = `UPDATE "${table}" SET ${setParts.join(', ')} WHERE ${whereParts.join(' AND ')}`;
    return sql.unsafe(query, values);
}

export async function upsertTable(
    table: string,
    conflictKeys: string[],
    data: { [key: string]: any }
) {
    const columns = Object.keys(data);
    const values = Object.values(data);
    
    const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');
    const colsStr = columns.map(c => `"${c}"`).join(', ');
    
    const updateParts = columns
        .filter(c => !conflictKeys.includes(c))
        .map(c => `"${c}" = EXCLUDED."${c}"`);
    
    let query = `INSERT INTO "${table}" (${colsStr}) VALUES (${placeholders})`;
    if (updateParts.length > 0) {
        query += ` ON CONFLICT (${conflictKeys.map(k => `"${k}"`).join(', ')}) DO UPDATE SET ${updateParts.join(', ')}`;
    } else {
        query += ` ON CONFLICT (${conflictKeys.map(k => `"${k}"`).join(', ')}) DO NOTHING`;
    }
    
    return sql.unsafe(query, values);
}

