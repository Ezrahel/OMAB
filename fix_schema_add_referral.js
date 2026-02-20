import pg from 'pg';

const connectionString = 'postgresql://postgres:Taepryung024@db.kwupclxwyfpyuanigekg.supabase.co:5432/postgres';

async function fixSchema() {
    const client = new pg.Client({
        connectionString,
        ssl: { rejectUnauthorized: false }
    });

    try {
        await client.connect();
        console.log('Fixing profiles table schema...');

        await client.query('ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referral_code text;');

        console.log('Schema fixed!');

    } catch (err) {
        console.error('Fix failed:', err.message);
    } finally {
        await client.end();
    }
}

fixSchema();
