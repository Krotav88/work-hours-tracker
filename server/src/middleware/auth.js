import jwt from 'jsonwebtoken';
import { publicUser } from '../db/index.js';

export function requireAuth(db) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ error: 'Потрібна авторизація' });
    }

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
      if (!row) {
        return res.status(401).json({ error: 'Користувача не знайдено' });
      }
      req.user = publicUser(row);
      req.userRow = row;
      next();
    } catch {
      return res.status(401).json({ error: 'Недійсний або прострочений токен' });
    }
  };
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ лише для адміністратора' });
  }
  next();
}

export function requirePasswordChanged(req, res, next) {
  if (req.user?.mustChangePassword) {
    return res.status(403).json({
      error: 'Спочатку змініть тимчасовий пароль',
      code: 'MUST_CHANGE_PASSWORD',
    });
  }
  next();
}
