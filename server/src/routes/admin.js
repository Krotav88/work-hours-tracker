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

  router.post('/users/:id/reset-password', (req, res) => {
    const userId = Number(req.params.id);
    const { temporaryPassword } = req.body || {};

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ error: 'Невірний id користувача' });
    }
    if (!temporaryPassword || String(temporaryPassword).length < 6) {
      return res.status(400).json({
        error: 'Тимчасовий пароль має містити щонайменше 6 символів',
      });
    }

    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!target) {
      return res.status(404).json({ error: 'Користувача не знайдено' });
    }

    const passwordHash = bcrypt.hashSync(temporaryPassword, 10);
    db.prepare(
      'UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?'
    ).run(passwordHash, userId);

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    return res.json({ user: publicUser(row) });
  });

  router.delete('/users/:id', (req, res) => {
    const userId = Number(req.params.id);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ error: 'Невірний id користувача' });
    }
    if (userId === req.user.id) {
      return res.status(400).json({ error: 'Не можна видалити власний обліковий запис' });
    }

    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!target) {
      return res.status(404).json({ error: 'Користувача не знайдено' });
    }

    const remove = db.transaction((id) => {
      db.prepare('DELETE FROM work_logs WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM monthly_settings WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM users WHERE id = ?').run(id);
    });
    remove(userId);

    return res.json({ ok: true });
  });

  return router;
}
