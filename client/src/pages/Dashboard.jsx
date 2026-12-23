import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import Calendar from '../components/Calendar';
import Layout from '../components/Layout';
import LogForm from '../components/LogForm';
import {
  formatMoney,
  monthEnd,
  monthKey,
  monthLabel,
  monthStart,
  shiftMonth,
} from '../utils';

export default function Dashboard() {
  const [month, setMonth] = useState(() => monthKey());
  const [data, setData] = useState(null);
  const [rateInput, setRateInput] = useState('');
  const [normInput, setNormInput] = useState('8');
  const [overtimeRateInput, setOvertimeRateInput] = useState('0');
  const [nightRateInput, setNightRateInput] = useState('0');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDate, setSelectedDate] = useState(null);
  const [saving, setSaving] = useState(false);
  const [fromDate, setFromDate] = useState(() => monthStart(monthKey()));
  const [toDate, setToDate] = useState(() => monthEnd(monthKey()));
  const [range, setRange] = useState(null);
  const [rangeError, setRangeError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const next = await api(`/api/month/${month}`);
      setData(next);
      setRateInput(String(next.hourlyRate ?? 0));
      setNormInput(String(next.shiftNormHours ?? 8));
      setOvertimeRateInput(String(next.overtimeRate ?? 0));
      setNightRateInput(String(next.nightRate ?? 0));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [month]);

  const loadRange = useCallback(async () => {
    if (!fromDate || !toDate) return;
    if (fromDate > toDate) {
      setRangeError('Дата «від» має бути не пізніше дати «до»');
      return;
    }
    setRangeError('');
    try {
      const next = await api(`/api/range/${fromDate}/${toDate}`);
      setRange(next);
    } catch (err) {
      setRangeError(err.message);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadRange();
  }, [loadRange]);

  const logsByDate = useMemo(() => {
    const map = {};
    for (const log of data?.logs || []) {
      map[log.workDate] = log;
    }
    return map;
  }, [data]);

  async function saveSettings() {
    const hourlyRate = Number(rateInput);
    const shiftNormHours = Number(normInput);
    const overtimeRate = Number(overtimeRateInput);
    const nightRate = Number(nightRateInput);
    if (!Number.isFinite(hourlyRate) || hourlyRate < 0) {
      setError('Невірна вартість години');
      return;
    }
    if (!Number.isFinite(shiftNormHours) || shiftNormHours <= 0 || shiftNormHours > 24) {
      setError('Норма годин у зміну має бути від 0.25 до 24');
      return;
    }
    if (!Number.isFinite(overtimeRate) || overtimeRate < 0) {
      setError('Невірна доплата за понаднормові');
      return;
    }
    if (!Number.isFinite(nightRate) || nightRate < 0) {
      setError('Невірна доплата за нічну зміну');
      return;
    }
    setError('');
    try {
      await api('/api/settings/rate', {
        method: 'POST',
        body: JSON.stringify({ month, hourlyRate, shiftNormHours, overtimeRate, nightRate }),
      });
      await load();
      await loadRange();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveLog(payload) {
    setSaving(true);
    try {
      await api('/api/logs', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSelectedDate(null);
      await load();
      await loadRange();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteLog(date) {
    setSaving(true);
    try {
      await api(`/api/logs/${date}`, { method: 'DELETE' });
      setSelectedDate(null);
      await load();
      await loadRange();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const selectedLog = selectedDate ? logsByDate[selectedDate] : null;

  return (
    <Layout>
      <section className="mb-4 rounded-2xl border border-[var(--line)] bg-white p-4 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
            className="min-h-11 min-w-11 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-lg"
            aria-label="Попередній місяць"
          >
            ‹
          </button>
          <h1 className="text-center text-xl font-semibold">{monthLabel(month)}</h1>
          <button
            type="button"
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
            className="min-h-11 min-w-11 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-lg"
            aria-label="Наступний місяць"
          >
            ›
          </button>
        </div>

        {loading && !data ? (
          <p className="text-sm text-[var(--muted)]">Завантаження…</p>
        ) : (
          <div className="space-y-4">
            <HoursBreakdown totals={data?.totals} totalLabel="Загальна кількість годин" />

            <label className="block">
              <span className="mb-1 block text-sm font-medium">Вартість години (грн)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                onBlur={saveSettings}
                className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-sm font-medium">Норма годин у зміну</span>
              <input
                type="number"
                min="0.25"
                max="24"
                step="0.25"
                value={normInput}
                onChange={(e) => setNormInput(e.target.value)}
                onBlur={saveSettings}
                className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-sm font-medium">Доплата за понаднормові (грн/год)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={overtimeRateInput}
                onChange={(e) => setOvertimeRateInput(e.target.value)}
                onBlur={saveSettings}
                className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-sm font-medium">Доплата за нічну зміну (грн/год)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={nightRateInput}
                onChange={(e) => setNightRateInput(e.target.value)}
                onBlur={saveSettings}
                className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
              />
            </label>

            <button
              type="button"
              onClick={saveSettings}
              className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-medium"
            >
              Зберегти налаштування
            </button>

            <div>
              <p className="text-sm text-[var(--muted)]">Заробіток за місяць</p>
              <p className="text-3xl font-bold tracking-tight text-[var(--accent)]">
                {formatMoney(data?.totals?.earnings || 0)} грн
              </p>
              {(data?.totals?.overtimePay || 0) > 0 && (
                <p className="mt-1 text-sm text-[var(--muted)]">
                  з них доплата за понаднормові: {formatMoney(data.totals.overtimePay)} грн
                </p>
              )}
              {(data?.totals?.nightPay || 0) > 0 && (
                <p className="mt-1 text-sm text-[var(--muted)]">
                  з них доплата за нічні години: {formatMoney(data.totals.nightPay)} грн
                </p>
              )}
            </div>
          </div>
        )}

        {error && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">{error}</p>
        )}
      </section>

      <section className="mb-4 rounded-2xl border border-[var(--line)] bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-base font-semibold">Підсумок за період</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block min-w-0">
            <span className="mb-1 block text-sm font-medium">Від</span>
            <div className="relative min-w-0">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] py-2 pl-3 pr-10"
              />
              <CalendarIcon />
            </div>
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-sm font-medium">До</span>
            <div className="relative min-w-0">
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] py-2 pl-3 pr-10"
              />
              <CalendarIcon />
            </div>
          </label>
        </div>

        {rangeError ? (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">{rangeError}</p>
        ) : !range ? (
          <p className="mt-4 text-sm text-[var(--muted)]">Завантаження…</p>
        ) : (
          <div className="mt-4 space-y-3">
            <HoursBreakdown totals={range?.totals} totalLabel="Години за період" />
            <div>
              <p className="text-sm text-[var(--muted)]">Заробіток за період</p>
              <p className="text-3xl font-bold tracking-tight text-[var(--accent)]">
                {formatMoney(range?.totals?.earnings || 0)} грн
              </p>
            </div>
          </div>
        )}
      </section>

      <Calendar
        month={month}
        logsByDate={logsByDate}
        onSelectDate={setSelectedDate}
      />

      {selectedDate && (
        <LogForm
          date={selectedDate}
          initial={selectedLog}
          shiftNormHours={Number(data?.shiftNormHours ?? 8)}
          onSave={handleSaveLog}
          onDelete={handleDeleteLog}
          onClose={() => setSelectedDate(null)}
          saving={saving}
        />
      )}
    </Layout>
  );
}

function HoursBreakdown({ totals, totalLabel }) {
  const rows = [
    { label: totalLabel, parts: totals },
    { label: 'Денні години', parts: totals?.day },
    { label: 'Понаднормові', parts: totals?.overtime },
    { label: 'Нічні години (початок з 20:00)', parts: totals?.night },
  ];

  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.label}>
          <p className="text-sm text-[var(--muted)]">{row.label}</p>
          <p className="text-lg font-semibold">
            {row.parts?.label || '0 год 00 хв'}
            <span className="ml-2 text-sm font-normal text-[var(--muted)]">
              ({Number(row.parts?.decimal || 0).toFixed(2)} год)
            </span>
          </p>
        </div>
      ))}
    </div>
  );
}

function CalendarIcon() {
  return (
    <svg
      className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted)]"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect x="3.75" y="5.25" width="16.5" height="15" rx="2.25" stroke="currentColor" strokeWidth="1.75" />
      <path d="M3.75 9.75h16.5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M8 3.75v3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M16 3.75v3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}
