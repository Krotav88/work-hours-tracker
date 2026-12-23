import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import Calendar from '../components/Calendar';
import Layout from '../components/Layout';
import LogForm from '../components/LogForm';
import {
  formatMoney,
  monthKey,
  monthLabel,
  shiftMonth,
} from '../utils';

export default function Dashboard() {
  const [month, setMonth] = useState(() => monthKey());
  const [data, setData] = useState(null);
  const [rateInput, setRateInput] = useState('');
  const [normInput, setNormInput] = useState('8');
  const [overtimeRateInput, setOvertimeRateInput] = useState('0');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDate, setSelectedDate] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const next = await api(`/api/month/${month}`);
      setData(next);
      setRateInput(String(next.hourlyRate ?? 0));
      setNormInput(String(next.shiftNormHours ?? 8));
      setOvertimeRateInput(String(next.overtimeRate ?? 0));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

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
    setError('');
    try {
      await api('/api/settings/rate', {
        method: 'POST',
        body: JSON.stringify({ month, hourlyRate, shiftNormHours, overtimeRate }),
      });
      await load();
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
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const selectedLog = selectedDate ? logsByDate[selectedDate] : null;
  const overtime = data?.totals?.overtime;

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
            <div>
              <p className="text-sm text-[var(--muted)]">Загальна кількість годин</p>
              <p className="text-lg font-semibold">
                {data?.totals?.label || '0 год 00 хв'}
                <span className="ml-2 text-sm font-normal text-[var(--muted)]">
                  ({Number(data?.totals?.decimal || 0).toFixed(2)} год)
                </span>
              </p>
            </div>

            <div>
              <p className="text-sm text-[var(--muted)]">Понаднормово</p>
              <p className="text-lg font-semibold">
                {overtime?.label || '0 год 00 хв'}
                <span className="ml-2 text-sm font-normal text-[var(--muted)]">
                  ({Number(overtime?.decimal || 0).toFixed(2)} год)
                </span>
              </p>
            </div>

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
            </div>
          </div>
        )}

        {error && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">{error}</p>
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
