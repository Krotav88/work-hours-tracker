import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../auth';

export default function Layout({ children }) {
  const { user, logout } = useAuth();

  return (
    <div className="mx-auto min-h-screen w-full max-w-3xl px-4 pb-10 pt-4 sm:px-6">
      <header className="mb-6 flex items-center justify-between gap-3">
        <div>
          <Link to="/" className="text-lg font-semibold tracking-tight text-[var(--ink)] no-underline">
            Облік годин
          </Link>
          {user && (
            <p className="mt-0.5 text-sm text-[var(--muted)]">{user.login}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {user?.role === 'admin' && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium no-underline ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--muted)] hover:bg-white/70'
                }`
              }
            >
              Адмін
            </NavLink>
          )}
          <button
            type="button"
            onClick={logout}
            className="min-h-11 rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm font-medium text-[var(--ink)]"
          >
            Вийти
          </button>
        </div>
      </header>
      {children}
    </div>
  );
}
