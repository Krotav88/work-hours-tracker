import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { publicUser } from '../db/index.js';
import { requireAuth, requireAdmin, requirePasswordChanged } from '../middleware/auth.js';

export function adminRoutes(db) {
  const router = Router();

  router.use(requireAuth(db), requirePasswordChanged, requireAdmin);

  router.get('/users', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT id, login, role, must_change_password, default_hourly_rate
         FROM users
         ORDER BY id ASC`
      )
      .all();

    return res.json({ users: rows.map(publicUser) });
  });

  router.post('/users', (req, res) => {
    const { login, temporaryPassword, defaultHourlyRate = 0 } = req.body || {};

    const trimmedLogin = String(login || '').trim();
    if (!trimmedLogin) {
      return res.status(400).json({ error: 'Вкажіть логін' });
    }
    if (!temporaryPassword || String(temporaryPassword).length < 6) {
      return res.status(400).json({
        error: 'Тимчасовий пароль має містити щонайменше 6 символів',
      });
    }

    const rate = Number(defaultHourlyRate);
    if (!Number.isFinite(rate) || rate < 0) {
      return res.status(400).json({ error: 'Невірна ставка за замовчуванням' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE login = ?').get(trimmedLogin);
    if (existing) {
      return res.status(409).json({ error: 'Користувач з таким логіном уже існує' });
    }

    const passwordHash = bcrypt.hashSync(temporaryPassword, 10);
    const result = db
      .prepare(
        `INSERT INTO users (login, password_hash, role, must_change_password, default_hourly_rate)
         VALUES (?, ?, 'user', 1, ?)`
      )
      .run(trimmedLogin, passwordHash, rate);

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json({ user: publicUser(row) });
  });

  return router;
}
