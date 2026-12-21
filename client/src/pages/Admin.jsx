import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import Layout from '../components/Layout';

export default function Admin() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [login, setLogin] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [defaultHourlyRate, setDefaultHourlyRate] = useState('0');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPassword, setResetPassword] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api('/api/admin/users');
      setUsers(data.users);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') load();
  }, [user, load]);

  if (user?.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await api('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          login: login.trim(),
          temporaryPassword,
          defaultHourlyRate: Number(defaultHourlyRate) || 0,
        }),
      });
      setLogin('');
      setTemporaryPassword('');
      setDefaultHourlyRate('0');
      setSuccess('Користувача створено');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    if (!resetTarget) return;
    setError('');
    setSuccess('');
    setBusyId(resetTarget.id);
    try {
      await api(`/api/admin/users/${resetTarget.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ temporaryPassword: resetPassword }),
      });
      setSuccess(`Пароль для «${resetTarget.login}» скинуто. Потрібна зміна при наступному вході.`);
      setResetTarget(null);
      setResetPassword('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(target) {
    if (target.id === user.id) return;
    const ok = window.confirm(
      `Видалити користувача «${target.login}» разом із усіма записами часу?`
    );
    if (!ok) return;

    setError('');
    setSuccess('');
    setBusyId(target.id);
    try {
      await api(`/api/admin/users/${target.id}`, { method: 'DELETE' });
      setSuccess(`Користувача «${target.login}» видалено`);
      if (resetTarget?.id === target.id) {
        setResetTarget(null);
        setResetPassword('');
      }
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Layout>
      <section className="mb-4 rounded-2xl border border-[var(--line)] bg-white p-4 shadow-sm">
        <h1 className="text-xl font-semibold">Адмін-панель</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Створення облікових записів, скидання пароля та видалення користувачів
        </p>

        <form onSubmit={handleCreate} className="mt-4 space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Логін</span>
            <input
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              required
              className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Тимчасовий пароль</span>
            <input
              type="text"
              value={temporaryPassword}
              onChange={(e) => setTemporaryPassword(e.target.value)}
              required
              minLength={6}
              className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Ставка за замовчуванням (грн)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={defaultHourlyRate}
              onChange={(e) => setDefaultHourlyRate(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
            />
          </label>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">{error}</p>
          )}
          {success && (
            <p className="rounded-lg bg-teal-50 px-3 py-2 text-sm text-[var(--accent)]">{success}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-12 w-full rounded-xl bg-[var(--accent)] font-medium text-white disabled:opacity-60"
          >
            Створити користувача
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-[var(--line)] bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-base font-semibold">Користувачі</h2>
        {loading ? (
          <p className="text-sm text-[var(--muted)]">Завантаження…</p>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {users.map((u) => (
              <li key={u.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">{u.login}</p>
                  <p className="text-sm text-[var(--muted)]">
                    {u.role === 'admin' ? 'Адміністратор' : 'Користувач'}
                    {u.mustChangePassword ? ' · потрібна зміна пароля' : ''}
                    {' · '}
                    {u.defaultHourlyRate} грн/год
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === u.id}
                    onClick={() => {
                      setError('');
                      setSuccess('');
                      setResetTarget(u);
                      setResetPassword('');
                    }}
                    className="min-h-11 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm font-medium disabled:opacity-60"
                  >
                    Скинути пароль
                  </button>
                  <button
                    type="button"
                    disabled={busyId === u.id || u.id === user.id}
                    onClick={() => handleDelete(u)}
                    className="min-h-11 rounded-xl border border-red-200 bg-white px-3 text-sm font-medium text-[var(--danger)] disabled:opacity-40"
                    title={u.id === user.id ? 'Не можна видалити себе' : undefined}
                  >
                    Видалити
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {resetTarget && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-0 sm:items-center sm:p-4">
          <button
            type="button"
            aria-label="Закрити"
            className="absolute inset-0 cursor-default"
            onClick={() => {
              setResetTarget(null);
              setResetPassword('');
            }}
          />
          <form
            onSubmit={handleResetPassword}
            className="relative z-10 w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
          >
            <h3 className="text-lg font-semibold">Скидання пароля</h3>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Користувач <span className="font-medium text-[var(--ink)]">{resetTarget.login}</span> отримає
              тимчасовий пароль і муситиме змінити його при наступному вході.
            </p>
            <label className="mt-4 block">
              <span className="mb-1 block text-sm font-medium">Новий тимчасовий пароль</span>
              <input
                type="text"
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                required
                minLength={6}
                autoFocus
                className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
              />
            </label>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="submit"
                disabled={busyId === resetTarget.id}
                className="min-h-12 flex-1 rounded-xl bg-[var(--accent)] font-medium text-white disabled:opacity-60"
              >
                Скинути
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetTarget(null);
                  setResetPassword('');
                }}
                className="min-h-12 rounded-xl border border-[var(--line)] bg-white px-4 font-medium"
              >
                Скасувати
              </button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}
