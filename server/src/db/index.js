import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initSchema } from './schema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createDb() {
  const dbPath = process.env.DATABASE_PATH || './data/app.db';
  const absolutePath = path.isAbsolute(dbPath)
    ? dbPath
    : path.resolve(path.join(__dirname, '../..'), dbPath);

  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });

  const db = new Database(absolutePath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  initSchema(db);
  seedAdmin(db);

  return db;
}

function seedAdmin(db) {
  const login = process.env.ADMIN_LOGIN || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'admin123';

  const existing = db.prepare('SELECT id FROM users WHERE login = ?').get(login);
  if (existing) return;

  const passwordHash = bcrypt.hashSync(password, 10);
  db.prepare(
    `INSERT INTO users (login, password_hash, role, must_change_password, default_hourly_rate)
     VALUES (?, ?, 'admin', 0, 0)`
  ).run(login, passwordHash);

  console.log(`Seeded admin user: ${login}`);
}

export function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    login: row.login,
    role: row.role,
    mustChangePassword: Boolean(row.must_change_password),
    defaultHourlyRate: row.default_hourly_rate,
  };
}
