import pg from 'pg';

const connectionString = 'postgresql://postgres:Taepryung024@db.kwupclxwyfpyuanigekg.supabase.co:5432/postgres';

async function inspect() {
    const client = new pg.Client({
        connectionString,
        ssl: { rejectUnauthorized: false }
    });

    try {
        await client.connect();
        console.log('Detailed storage inspection:');

        const { rows: buckets } = await client.query('SELECT * FROM storage.buckets');
        console.log('Buckets:', JSON.stringify(buckets, null, 2));

        const { rows: policies } = await client.query("SELECT * FROM pg_policies WHERE schemaname = 'storage'");
        console.log('Policies:', JSON.stringify(policies, null, 2));

    } catch (err) {
        console.error('Inspection failed:', err.message);
    } finally {
        await client.end();
    }
}

inspect();
