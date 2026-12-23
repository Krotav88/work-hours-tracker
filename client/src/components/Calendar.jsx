import { buildCalendarDays, formatCompactHours, todayKey } from '../utils';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

export default function Calendar({ month, logsByDate, onSelectDate }) {
  const cells = buildCalendarDays(month);
  const today = todayKey();

  return (
    <section className="rounded-2xl border border-[var(--line)] bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-base font-semibold">Календар</h2>
      <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs font-medium text-[var(--muted)]">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="min-h-16" />;
          }

          const log = logsByDate[cell.date];
          const isToday = cell.date === today;
          const isNight = Boolean(log?.nightMinutes > 0);
          const overtimeMinutes = log?.overtimeMinutes || 0;
          const regularMinutes = log ? Math.max(0, log.durationMinutes - overtimeMinutes) : 0;

          return (
            <button
              key={cell.date}
              type="button"
              onClick={() => onSelectDate(cell.date)}
              className={`min-h-16 rounded-xl border p-1.5 text-left transition ${
                log
                  ? isNight
                    ? 'border-indigo-200 bg-indigo-50'
                    : 'border-teal-200 bg-[var(--accent-soft)]'
                  : 'border-transparent bg-[var(--bg)] hover:border-[var(--line)]'
              } ${isToday ? 'ring-2 ring-[var(--today)]' : ''}`}
            >
              <span className="flex items-center justify-between gap-1">
                <span className="text-sm font-semibold">{cell.day}</span>
                {log && (isNight ? <MoonIcon /> : <SunIcon />)}
              </span>
              {log && (
                <span
                  className={`mt-1 block text-[11px] font-medium leading-tight sm:text-xs ${
                    isNight ? 'text-indigo-800' : 'text-[var(--accent)]'
                  }`}
                >
                  {formatCompactHours(regularMinutes)}
                  {overtimeMinutes > 0 && (
                    <span className="text-amber-700"> + {formatCompactHours(overtimeMinutes)}</span>
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function SunIcon() {
  return (
    <svg className="h-3.5 w-3.5 shrink-0 text-amber-500" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M12 3.5v1.6M12 18.9v1.6M3.5 12h1.6M18.9 12h1.6M6.1 6.1l1.1 1.1M16.8 16.8l1.1 1.1M17.9 6.1l-1.1 1.1M7.2 16.8l-1.1 1.1"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg className="h-3.5 w-3.5 shrink-0 text-indigo-600" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M15.2 3.6A8.4 8.4 0 1 0 20.4 14 6.7 6.7 0 0 1 15.2 3.6Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}
