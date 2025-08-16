const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const app = express();
const port = 3000;

// --- PostgreSQL Connection ---
// IMPORTANT: Configure these environment variables for your database
const pool = new Pool({
  user: process.env.PGUSER || 'postgres',
  host: process.env.PGHOST || 'localhost',
  database: process.env.PGDATABASE || 'xmaildb',
  password: process.env.PGPASSWORD || 'password',
  port: process.env.PGPORT || 5432,
});

// --- Database Initialization ---
async function initializeDatabase() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        text VARCHAR(255) NOT NULL,
        timestamp TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log('Database initialized (table "messages" is ready).');
  } catch (err) {
    console.error('Error initializing database', err);
  } finally {
    client.release();
  }
}

app.use(cors());
app.use(express.json());

// --- API Endpoints ---

app.get('/messages', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM messages ORDER BY timestamp DESC');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  } 
});

app.post('/messages', async (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).send('Message text cannot be empty.');
  }

  try {
    const result = await pool.query(
      'INSERT INTO messages (text) VALUES ($1) RETURNING *',
      [text]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// --- Server Start ---
app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}`);
  initializeDatabase();
});
