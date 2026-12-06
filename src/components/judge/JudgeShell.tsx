import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckSquare,
  Eye,
  FolderOpen,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  User,
  X,
} from 'lucide-react';
import { usePems } from '../../context/PemsContext';
import type { JudgeRoute } from '../../types/pems';
import { AmbientBackdrop } from '../AuthGate';

const ROUTE_TITLES: Record<JudgeRoute, string> = {
  'judge-dashboard': 'Judge Dashboard',
  'judge-projects': 'My Assigned Projects',
  'judge-project-details': 'Project Details',
  'judge-evaluate': 'Evaluation Workspace',
  'judge-submitted': 'Submitted Evaluations',
  'judge-history': 'Evaluation History',
  'judge-profile': 'Judge Profile',
};

export function JudgeShell({
  route,
  onNavigate,
  onOpenCommand,
  onReturnAdmin,
  breadcrumbExtra,
  children,
}: {
  route: JudgeRoute;
  onNavigate: (r: JudgeRoute) => void;
  onOpenCommand: () => void;
  onReturnAdmin: () => void;
  breadcrumbExtra?: string;
  children: React.ReactNode;
}) {
  const {
    isAdmin,
    judges,
    activeJudge,
    previewJudgeId,
    setPreviewJudgeId,
    assignments,
    theme,
    toggleTheme,
    logout,
  } = usePems();

  const [mobileOpen, setMobileOpen] = useState(false);

  const counts = useMemo(() => {
    const mine = activeJudge
      ? assignments.filter((a) => a.judgeId === activeJudge.id)
      : [];
    const submitted = mine.filter((a) => a.status === 'submitted').length;
    const remaining = mine.length - submitted;
    return { total: mine.length, submitted, remaining };
  }, [assignments, activeJudge]);

  const navItems: Array<{
    route: JudgeRoute;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    {
      route: 'judge-dashboard',
      label: 'Judge Dashboard',
      icon: <LayoutDashboard className="w-[17px] h-[17px]" />,
    },
    {
      route: 'judge-projects',
      label: 'My Assigned Projects',
      icon: <FolderOpen className="w-[17px] h-[17px]" />,
      badge: String(counts.total),
    },
    {
      route: 'judge-submitted',
      label: 'Submitted Evaluations',
      icon: <CheckSquare className="w-[17px] h-[17px]" />,
      badge: String(counts.submitted),
    },
    {
      route: 'judge-history',
      label: 'Evaluation History',
      icon: <History className="w-[17px] h-[17px]" />,
    },
    {
      route: 'judge-profile',
      label: 'Judge Profile',
      icon: <User className="w-[17px] h-[17px]" />,
    },
  ];

  const isItemActive = (r: JudgeRoute) => {
    if (r === 'judge-projects') {
      return (
        route === 'judge-projects' ||
        route === 'judge-project-details' ||
        route === 'judge-evaluate'
      );
    }
    return route === r;
  };

  const renderSidebar = (isMobile = false) => (
    <div className="flex flex-col h-full bg-light-sidebar/92 dark:bg-dark-sidebar backdrop-blur-xl border-r border-light-border dark:border-dark-border text-light-on-sidebar dark:text-dark-on-sidebar select-none">
      <div className="h-14 px-4 flex items-center justify-between border-b border-light-border dark:border-dark-border">
        <button
          type="button"
          onClick={() => {
            onNavigate('judge-dashboard');
            setMobileOpen(false);
          }}
          className="flex items-center gap-2.5 min-w-0 text-left"
        >
          <div className="w-7 h-7 rounded-[6px] bg-light-accent dark:bg-dark-accent text-light-on-accent dark:text-dark-on-accent flex items-center justify-center font-display text-[11px] font-bold shrink-0">
            LC
          </div>
          <div className="min-w-0">
            <p className="font-display text-[13px] font-bold tracking-tight uppercase leading-none truncate">
              PEMS · Loyola
            </p>
            <p className="text-[10px] text-light-sidebar-muted dark:text-dark-sidebar-muted mt-0.5 truncate">
              Judge Evaluation Portal
            </p>
          </div>
        </button>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="px-3 pt-3 pb-2">
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            onOpenCommand();
          }}
          className="w-full h-9 px-2.5 rounded-[9px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-light-sidebar-muted dark:text-dark-sidebar-muted flex items-center justify-between text-[12px]"
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5" />
            Jump to project
          </span>
          <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded-[4px] bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border">
            Ctrl K
          </kbd>
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2 flex flex-col gap-1" aria-label="Judge navigation">
        {navItems.map((item) => {
          const active = isItemActive(item.route);
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => {
                onNavigate(item.route);
                setMobileOpen(false);
              }}
              className={`h-10 px-3 rounded-[9px] flex items-center justify-between text-[13px] font-medium transition-colors ${
                active
                  ? 'bg-light-primary-container/80 dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-semibold'
                  : 'text-light-sidebar-muted dark:text-dark-sidebar-muted hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary hover:text-light-main-text dark:hover:text-dark-main-text'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[5px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border tabular-nums">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Examiner Footer Card */}
      <div className="p-3 border-t border-light-border dark:border-dark-border flex flex-col gap-2">
        {activeJudge && (
          <div className="p-2.5 rounded-[10px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-[7px] bg-light-accent-container dark:bg-dark-accent-container text-light-on-accent-container dark:text-dark-on-accent-container font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
              {activeJudge.initials}
            </span>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold truncate">{activeJudge.name}</p>
              <p className="font-mono text-[10px] text-light-muted-text truncate">
                {activeJudge.panel} · {counts.remaining} left
              </p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={logout}
          className="h-9 px-3 rounded-[9px] border border-light-border dark:border-dark-border text-[12px] font-medium text-light-secondary-text dark:text-dark-secondary-text hover:text-light-danger dark:hover:text-dark-danger inline-flex items-center justify-center gap-1.5"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-light-canvas dark:bg-dark-canvas text-light-main-text dark:text-dark-main-text relative flex print:block">
      <AmbientBackdrop />

      <aside className="hidden lg:block fixed top-0 left-0 bottom-0 w-[252px] z-30 print:hidden">
        {renderSidebar(false)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-light-main-text/40 dark:bg-dark-canvas/80 backdrop-blur-sm flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="w-[268px] max-w-[85vw] h-full">{renderSidebar(true)}</aside>
        </div>
      )}

      <div className="relative z-10 flex-1 min-w-0 flex flex-col lg:pl-[252px] print:pl-0">
        {/* Admin Preview Mode Banner (only visible to Admins testing the Judge Portal) */}
        {isAdmin && (
          <div className="bg-light-accent-container dark:bg-dark-accent-container text-light-on-accent-container dark:text-dark-on-accent-container border-b border-light-accent/30 dark:border-dark-accent/30 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] print:hidden">
            <div className="flex items-center gap-2 flex-wrap">
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="font-semibold">Admin Preview Mode:</span>
              <select
                aria-label="Select judge to preview"
                value={previewJudgeId || activeJudge?.id || ''}
                onChange={(e) => setPreviewJudgeId(e.target.value)}
                className="h-7 px-2 rounded-[6px] bg-light-surface dark:bg-dark-surface text-light-main-text dark:text-dark-main-text border border-light-border dark:border-dark-border text-[12px]"
              >
                {judges.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name} ({j.panel})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={onReturnAdmin}
              className="h-7 px-3 rounded-[6px] bg-light-surface dark:bg-dark-surface text-light-main-text dark:text-dark-main-text border border-light-border dark:border-dark-border font-semibold inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" />
              Return to Admin
            </button>
          </div>
        )}

        <header className="sticky top-0 z-20 h-14 px-4 sm:px-6 lg:px-7 flex items-center justify-between gap-3 border-b border-light-border dark:border-dark-border bg-light-canvas/82 dark:bg-dark-canvas/85 backdrop-blur-xl print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden w-8 h-8 rounded-[8px] border border-light-border dark:border-dark-border inline-flex items-center justify-center"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-[13px] min-w-0">
              <span className="font-display font-semibold truncate">{ROUTE_TITLES[route]}</span>
              {breadcrumbExtra && (
                <>
                  <span className="text-light-muted-text">/</span>
                  <span className="font-mono text-[12px] text-light-secondary-text dark:text-dark-secondary-text truncate">
                    {breadcrumbExtra}
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="w-8 h-8 rounded-[8px] border border-light-border dark:border-dark-border bg-light-surface/80 dark:bg-dark-surface inline-flex items-center justify-center text-light-secondary-text dark:text-dark-secondary-text"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-7 py-6 print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
