import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileText,
  FolderOpen,
  Gavel,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sun,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { usePems } from '../../context/PemsContext';
import { buildProjectResults, getInitials } from '../../lib/scoring';
import type { AdminRoute } from '../../types/pems';
import { AmbientBackdrop } from '../AuthGate';

const ROUTE_TITLES: Record<AdminRoute, { title: string; parent?: string }> = {
  dashboard: { title: 'Dashboard' },
  'event-overview': { title: 'Event Overview' },
  monitoring: { title: 'Evaluation Monitoring' },
  projects: { title: 'Projects', parent: 'Modules' },
  'project-details': { title: 'Project Details', parent: 'Projects' },
  'project-form': { title: 'Configure Project', parent: 'Projects' },
  students: { title: 'Students', parent: 'Modules' },
  judges: { title: 'Judges', parent: 'Modules' },
  allocation: { title: 'Judge Allocation', parent: 'Modules' },
  results: { title: 'Results Dashboard', parent: 'Modules' },
  analytics: { title: 'Analytics & Variance', parent: 'Modules' },
  reports: { title: 'Reports & Exports', parent: 'Modules' },
  criteria: { title: 'Criteria Builder', parent: 'Configuration' },
  'event-config': { title: 'Event Configuration', parent: 'Configuration' },
  access: { title: 'Access Management', parent: 'Administration' },
  settings: { title: 'General Settings', parent: 'Configuration' },
};

const EVENT_STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  draft: {
    label: 'Draft',
    cls: 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-secondary-text dark:text-dark-secondary-text',
  },
  scheduled: {
    label: 'Scheduled',
    cls: 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container',
  },
  evaluating: {
    label: 'Evaluating',
    cls: 'bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container',
  },
  completed: {
    label: 'Completed',
    cls: 'bg-light-accent-container dark:bg-dark-accent-container text-light-on-accent-container dark:text-dark-on-accent-container',
  },
};

