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
  const passwordHash = bcrypt.hashSync(password, 10);

  const existing = db.prepare('SELECT * FROM users WHERE login = ?').get(login);

  if (!existing) {
    db.prepare(
      `INSERT INTO users (login, password_hash, role, must_change_password, default_hourly_rate)
       VALUES (?, ?, 'admin', 0, 0)`
    ).run(login, passwordHash);
    console.log(`Seeded admin user: ${login}`);
    return;
  }

  // Keep bootstrap admin password in sync with server/.env
  if (!bcrypt.compareSync(password, existing.password_hash)) {
    db.prepare(
      'UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?'
    ).run(passwordHash, existing.id);
    console.log(`Updated admin password from .env for: ${login}`);
  }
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
