import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import pg from 'pg';

const { Pool } = pg;

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.resolve(__dirname, '../dist');
const origenes = process.env.CORS_ORIGIN?.split(',')
  .map((origen) => origen.trim())
  .filter(Boolean);

const opcionesCors = {
  origin: (origin, callback) => {
    // Sin cabecera Origin (curl, health checks, mismo origen): permitir.
    if (!origin) return callback(null, true);
    // Si no se configuró CORS_ORIGIN, permitir cualquier origen.
    if (!origenes?.length) return callback(null, true);
    // Orígenes configurados explícitamente.
    if (origenes.includes(origin)) return callback(null, true);
    // Permitir despliegues de Vercel y desarrollo local aunque falte la env.
    if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
      return callback(null, true);
    }
    if (/^http:\/\/localhost:\d+$/i.test(origin)) return callback(null, true);
    return callback(null, false);
  },
};

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 10000,
});

app.use(cors(opcionesCors));
app.use(express.json());

async function crearTabla() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS registros (
      id BIGSERIAL PRIMARY KEY,
      nombre VARCHAR(100) NOT NULL,
      apellido VARCHAR(100) NOT NULL,
      clase VARCHAR(50) NOT NULL,
      jugador VARCHAR(50) NOT NULL,
      creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

let tablaLista;

function prepararTabla() {
  if (!tablaLista) {
    tablaLista = crearTabla().catch((error) => {
      tablaLista = undefined;
      throw error;
    });
  }
  return tablaLista;
}

app.get('/api/health', async (_req, res) => {
  try {
    await prepararTabla();
    await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false });
  }
});

app.get('/api/registros', async (_req, res) => {
  try {
    await prepararTabla();
    const { rows } = await pool.query(
      'SELECT id, nombre, apellido, clase, jugador, creado_en FROM registros ORDER BY id DESC'
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/registros', async (req, res) => {
  const datos = {
    nombre: String(req.body?.nombre ?? '').trim(),
    apellido: String(req.body?.apellido ?? '').trim(),
    clase: String(req.body?.clase ?? '').trim(),
    jugador: String(req.body?.jugador ?? '').trim(),
  };

  if (Object.values(datos).some((valor) => !valor)) {
    return res.status(400).json({ error: 'Todos los campos son obligatorios' });
  }

  try {
    await prepararTabla();
    const { rows } = await pool.query(
      'INSERT INTO registros (nombre, apellido, clase, jugador) VALUES ($1, $2, $3, $4) RETURNING id, nombre, apellido, clase, jugador, creado_en',
      [datos.nombre, datos.apellido, datos.clase, datos.jugador]
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

export default app;
