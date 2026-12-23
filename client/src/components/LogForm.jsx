import { useEffect, useState } from 'react';
import {
  durationFromTimes,
  formatDateTitle,
  formatDuration,
  isNightShift,
  nightMinutesFromTimes,
} from '../utils';

export default function LogForm({
  date,
  initial,
  shiftNormHours = 8,
  onSave,
  onDelete,
  onClose,
  saving,
}) {
  const [startTime, setStartTime] = useState(initial?.startTime || '08:00');
  const [endTime, setEndTime] = useState(initial?.endTime || '20:00');
  const [error, setError] = useState('');

  useEffect(() => {
    setStartTime(initial?.startTime || '08:00');
    setEndTime(initial?.endTime || '20:00');
    setError('');
  }, [date, initial]);

  const minutes = durationFromTimes(startTime, endTime);
  const overnight = Boolean(minutes && endTime < startTime);
  const nightShift = Boolean(minutes && isNightShift(startTime));
  const shiftMinutes = nightShift
    ? nightMinutesFromTimes(startTime, endTime)
    : minutes;
  const overtimeMinutes = minutes
    ? Math.max(0, minutes - Math.round(Number(shiftNormHours) * 60))
    : 0;
  const nightPreset = startTime === '20:00' && endTime === '08:00';

  function applyNightShift() {
    setStartTime('20:00');
    setEndTime('08:00');
    setError('');
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!minutes) {
      setError('Початок і кінець зміни не можуть збігатися');
      return;
    }
    setError('');
    try {
      await onSave({ date, startTime, endTime });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-0 sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Закрити"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />
      <form
        onSubmit={handleSave}
        className="relative z-10 w-full max-w-md overflow-hidden rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{formatDateTitle(date)}</h2>
            <p className="text-sm text-[var(--muted)]">Логування робочого часу</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 min-w-10 rounded-lg text-[var(--muted)] hover:bg-[var(--bg)]"
          >
            ✕
          </button>
        </div>

        <label className="mb-3 block min-w-0">
          <span className="mb-1 block text-sm font-medium">Початок роботи</span>
          <div className="relative min-w-0">
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
              className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] py-2 pl-3 pr-10"
            />
            <ClockIcon />
          </div>
        </label>

        <label className="mb-3 block min-w-0">
          <span className="mb-1 block text-sm font-medium">Закінчення роботи</span>
          <div className="relative min-w-0">
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
              className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] py-2 pl-3 pr-10"
            />
            <ClockIcon />
          </div>
        </label>

        <button
          type="button"
          onClick={applyNightShift}
          aria-pressed={nightPreset}
          className={`mb-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium transition ${
            nightPreset
              ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
              : 'border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-indigo-200 hover:bg-indigo-50'
          }`}
        >
          <MoonIcon />
          Нічна зміна 20:00–08:00
        </button>

        {overnight && (
          <p className="mb-2 text-sm text-[var(--muted)]">
            Зміна переходить через північ і записується на цю дату.
          </p>
        )}
        {nightShift && (
          <p className="mb-2 text-sm text-[var(--muted)]">
            Нічна зміна: початок з 20:00, застосовується нічний коефіцієнт.
          </p>
        )}
        <p className="mb-1 text-sm text-[var(--muted)]">
          Тривалість:{' '}
          <span className="font-medium text-[var(--ink)]">
            {minutes ? formatDuration(minutes) : '—'}
          </span>
        </p>
        <p className="mb-1 text-sm text-[var(--muted)]">
          {nightShift ? 'Нічні години:' : 'Денні години:'}{' '}
          <span className="font-medium text-[var(--ink)]">
            {minutes ? formatDuration(shiftMinutes) : '—'}
          </span>
        </p>
        <p className="mb-4 text-sm text-[var(--muted)]">
          Понаднормово:{' '}
          <span className="font-medium text-[var(--ink)]">
            {minutes ? formatDuration(overtimeMinutes) : '—'}
          </span>
        </p>

        {error && (
          <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="submit"
            disabled={saving}
            className="min-h-12 flex-1 rounded-xl bg-[var(--accent)] px-4 font-medium text-white disabled:opacity-60"
          >
            Зберегти
          </button>
          {initial && (
            <button
              type="button"
              disabled={saving}
              onClick={() => onDelete(date)}
              className="min-h-12 rounded-xl border border-red-200 bg-white px-4 font-medium text-[var(--danger)] disabled:opacity-60"
            >
              Видалити
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function MoonIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M15.2 3.6A8.4 8.4 0 1 0 20.4 14 6.7 6.7 0 0 1 15.2 3.6Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M17.6 6.1h.01M19.3 8.4h.01"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted)]"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M12 8v4.2l2.6 1.6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
