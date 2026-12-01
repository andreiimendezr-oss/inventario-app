import { LogOut } from 'lucide-react';
import { AppScreen, AuthUser } from '../types/inventory';

export type ThemeMode = 'light' | 'dark';

interface TopBarProps {
  currentScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  user: AuthUser;
  onLogout: () => void;
}

export function TopBar({
  currentScreen,
  onNavigate,
  theme,
  onToggleTheme,
  user,
  onLogout,
}: TopBarProps) {
  const isDashboard = currentScreen === 'dashboard';
  const isMovimientos = currentScreen === 'movimientos';
  const isDetalle = currentScreen === 'detalle';
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="font-display text-sm sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          Mi Inventario al Día
        </button>

        {/* Zone 2: Navigation links for Dashboard, Movimientos, Detalle */}
        <nav
          aria-label="Navegación principal"
          className="flex items-center gap-2.5 sm:gap-6 text-xs sm:text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className={`py-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isDashboard
                ? 'border-blue-600 dark:border-blue-400 text-slate-900 dark:text-slate-100'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => onNavigate('movimientos')}
            className={`py-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isMovimientos
                ? 'border-blue-600 dark:border-blue-400 text-slate-900 dark:text-slate-100'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            Movimientos
          </button>
          <button
            type="button"
            onClick={() => onNavigate('detalle')}
            className={`py-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isDetalle
                ? 'border-blue-600 dark:border-blue-400 text-slate-900 dark:text-slate-100'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            Detalle
          </button>
        </nav>

        {/* Zone 3: User account + Theme toggle + Logout */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            title={user.email}
            className="hidden md:flex flex-col items-end leading-tight max-w-[170px] pr-1"
          >
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-full">
              {user.name}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-full">
              {user.email}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            aria-pressed={isDark}
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <span className="text-base leading-none" role="img" aria-hidden="true">
              {isDark ? '☀️' : '🌙'}
            </span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </div>
    </header>
  );
}
