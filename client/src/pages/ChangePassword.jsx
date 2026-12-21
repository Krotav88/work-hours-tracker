import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';

export default function ChangePassword() {
  const { user, loading, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && !user) return <Navigate to="/login" replace />;
  if (!loading && user && !user.mustChangePassword) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('Новий пароль має містити щонайменше 6 символів');
      return;
    }
    if (newPassword !== confirm) {
      setError('Паролі не збігаються');
      return;
    }

    setSubmitting(true);
    try {
      const data = await api('/api/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      updateUser(data.user);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="rounded-2xl border border-[var(--line)] bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold">Зміна пароля</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          При першому вході потрібно задати новий пароль. До основного функціоналу доступу немає,
          поки пароль не змінено.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Поточний (тимчасовий) пароль</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Новий пароль</span>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={6}
              className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Підтвердження</span>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={6}
              className="min-h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
            />
          </label>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-12 w-full rounded-xl bg-[var(--accent)] font-medium text-white disabled:opacity-60"
          >
            Зберегти пароль
          </button>
          <button
            type="button"
            onClick={logout}
            className="min-h-11 w-full rounded-xl border border-[var(--line)] bg-white text-sm font-medium"
          >
            Вийти
          </button>
        </form>
      </div>
    </div>
  );
}