export function AdminShell({
  route,
  onNavigate,
  onNewProject,
  onOpenCommand,
  onPreviewJudge,
  breadcrumbExtra,
  children,
}: {
  route: AdminRoute;
  onNavigate: (r: AdminRoute) => void;
  onNewProject: () => void;
  onOpenCommand: () => void;
  onPreviewJudge: (judgeId?: string) => void;
  breadcrumbExtra?: string;
  children: React.ReactNode;
}) {
  const {
    user,
    logout,
    theme,
    toggleTheme,
    eventConfig,
    projects,
    students,
    judges,
    assignments,
    evaluations,
    criteria,
    quotaExceeded,
    refreshError,
  } = usePems();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const counts = useMemo(() => {
    const pendingOrDraft = assignments.filter((a) => a.status !== 'submitted').length;
    const unassignedProjects = projects.filter((p) => p.assignedJudgeIds.length === 0).length;
    const results = buildProjectResults(
      projects,
      assignments,
      evaluations,
      criteria,
      eventConfig.aggregationRule,
      eventConfig.varianceThreshold,
    );
    const finalized = results.filter((r) => r.isComplete).length;
    const highVar = results.filter((r) => r.highVariance).length;
    return {
      pendingOrDraft,
      projects: projects.length,
      students: students.length,
      judges: judges.filter((j) => j.active).length,
      unassignedProjects,
      allocations: assignments.length,
      finalized,
      highVar,
    };
  }, [
    assignments,
    projects,
    students,
    judges,
    evaluations,
    criteria,
    eventConfig.aggregationRule,
    eventConfig.varianceThreshold,
  ]);

  const userInitials = getInitials(user?.displayName || user?.email || 'AD');
  const routeInfo = ROUTE_TITLES[route] || { title: 'Dashboard' };
  const eventBadge = EVENT_STATUS_LABELS[eventConfig.status] || EVENT_STATUS_LABELS.evaluating;

  const isActive = (r: AdminRoute) => {
    if (r === 'projects') {
      return route === 'projects' || route === 'project-details' || route === 'project-form';
    }
    return route === r;
  };

  const navClick = (r: AdminRoute) => {
    onNavigate(r);
    setMobileOpen(false);
  };

  const primaryNav: Array<{
    route: AdminRoute;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      route: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-[17px] h-[17px]" />,
    },
    {
      route: 'event-overview',
      label: 'Event Overview',
      icon: <CalendarDays className="w-[17px] h-[17px]" />,
    },
    {
      route: 'monitoring',
      label: 'Monitoring',
      icon: <Activity className="w-[17px] h-[17px]" />,
      badge: counts.pendingOrDraft > 0 ? counts.pendingOrDraft : undefined,
    },
  ];

  const moduleNav: Array<{
    route: AdminRoute;
    label: string;
    icon: React.ReactNode;
    tint: string;
    count: string;
  }> = [
    {
      route: 'projects',
      label: 'Projects',
      icon: <FolderOpen className="w-3.5 h-3.5" />,
      tint: 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container',
      count: String(counts.projects),
    },
    {
      route: 'students',
      label: 'Students',
      icon: <GraduationCap className="w-3.5 h-3.5" />,
      tint: 'bg-light-accent-container dark:bg-dark-accent-container text-light-on-accent-container dark:text-dark-on-accent-container',
      count: String(counts.students),
    },
    {
      route: 'judges',
      label: 'Judges',
      icon: <Gavel className="w-3.5 h-3.5" />,
      tint: 'bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container',
      count: String(counts.judges),
    },
    {
      route: 'allocation',
      label: 'Allocation',
      icon: <UserCheck className="w-3.5 h-3.5" />,
      tint: 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container',
      count: counts.unassignedProjects > 0 ? `${counts.unassignedProjects}!` : String(counts.allocations),
    },
    {
      route: 'results',
      label: 'Results',
      icon: <Trophy className="w-3.5 h-3.5" />,
      tint: 'bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container',
      count: `${counts.finalized}/${counts.projects}`,
    },
    {
      route: 'analytics',
      label: 'Analytics',
      icon: <BarChart3 className="w-3.5 h-3.5" />,
      tint: 'bg-light-accent-container dark:bg-dark-accent-container text-light-on-accent-container dark:text-dark-on-accent-container',
      count: counts.highVar > 0 ? `${counts.highVar}v` : 'OK',
    },
    {
      route: 'reports',
      label: 'Reports',
      icon: <FileText className="w-3.5 h-3.5" />,
      tint: 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-secondary-text dark:text-dark-secondary-text',
      count: 'CSV',
    },
  ];

  const renderSidebarBody = (isMobile = false) => {
    const isCollapsed = collapsed && !isMobile;
    return (
      <div className="flex flex-col h-full bg-light-sidebar/92 dark:bg-dark-sidebar backdrop-blur-xl border-r border-light-border dark:border-dark-border text-light-on-sidebar dark:text-dark-on-sidebar select-none">
        {/* Brand Row */}
        <div
          className={`h-14 px-3.5 flex items-center border-b border-light-border dark:border-dark-border shrink-0 ${
            isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => navClick('dashboard')}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <div className="w-7 h-7 rounded-[6px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center font-display text-[11px] font-bold shrink-0">
              LC
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="font-display text-[13px] font-bold tracking-tight uppercase leading-none truncate">
                  PEMS · Loyola
                </p>
                <p className="text-[10px] text-light-sidebar-muted dark:text-dark-sidebar-muted mt-0.5 truncate">
                  Admin Command Center
                </p>
              </div>
            )}
          </button>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-light-sidebar-muted dark:text-dark-sidebar-muted hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                aria-label="Collapse sidebar"
                className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-light-sidebar-muted dark:text-dark-sidebar-muted hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {/* Expand button when collapsed */}
        {isCollapsed && (
          <div className="px-3 pt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="w-9 h-9 rounded-[9px] inline-flex items-center justify-center text-light-sidebar-muted dark:text-dark-sidebar-muted hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Quick Search Trigger */}
        <div className="px-3 pt-3 pb-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenCommand();
            }}
            title="Search everything (Ctrl+K)"
            className={`w-full h-9 rounded-[9px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-light-sidebar-muted dark:text-dark-sidebar-muted hover:text-light-main-text dark:hover:text-dark-main-text hover:border-light-primary/50 dark:hover:border-dark-primary/50 transition-colors flex items-center ${
              isCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 shrink-0" />
              {!isCollapsed && <span className="text-[12px] truncate">Search everything</span>}
            </span>
            {!isCollapsed && (
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded-[4px] bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border text-light-secondary-text dark:text-dark-secondary-text">
                Ctrl K
              </kbd>
            )}
          </button>
        </div>

        {/* Scrollable Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-2 flex flex-col gap-5" aria-label="Admin navigation">
          {/* Primary */}
          <div className="flex flex-col gap-0.5">
            {primaryNav.map((item) => {
              const active = isActive(item.route);
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navClick(item.route)}
                  title={isCollapsed ? item.label : undefined}
                  className={`h-9 rounded-[9px] flex items-center transition-colors text-[13px] font-medium ${
                    isCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                  } ${
                    active
                      ? 'bg-light-primary-container/80 dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-semibold'
                      : 'text-light-sidebar-muted dark:text-dark-sidebar-muted hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary hover:text-light-main-text dark:hover:text-dark-main-text'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="shrink-0">{item.icon}</span>
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!isCollapsed && item.badge !== undefined && (
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[5px] bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Modules */}
          <div className="flex flex-col gap-1">
            {!isCollapsed && (
              <p className="px-2.5 text-[11px] font-medium text-light-muted-text dark:text-dark-muted-text mb-0.5">
                Modules
              </p>
            )}
            {moduleNav.map((item) => {
              const active = isActive(item.route);
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navClick(item.route)}
                  title={isCollapsed ? `${item.label} (${item.count})` : undefined}
                  className={`h-9 rounded-[9px] flex items-center transition-colors text-[13px] font-medium ${
                    isCollapsed ? 'justify-center px-0' : 'justify-between px-2'
                  } ${
                    active
                      ? 'bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-light-main-text dark:text-dark-main-text font-semibold shadow-2xs'
                      : 'border border-transparent text-light-sidebar-muted dark:text-dark-sidebar-muted hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary hover:text-light-main-text dark:hover:text-dark-main-text'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-[6px] inline-flex items-center justify-center shrink-0 ${item.tint}`}
                    >
                      {item.icon}
                    </span>
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!isCollapsed && (
                    <span className="flex items-center gap-1 text-light-muted-text dark:text-dark-muted-text shrink-0">
                      <span className="font-mono text-[11px] tabular-nums">{item.count}</span>
                      <ChevronRight className="w-3 h-3 opacity-60" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Portal Switcher inside Sidebar for convenience */}
          {!isCollapsed && (
            <div className="pt-2 border-t border-light-border dark:border-dark-border">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onPreviewJudge();
                }}
                className="w-full px-2.5 py-2 rounded-[9px] border border-light-border dark:border-dark-border bg-light-surface/60 dark:bg-dark-surface text-left hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary transition-colors flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Gavel className="w-3.5 h-3.5 text-light-accent dark:text-dark-accent shrink-0" />
                  <span className="text-[12px] font-medium text-light-main-text dark:text-dark-main-text truncate">
                    Judge Portal Preview
                  </span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-light-muted-text shrink-0" />
              </button>
            </div>
          )}
        </nav>

        {/* Bottom CTA & Config Links */}
        <div className="p-3 border-t border-light-border dark:border-dark-border flex flex-col gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNewProject();
            }}
            title="New Project"
            className={`w-full h-9 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-hover dark:hover:bg-dark-primary-hover font-label text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors`}
          >
            <Plus className="w-4 h-4" />
            {!isCollapsed && <span>New Project</span>}
          </button>

          {!isCollapsed ? (
            <div className="flex items-center justify-between px-1 text-[11px] font-medium text-light-sidebar-muted dark:text-dark-sidebar-muted">
              <button
                type="button"
                onClick={() => navClick('criteria')}
                className={`hover:text-light-main-text dark:hover:text-dark-main-text ${
                  route === 'criteria' ? 'text-light-primary dark:text-dark-primary font-semibold' : ''
                }`}
              >
                Criteria
              </button>
              <span className="opacity-30">|</span>
              <button
                type="button"
                onClick={() => navClick('event-config')}
                className={`hover:text-light-main-text dark:hover:text-dark-main-text ${
                  route === 'event-config' ? 'text-light-primary dark:text-dark-primary font-semibold' : ''
                }`}
              >
                Event
              </button>
              <span className="opacity-30">|</span>
              <button
                type="button"
                onClick={() => navClick('access')}
                className={`hover:text-light-main-text dark:hover:text-dark-main-text ${
                  route === 'access' ? 'text-light-primary dark:text-dark-primary font-semibold' : ''
                }`}
              >
                Access
              </button>
              <span className="opacity-30">|</span>
              <button
                type="button"
                onClick={() => navClick('settings')}
                className={`hover:text-light-main-text dark:hover:text-dark-main-text ${
                  route === 'settings' ? 'text-light-primary dark:text-dark-primary font-semibold' : ''
                }`}
              >
                Settings
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={() => navClick('criteria')}
                title="Criteria Builder"
                className="w-9 h-8 rounded-[7px] inline-flex items-center justify-center text-light-sidebar-muted dark:text-dark-sidebar-muted hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
              >
                <ListChecks className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navClick('event-config')}
                title="Event Configuration"
                className="w-9 h-8 rounded-[7px] inline-flex items-center justify-center text-light-sidebar-muted dark:text-dark-sidebar-muted hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navClick('access')}
                title="Access Management"
                className="w-9 h-8 rounded-[7px] inline-flex items-center justify-center text-light-sidebar-muted dark:text-dark-sidebar-muted hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
              >
                <Shield className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navClick('settings')}
                title="General Settings"
                className="w-9 h-8 rounded-[7px] inline-flex items-center justify-center text-light-sidebar-muted dark:text-dark-sidebar-muted hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-light-canvas dark:bg-dark-canvas text-light-main-text dark:text-dark-main-text relative flex print:block">
      <AmbientBackdrop />

      {/* Desktop Collapsible Rail */}
      <aside
        className={`hidden lg:block fixed top-0 left-0 bottom-0 z-30 transition-[width] duration-200 print:hidden ${
          collapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-light-main-text/40 dark:bg-dark-canvas/80 backdrop-blur-sm flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="w-[268px] max-w-[85vw] h-full">{renderSidebarBody(true)}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`relative z-10 flex-1 min-w-0 flex flex-col transition-[padding] duration-200 print:pl-0 ${
          collapsed ? 'lg:pl-[72px]' : 'lg:pl-[252px]'
        }`}
      >
        {/* Sticky Liquid-Glass Header (56px) */}
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-6 lg:px-7 flex items-center justify-between gap-3 border-b border-light-border dark:border-dark-border bg-light-canvas/82 dark:bg-dark-canvas/85 backdrop-blur-xl print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-8 h-8 rounded-[8px] border border-light-border dark:border-dark-border inline-flex items-center justify-center text-light-secondary-text dark:text-dark-secondary-text"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-[13px] min-w-0">
              {routeInfo.parent && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(routeInfo.parent === 'Projects' ? 'projects' : 'dashboard')
                    }
                    className="hidden sm:inline text-light-secondary-text dark:text-dark-secondary-text hover:text-light-main-text dark:hover:text-dark-main-text truncate"
                  >
                    {routeInfo.parent}
                  </button>
                  <span className="hidden sm:inline text-light-muted-text dark:text-dark-muted-text">
                    /
                  </span>
                </>
              )}
              <span className="font-display font-semibold text-light-main-text dark:text-dark-main-text truncate">
                {routeInfo.title}
              </span>
              {breadcrumbExtra && (
                <>
                  <span className="text-light-muted-text dark:text-dark-muted-text">/</span>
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
              onClick={onOpenCommand}
              className="hidden md:inline-flex items-center gap-2 h-8 px-2.5 rounded-[8px] border border-light-border dark:border-dark-border bg-light-surface/80 dark:bg-dark-surface text-[12px] text-light-secondary-text dark:text-dark-secondary-text hover:text-light-main-text dark:hover:text-dark-main-text transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="font-mono text-[11px]">Ctrl K</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('event-config')}
              className={`hidden sm:inline-flex items-center h-7 px-2.5 rounded-[6px] font-label text-[11px] font-semibold ${eventBadge.cls}`}
              title="Event status — click to configure"
            >
              {eventBadge.label}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              title={theme === 'dark' ? 'Switch to iOS 26 Frosted Light' : 'Switch to Obsidian Dark'}
              className="w-8 h-8 rounded-[8px] border border-light-border dark:border-dark-border bg-light-surface/80 dark:bg-dark-surface inline-flex items-center justify-center text-light-secondary-text dark:text-dark-secondary-text hover:text-light-main-text dark:hover:text-dark-main-text transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((o) => !o)}
                aria-label="Account menu"
                className="h-8 px-2 rounded-[8px] border border-light-border dark:border-dark-border bg-light-surface/80 dark:bg-dark-surface inline-flex items-center gap-2 hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary transition-colors"
              >
                <span className="w-5 h-5 rounded-[5px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-[10px] font-bold flex items-center justify-center">
                  {userInitials}
                </span>
                <span className="hidden xl:inline text-[12px] font-medium max-w-[120px] truncate">
                  {user?.displayName?.split(' ')[0] || 'Admin'}
                </span>
              </button>

              {userMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-64 z-40 rounded-[12px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border shadow-xl p-2">
                    <div className="px-2.5 py-2 border-b border-light-border dark:border-dark-border mb-1">
                      <p className="text-[13px] font-semibold truncate">
                        {user?.displayName || 'Administrator'}
                      </p>
                      <p className="font-mono text-[11px] text-light-secondary-text dark:text-dark-secondary-text truncate">
                        {user?.email}
                      </p>
                      <span className="inline-block mt-1.5 px-2 py-0.5 rounded-[5px] text-[10px] font-semibold bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
                        Administrator
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        onPreviewJudge();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12px] font-medium hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary text-left"
                    >
                      <Gavel className="w-3.5 h-3.5 text-light-accent dark:text-dark-accent" />
                      Switch to Judge Portal Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        onNavigate('settings');
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12px] font-medium hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary text-left"
                    >
                      <Settings className="w-3.5 h-3.5 text-light-secondary-text dark:text-dark-secondary-text" />
                      Settings &amp; Audit Log
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12px] font-medium text-light-danger dark:text-dark-danger hover:bg-light-danger-container/60 dark:hover:bg-dark-danger-container/60 text-left mt-0.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Quota / Sync Warning Banner */}
        {(quotaExceeded || refreshError) && (
          <div className="mx-4 sm:mx-6 lg:mx-7 mt-4 px-4 py-3 rounded-[12px] bg-light-danger-container dark:bg-dark-danger-container text-light-on-danger-container dark:text-dark-on-danger-container text-[13px] flex items-center gap-2.5 print:hidden">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {quotaExceeded
                ? 'Daily database quota limit reached. Some live updates are paused until reset.'
                : refreshError}
            </span>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-7 py-6 print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
