const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const DATA_FILE = path.join(__dirname, "data", "db.json");
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const pool = connectionString ? new Pool({ connectionString, ssl: { rejectUnauthorized: false } }) : null;

function defaultDb() {
  return { users: [], orders: [], contacts: [], nextOrder: 1001 };
}

async function initDb() {
  if (!pool) return;
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await pool.query("CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY, data JSONB NOT NULL)");
      await pool.query("INSERT INTO app_state (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING", [JSON.stringify(defaultDb())]);
      return;
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 500));
    }
  }
  throw lastError;
}

async function readDb() {
  if (pool) {
    const result = await pool.query("SELECT data FROM app_state WHERE id = 1");
    return result.rows[0]?.data || defaultDb();
  }
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify(defaultDb(), null, 2));
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

async function writeDb(db) {
  if (pool) {
    await pool.query("UPDATE app_state SET data = $1::jsonb WHERE id = 1", [JSON.stringify(db)]);
    return;
  }
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}

module.exports = { initDb, readDb, writeDb };
