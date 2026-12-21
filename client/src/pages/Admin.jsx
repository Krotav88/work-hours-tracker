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

  return (
    <Layout>
      <section className="mb-4 rounded-2xl border border-[var(--line)] bg-white p-4 shadow-sm">
        <h1 className="text-xl font-semibold">Адмін-панель</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Створення облікових записів з тимчасовим паролем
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
              <li key={u.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{u.login}</p>
                  <p className="text-sm text-[var(--muted)]">
                    {u.role === 'admin' ? 'Адміністратор' : 'Користувач'}
                    {u.mustChangePassword ? ' · потрібна зміна пароля' : ''}
                  </p>
                </div>
                <span className="text-sm text-[var(--muted)]">
                  {u.defaultHourlyRate} грн/год
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Layout>
  );
}
