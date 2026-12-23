import { buildCalendarDays, formatDuration, todayKey } from '../utils';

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

          return (
            <button
              key={cell.date}
              type="button"
              onClick={() => onSelectDate(cell.date)}
              className={`min-h-20 rounded-xl border p-1.5 text-left transition ${
                log
                  ? 'border-teal-200 bg-[var(--accent-soft)]'
                  : 'border-transparent bg-[var(--bg)] hover:border-[var(--line)]'
              } ${isToday ? 'ring-2 ring-[var(--today)]' : ''}`}
            >
              <span className="block text-sm font-semibold">{cell.day}</span>
              {log && (
                <span className="mt-1 block text-[10px] leading-tight text-[var(--accent)] sm:text-xs">
                  {formatDuration(log.durationMinutes)}
                  {log.overtimeMinutes > 0 && (
                    <span className="mt-0.5 block text-amber-700">
                      +{formatDuration(log.overtimeMinutes)}
                    </span>
                  )}
                  {log.nightMinutes > 0 && (
                    <span className="mt-0.5 block text-[var(--muted)]">
                      ніч {formatDuration(log.nightMinutes)}
                    </span>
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
