import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { publicUser } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

export function authRoutes(db) {
  const router = Router();

  router.post('/login', (req, res) => {
    const { login, password } = req.body || {};

    if (!login || !password) {
      return res.status(400).json({ error: 'Вкажіть логін і пароль' });
    }

    const row = db.prepare('SELECT * FROM users WHERE login = ?').get(String(login).trim());
    if (!row || !bcrypt.compareSync(password, row.password_hash)) {
      return res.status(401).json({ error: 'Невірний логін або пароль' });
    }

    const user = publicUser(row);
    const token = jwt.sign(
      { sub: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.json({ token, user });
  });

  router.get('/me', requireAuth(db), (req, res) => {
    return res.json({ user: req.user });
  });

  router.post('/change-password', requireAuth(db), (req, res) => {
    const { currentPassword, newPassword } = req.body || {};

    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'Новий пароль має містити щонайменше 6 символів' });
    }

    if (!req.user.mustChangePassword) {
      if (!currentPassword || !bcrypt.compareSync(currentPassword, req.userRow.password_hash)) {
        return res.status(400).json({ error: 'Поточний пароль невірний' });
      }
    } else if (currentPassword) {
      if (!bcrypt.compareSync(currentPassword, req.userRow.password_hash)) {
        return res.status(400).json({ error: 'Поточний пароль невірний' });
      }
    }

    if (bcrypt.compareSync(newPassword, req.userRow.password_hash)) {
      return res.status(400).json({ error: 'Новий пароль має відрізнятися від поточного' });
    }

    const passwordHash = bcrypt.hashSync(newPassword, 10);
    db.prepare(
      'UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?'
    ).run(passwordHash, req.user.id);

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    return res.json({ user: publicUser(updated) });
  });

  return router;
}
