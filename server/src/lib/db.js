const { Pool, types } = require('pg');
const config = require('./config');

// BIGINT (int8) -> JS number. Safe: balances stay far below 2^53 minor units.
types.setTypeParser(20, (v) => parseInt(v, 10));

const pool = new Pool({ connectionString: config.databaseUrl, max: 15 });

async function query(text, params) {
  return pool.query(text, params);
}

/** Run fn(client) inside a SERIALIZABLE-safe transaction (READ COMMITTED + row locks). */
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, tx };
