import { Router } from 'express';
import { requireAuth, requirePasswordChanged } from '../middleware/auth.js';
import {
  durationMinutes,
  formatHoursParts,
  isValidDate,
  isValidMonth,
  isValidTime,
} from '../utils/time.js';

export function logsRoutes(db) {
  const router = Router();

  router.use(requireAuth(db), requirePasswordChanged);

  router.get('/month/:month', (req, res) => {
    const { month } = req.params;
    if (!isValidMonth(month)) {
      return res.status(400).json({ error: 'Невірний формат місяця (YYYY-MM)' });
    }

    const logs = db
      .prepare(
        `SELECT id, work_date AS workDate, start_time AS startTime, end_time AS endTime,
                duration_minutes AS durationMinutes
         FROM work_logs
         WHERE user_id = ? AND work_date LIKE ?
         ORDER BY work_date ASC`
      )
      .all(req.user.id, `${month}-%`);

    const settings = db
      .prepare(
        'SELECT hourly_rate AS hourlyRate FROM monthly_settings WHERE user_id = ? AND month = ?'
      )
      .get(req.user.id, month);

    const hourlyRate =
      settings?.hourlyRate ?? req.user.defaultHourlyRate ?? 0;

    const totalMinutes = logs.reduce((sum, log) => sum + log.durationMinutes, 0);
    const totals = formatHoursParts(totalMinutes);
    const earnings = Number((totals.decimal * hourlyRate).toFixed(2));

    return res.json({
      month,
      hourlyRate,
      logs,
      totals: {
        ...totals,
        earnings,
      },
    });
  });

  router.post('/logs', (req, res) => {
    const { date, startTime, endTime } = req.body || {};

    if (!isValidDate(date)) {
      return res.status(400).json({ error: 'Невірна дата (YYYY-MM-DD)' });
    }
    if (!isValidTime(startTime) || !isValidTime(endTime)) {
      return res.status(400).json({ error: 'Невірний формат часу (HH:MM)' });
    }

    const minutes = durationMinutes(startTime, endTime);
    if (minutes <= 0) {
      return res.status(400).json({
        error: 'Час закінчення має бути пізніше часу початку',
      });
    }

    db.prepare(
      `INSERT INTO work_logs (user_id, work_date, start_time, end_time, duration_minutes)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, work_date) DO UPDATE SET
         start_time = excluded.start_time,
         end_time = excluded.end_time,
         duration_minutes = excluded.duration_minutes`
    ).run(req.user.id, date, startTime, endTime, minutes);

    const log = db
      .prepare(
        `SELECT id, work_date AS workDate, start_time AS startTime, end_time AS endTime,
                duration_minutes AS durationMinutes
         FROM work_logs WHERE user_id = ? AND work_date = ?`
      )
      .get(req.user.id, date);

    return res.json({ log, duration: formatHoursParts(minutes) });
  });

  router.delete('/logs/:date', (req, res) => {
    const { date } = req.params;
    if (!isValidDate(date)) {
      return res.status(400).json({ error: 'Невірна дата (YYYY-MM-DD)' });
    }

    const result = db
      .prepare('DELETE FROM work_logs WHERE user_id = ? AND work_date = ?')
      .run(req.user.id, date);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Запис не знайдено' });
    }

    return res.json({ ok: true });
  });

  router.post('/settings/rate', (req, res) => {
    const { month, hourlyRate } = req.body || {};

    if (!isValidMonth(month)) {
      return res.status(400).json({ error: 'Невірний формат місяця (YYYY-MM)' });
    }

    const rate = Number(hourlyRate);
    if (!Number.isFinite(rate) || rate < 0) {
      return res.status(400).json({ error: 'Невірна вартість години' });
    }

    db.prepare(
      `INSERT INTO monthly_settings (user_id, month, hourly_rate)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id, month) DO UPDATE SET hourly_rate = excluded.hourly_rate`
    ).run(req.user.id, month, rate);

    return res.json({ month, hourlyRate: rate });
  });

  return router;
}
