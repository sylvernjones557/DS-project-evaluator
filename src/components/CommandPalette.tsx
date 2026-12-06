import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  CalendarDays,
  FileText,
  FolderOpen,
  Gavel,
  GraduationCap,
  History,
  LayoutDashboard,
  ListChecks,
  PlusCircle,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Trophy,
  User,
  UserCheck,
} from 'lucide-react';
import { usePems } from '../context/PemsContext';
import type { AdminRoute, JudgeRoute } from '../types/pems';

interface CommandItem {
  id: string;
  label: string;
  meta: string;
  category: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onAdminNavigate,
  onJudgeNavigate,
  onOpenProject,
  onOpenJudgeProject,
}: {
  open: boolean;
  onClose: () => void;
  onAdminNavigate: (route: AdminRoute) => void;
  onJudgeNavigate: (route: JudgeRoute) => void;
  onOpenProject: (projectId: string) => void;
  onOpenJudgeProject: (projectId: string, evaluate?: boolean) => void;
}) {
  const { activePortal, projects, judges, students, isAdmin, activeJudge } = usePems();
  const [queryText, setQueryText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQueryText('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];
    if (activePortal === 'admin' && isAdmin) {
      const navs: Array<[AdminRoute, string, string, React.ReactNode]> = [
        ['dashboard', 'Admin Dashboard', 'Overview', <LayoutDashboard key="d" className="w-4 h-4" />],
        ['event-overview', 'Event Overview', 'Overview', <CalendarDays key="eo" className="w-4 h-4" />],
        ['monitoring', 'Evaluation Monitoring', 'Tracking', <Activity key="m" className="w-4 h-4" />],
        ['projects', 'Project Directory', 'Module', <FolderOpen key="p" className="w-4 h-4" />],
        ['project-form', 'Add New Project', 'Action', <PlusCircle key="pf" className="w-4 h-4" />],
        ['students', 'Student Directory', 'Module', <GraduationCap key="s" className="w-4 h-4" />],
        ['judges', 'Judge Directory', 'Module', <Gavel key="j" className="w-4 h-4" />],
        ['allocation', 'Judge Allocation Workspace', 'Module', <UserCheck key="al" className="w-4 h-4" />],
        ['results', 'Results Dashboard', 'Module', <Trophy key="r" className="w-4 h-4" />],
        ['analytics', 'Analytics & Variance', 'Module', <BarChart3 key="an" className="w-4 h-4" />],
        ['reports', 'Reports & CSV Exports', 'Module', <FileText key="rp" className="w-4 h-4" />],
        ['criteria', 'Evaluation Criteria Builder', 'Config', <ListChecks key="cr" className="w-4 h-4" />],
        ['event-config', 'Event Configuration', 'Config', <SlidersHorizontal key="ec" className="w-4 h-4" />],
        ['access', 'Access Management', 'Admin', <Shield key="ac" className="w-4 h-4" />],
        ['settings', 'General Settings & Audit', 'Config', <Settings key="st" className="w-4 h-4" />],
      ];
      for (const [route, label, category, icon] of navs) {
        list.push({
          id: `nav_${route}`,
          label,
          meta: category,
          category,
          icon,
          onSelect: () => {
            onAdminNavigate(route);
            onClose();
          },
        });
      }
      for (const p of projects) {
        list.push({
          id: `proj_${p.id}`,
          label: `${p.code} · ${p.title}`,
          meta: `${p.programme} · ${p.panel}`,
          category: 'Project',
          icon: <FolderOpen className="w-4 h-4 text-light-primary dark:text-dark-primary" />,
          onSelect: () => {
            onOpenProject(p.id);
            onClose();
          },
        });
      }
      for (const j of judges) {
        list.push({
          id: `judge_${j.id}`,
          label: j.name,
          meta: `${j.affiliation} · ${j.panel}`,
          category: 'Judge',
          icon: <Gavel className="w-4 h-4 text-light-warning dark:text-dark-warning" />,
          onSelect: () => {
            onAdminNavigate('judges');
            onClose();
          },
        });
      }
      for (const s of students.slice(0, 30)) {
        list.push({
          id: `stu_${s.id}`,
          label: `${s.registerNo} · ${s.name}`,
          meta: s.projectCode || 'Unassigned',
          category: 'Student',
          icon: <GraduationCap className="w-4 h-4 text-light-accent dark:text-dark-accent" />,
          onSelect: () => {
            onAdminNavigate('students');
            onClose();
          },
        });
      }
    } else {
      const navs: Array<[JudgeRoute, string, string, React.ReactNode]> = [
        ['judge-dashboard', 'Judge Dashboard', 'Overview', <LayoutDashboard key="jd" className="w-4 h-4" />],
        ['judge-projects', 'My Assigned Projects', 'Projects', <FolderOpen key="jp" className="w-4 h-4" />],
        ['judge-submitted', 'Submitted Evaluations', 'Records', <ListChecks key="js" className="w-4 h-4" />],
        ['judge-history', 'Evaluation History', 'Audit', <History key="jh" className="w-4 h-4" />],
        ['judge-profile', 'Judge Profile', 'Account', <User key="jpr" className="w-4 h-4" />],
      ];
      for (const [route, label, category, icon] of navs) {
        list.push({
          id: `jnav_${route}`,
          label,
          meta: category,
          category,
          icon,
          onSelect: () => {
            onJudgeNavigate(route);
            onClose();
          },
        });
      }
      const myProjects = activeJudge
        ? projects.filter((p) => p.assignedJudgeIds.includes(activeJudge.id))
        : projects;
      for (const p of myProjects) {
        list.push({
          id: `jproj_${p.id}`,
          label: `${p.code} · ${p.title}`,
          meta: 'Evaluate',
          category: 'Assigned',
          icon: <FolderOpen className="w-4 h-4 text-light-primary dark:text-dark-primary" />,
          onSelect: () => {
            onOpenJudgeProject(p.id, false);
            onClose();
          },
        });
      }
    }
    return list;
  }, [
    activePortal,
    isAdmin,
    projects,
    judges,
    students,
    activeJudge,
    onAdminNavigate,
    onJudgeNavigate,
    onOpenProject,
    onOpenJudgeProject,
    onClose,
  ]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return items.slice(0, 12);
    return items
      .filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          it.meta.toLowerCase().includes(q) ||
          it.category.toLowerCase().includes(q),
      )
      .slice(0, 14);
  }, [items, queryText]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-light-main-text/40 dark:bg-dark-canvas/80 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-md border border-light-border dark:border-dark-border rounded-[14px] overflow-hidden shadow-2xl">
        <div className="flex items-center gap-3 px-4 border-b border-light-border dark:border-dark-border">
          <Search className="w-4 h-4 text-light-secondary-text dark:text-dark-secondary-text shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={
              activePortal === 'admin'
                ? 'Jump to project, student, judge, or module...'
                : 'Jump to assigned project or evaluation view...'
            }
            className="w-full h-12 bg-transparent border-0 text-[14px] text-light-main-text dark:text-dark-main-text placeholder:text-light-muted-text focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="font-mono text-[11px] text-light-secondary-text dark:text-dark-secondary-text px-1.5 py-0.5 rounded-[6px] border border-light-border dark:border-dark-border"
          >
            Esc
          </button>
        </div>
        <div className="p-2 max-h-80 overflow-y-auto flex flex-col gap-0.5">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-light-secondary-text dark:text-dark-secondary-text">
              No matching records or modules.
            </p>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onSelect}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[9px] text-left hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary transition-colors text-[13px] text-light-main-text dark:text-dark-main-text"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0 text-light-secondary-text dark:text-dark-secondary-text">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="font-mono text-[11px] text-light-secondary-text dark:text-dark-secondary-text shrink-0">
                  {item.meta}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
