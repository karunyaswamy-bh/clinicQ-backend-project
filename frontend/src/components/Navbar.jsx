import { CalendarCheck, Check, Copy, LogOut, ShieldCheck, Stethoscope, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getId, ROLE_BADGE_STYLES } from '../lib/format';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleCopyId = async () => {
    const id = getId(user);
    if (!id) return;
    try {
      await navigator.clipboard.writeText(String(id));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          to={user ? '/doctors' : '/login'}
          className="flex items-center gap-2.5 text-slate-900 transition-colors hover:text-teal-700"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
            <Stethoscope className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight sm:text-base">ClinicQ</div>
            <div className="hidden text-[11px] font-medium text-slate-500 sm:block">
              Appointments &amp; Queue Portal
            </div>
          </div>
        </Link>

        {user && (
          <div className="flex items-center gap-2 sm:gap-3">
            <NavLink
              to="/doctors"
              className={({ isActive }) =>
                `hidden rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors sm:inline-flex ${
                  isActive
                    ? 'border-teal-300 bg-teal-50 text-teal-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`
              }
            >
              Doctors &amp; Slots
            </NavLink>

            <NavLink
              to="/appointments"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'border-teal-300 bg-teal-50 text-teal-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`
              }
            >
              <CalendarCheck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Appointments</span>
            </NavLink>

            {(user.role === 'doctor' || user.role === 'admin') && (
              <NavLink
                to="/queue"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`
                }
              >
                <Users className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Queue</span>
              </NavLink>
            )}

            {user.role === 'admin' && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'border-purple-300 bg-purple-100 text-purple-800'
                      : 'border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100'
                  }`
                }
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </NavLink>
            )}

            <div className="hidden text-right md:block">
              <div className="text-sm font-semibold text-slate-800">{user.name || user.email}</div>
              {user.name && <div className="text-xs text-slate-500">{user.email}</div>}
            </div>

            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                ROLE_BADGE_STYLES[user.role] || 'border-slate-200 bg-slate-100 text-slate-700'
              }`}
            >
              {user.role}
            </span>

            <button
              type="button"
              onClick={handleCopyId}
              title={`Copy User ID: ${getId(user)}`}
              className="hidden items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 sm:inline-flex"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">ID</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
