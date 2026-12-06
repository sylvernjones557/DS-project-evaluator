import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FolderOpen,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { usePems } from '../../context/PemsContext';
import {
  deleteProjectWithCleanup,
  reopenEvaluation,
  saveProjectWithSync,
  saveStudent,
} from '../../lib/pemsService';
import {
  buildProjectResults,
  downloadCsv,
  formatNextProjectCode,
  formatTimestamp,
  getAggregationLabel,
  isSafeHttpUrl,
  round1,
} from '../../lib/scoring';
import type {
  AdminRoute,
  Evaluation,
  Programme,
  Project,
  ProjectStatus,
  ProjectType,
  TeamMemberSummary,
} from '../../types/pems';
import { VALIDATION_LIMITS } from '../../types/pems';
import {
  EmptyState,
  EvalStatusBadge,
  INPUT_CLS,
  Modal,
  ProjectStatusBadge,
  RangeBar,
  ReopenEvaluationModal,
  SELECT_CLS,
  SemicircleGauge,
  TEXTAREA_CLS,
} from '../ui/Primitives';

// ─── 1. Project Directory View (Stitch Project Overview) ──────────────

export function ProjectDirectoryView({
  onOpenProject,
  onNewProject,
  onEditProject,
  onNavigate,
}: {
  onOpenProject: (id: string) => void;
  onNewProject: () => void;
  onEditProject: (id: string) => void;
  onNavigate: (r: AdminRoute) => void;
}) {
  const { projects, assignments, evaluations, criteria, eventConfig, toast } = usePems();
  const [search, setSearch] = useState('');
  const [progFilter, setProgFilter] = useState<'all' | Programme>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus | 'unassigned'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ProjectType>('all');
  const [sortBy, setSortBy] = useState<'code' | 'score' | 'progress' | 'title'>('code');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const results = useMemo(
    () =>
      buildProjectResults(
        projects,
        assignments,
        evaluations,
        criteria,
        eventConfig.aggregationRule,
        eventConfig.varianceThreshold,
      ),
    [
      projects,
      assignments,
      evaluations,
      criteria,
      eventConfig.aggregationRule,
      eventConfig.varianceThreshold,
    ],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return results
      .filter((r) => {
        if (progFilter !== 'all' && r.project.programme !== progFilter) return false;
        if (typeFilter !== 'all' && r.project.projectType !== typeFilter) return false;
        if (statusFilter === 'unassigned') {
          if (r.assignedCount > 0) return false;
        } else if (statusFilter !== 'all' && r.project.status !== statusFilter) {
          return false;
        }
        if (!q) return true;
        return (
          r.project.code.toLowerCase().includes(q) ||
          r.project.title.toLowerCase().includes(q) ||
          r.project.category.toLowerCase().includes(q) ||
          r.project.facultyGuide.toLowerCase().includes(q) ||
          r.project.teamMembers.some(
            (m) =>
              m.name.toLowerCase().includes(q) || m.registerNo.toLowerCase().includes(q),
          )
        );
      })
      .sort((a, b) => {
        if (sortBy === 'score') return (b.aggregatedScore ?? -1) - (a.aggregatedScore ?? -1);
        if (sortBy === 'title') return a.project.title.localeCompare(b.project.title);
        if (sortBy === 'progress') {
          const pa = a.assignedCount ? a.submittedCount / a.assignedCount : -1;
          const pb = b.assignedCount ? b.submittedCount / b.assignedCount : -1;
          return pb - pa;
        }
        return a.project.code.localeCompare(b.project.code);
      });
  }, [results, search, progFilter, typeFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const finalizedCount = results.filter((r) => r.isComplete).length;
  const allocatedCount = results.filter(
    (r) => r.assignedCount >= eventConfig.minJudgesPerProject,
  ).length;
  const unassignedCount = results.filter((r) => r.assignedCount === 0).length;
  const finalizedPct = projects.length > 0 ? Math.round((finalizedCount / projects.length) * 100) : 0;
  const allocHealthPct =
    projects.length > 0 ? Math.round((allocatedCount / projects.length) * 100) : 0;

  const exportCsv = () => {
    downloadCsv(
      'pems-projects-directory.csv',
      [
        'Code',
        'Title',
        'Category',
        'Programme',
        'Type',
        'Panel',
        'Slot',
        'Room',
        'Faculty Guide',
        'Team Members',
        'Assigned Judges',
        'Submitted',
        'Score',
        'Status',
      ],
      filtered.map((r) => [
        r.project.code,
        r.project.title,
        r.project.category,
        r.project.programme,
        r.project.projectType,
        r.project.panel,
        r.project.panelSlot,
        r.project.room,
        r.project.facultyGuide,
        r.project.teamMembers.map((m) => `${m.name} (${m.registerNo})`).join('; '),
        r.assignedCount,
        r.submittedCount,
        r.aggregatedScore ?? '',
        r.project.status,
      ]),
    );
    toast('Exported project directory CSV.', 'success');
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Top 4-Col Bento Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <section className="md:col-span-2 pems-card p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
                Central Project Registry
              </p>
              <h1 className="font-display text-[26px] font-bold tracking-tight mt-0.5">
                Project Directory
              </h1>
              <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-1">
                Manage individual &amp; team academic projects, rosters, and examiner panels.
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-mono text-[32px] font-bold leading-none tabular-nums">
                {projects.length}
              </p>
              <p className="text-[11px] text-light-secondary-text dark:text-dark-secondary-text mt-1">
                Registered
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onNewProject}
              className="h-9 px-3.5 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-hover dark:hover:bg-dark-primary-hover text-[13px] font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add Project
            </button>
            <button
              type="button"
              onClick={() => onNavigate('allocation')}
              className="h-9 px-3.5 rounded-[9px] border border-light-border dark:border-dark-border bg-light-surface-secondary/70 dark:bg-dark-surface-secondary hover:bg-light-surface-hover dark:hover:bg-dark-surface-hover text-[13px] font-medium"
            >
              Allocation Matrix
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={filtered.length === 0}
              className="h-9 px-3.5 rounded-[9px] border border-light-border dark:border-dark-border text-[13px] font-medium hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary disabled:opacity-50"
            >
              Export CSV
            </button>
          </div>
        </section>

        {/* Finalized Semicircle Gauge */}
        <section className="pems-card p-5 flex flex-col justify-between">
          <h2 className="font-display text-[15px] font-semibold">Finalized Projects</h2>
          <SemicircleGauge
            percent={finalizedPct}
            valueLabel={String(finalizedPct)}
            subLabel={`${finalizedCount} / ${projects.length} complete`}
          />
        </section>

        {/* Signature Solid-Primary Allocation Health Tile */}
        <section className="rounded-[18px] p-5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex flex-col justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
              Allocation Health
            </p>
            <p className="font-mono text-[34px] font-bold leading-none tabular-nums mt-2">
              {allocHealthPct}
              <span className="text-[16px] opacity-80">%</span>
            </p>
          </div>
          <p className="text-[12px] opacity-85">
            {allocatedCount} meet min {eventConfig.minJudgesPerProject} judges · {unassignedCount}{' '}
            unassigned
          </p>
          <button
            type="button"
            onClick={() => onNavigate('allocation')}
            className="w-full h-9 px-3 rounded-[9px] bg-light-on-primary dark:bg-dark-on-primary text-light-primary dark:text-dark-primary text-[12px] font-semibold inline-flex items-center justify-between"
          >
            <span>Assign Judges</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      </div>

      {/* Filters Toolbar */}
      <div className="pems-card p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-light-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by code, title, domain, guide, student name or register no..."
            className="w-full h-10 pl-9 pr-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px] focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by programme"
            value={progFilter}
            onChange={(e) => {
              setProgFilter(e.target.value as 'all' | Programme);
              setPage(1);
            }}
            className="h-10 px-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
          >
            <option value="all">All Programmes</option>
            <option value="M.Sc">M.Sc. DS</option>
            <option value="B.Sc">B.Sc. DS</option>
          </select>
          <select
            aria-label="Filter by project type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as 'all' | ProjectType);
              setPage(1);
            }}
            className="h-10 px-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
          >
            <option value="all">All Types</option>
            <option value="team">Team</option>
            <option value="individual">Individual</option>
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | ProjectStatus | 'unassigned');
              setPage(1);
            }}
            className="h-10 px-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
          >
            <option value="all">All Statuses</option>
            <option value="finalized">Finalized</option>
            <option value="evaluating">Evaluating</option>
            <option value="in_progress">In Progress</option>
            <option value="scheduled">Scheduled</option>
            <option value="unassigned">Unassigned Only</option>
          </select>
          <select
            aria-label="Sort projects"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="h-10 px-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
          >
            <option value="code">Sort: Code</option>
            <option value="score">Sort: Score</option>
            <option value="progress">Sort: Completion</option>
            <option value="title">Sort: Title</option>
          </select>
        </div>
      </div>

      {/* Table / Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="w-5 h-5" />}
          title={projects.length === 0 ? 'No projects registered' : 'No matching projects'}
          description={
            projects.length === 0
              ? 'Add your first academic project or load the sample Capstone 2026 dataset from the Dashboard.'
              : 'Adjust your search query or filters to see registered projects.'
          }
          action={
            projects.length === 0 ? (
              <button
                type="button"
                onClick={onNewProject}
                className="h-10 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold"
              >
                Register First Project
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setProgFilter('all');
                  setTypeFilter('all');
                  setStatusFilter('all');
                }}
                className="h-9 px-3.5 rounded-[9px] border border-light-border dark:border-dark-border text-[13px]"
              >
                Clear filters
              </button>
            )
          }
        />
      ) : (
        <section className="pems-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-border dark:border-dark-border text-[11px] font-semibold uppercase tracking-wide text-light-secondary-text dark:text-dark-secondary-text">
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Cohort &amp; Team</th>
                  <th className="py-3 px-4">Panel / Slot</th>
                  <th className="py-3 px-4">Judges</th>
                  <th className="py-3 px-4 text-right">Score</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border dark:divide-dark-border text-[13px]">
                {paged.map((r) => (
                  <tr
                    key={r.project.id}
                    className="hover:bg-light-surface-secondary/60 dark:hover:bg-dark-surface-secondary/60 transition-colors"
                  >
                    <td className="py-3.5 px-4 max-w-[320px]">
                      <button
                        type="button"
                        onClick={() => onOpenProject(r.project.id)}
                        className="text-left group block min-w-0"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[12px] font-semibold text-light-primary dark:text-dark-primary">
                            {r.project.code}
                          </span>
                          <span className="text-[11px] text-light-muted-text dark:text-dark-muted-text">
                            {r.project.category}
                          </span>
                        </div>
                        <p className="font-medium text-light-main-text dark:text-dark-main-text group-hover:text-light-primary dark:group-hover:text-dark-primary truncate mt-0.5">
                          {r.project.title}
                        </p>
                      </button>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="text-[12px] font-medium">
                        {r.project.programme} ·{' '}
                        <span className="capitalize">{r.project.projectType}</span>
                      </p>
                      <p className="text-[11px] text-light-secondary-text dark:text-dark-secondary-text truncate max-w-[180px]">
                        {r.project.teamMembers.length > 0
                          ? r.project.teamMembers.map((m) => m.name.split(' ')[0]).join(', ')
                          : 'No students linked'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="text-[12px] font-medium">{r.project.panel}</p>
                      <p className="font-mono text-[11px] text-light-secondary-text dark:text-dark-secondary-text">
                        {r.project.panelSlot || 'Unscheduled'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`font-mono text-[12px] font-semibold tabular-nums ${
                          r.assignedCount === 0
                            ? 'text-light-danger dark:text-dark-danger'
                            : r.isComplete
                              ? 'text-light-success dark:text-dark-success'
                              : 'text-light-main-text dark:text-dark-main-text'
                        }`}
                      >
                        {r.submittedCount}/{r.assignedCount} locked
                      </span>
                      {r.highVariance && (
                        <p className="text-[10px] font-mono text-light-warning dark:text-dark-warning mt-0.5">
                          Spread {r.spread}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono tabular-nums">
                      {r.aggregatedScore !== null ? (
                        <div>
                          <span className="font-semibold">{r.aggregatedScore}</span>
                          <span className="text-[11px] text-light-muted-text">/{r.maxScore}</span>
                          {r.isPartial && (
                            <p className="text-[10px] text-light-warning dark:text-dark-warning">
                              Partial
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-light-muted-text">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <ProjectStatusBadge status={r.project.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenProject(r.project.id)}
                          className="h-8 px-2.5 rounded-[7px] text-[12px] font-medium border border-light-border dark:border-dark-border hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditProject(r.project.id)}
                          aria-label={`Edit ${r.project.code}`}
                          className="w-8 h-8 rounded-[7px] inline-flex items-center justify-center text-light-secondary-text dark:text-dark-secondary-text hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-light-border dark:border-dark-border flex items-center justify-between text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
              <span className="font-mono tabular-nums">
                Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of{' '}
                {filtered.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="h-8 px-2.5 rounded-[7px] border border-light-border dark:border-dark-border disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="font-mono px-2">
                  {page}/{totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="h-8 px-2.5 rounded-[7px] border border-light-border dark:border-dark-border disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

// ─── 2. Project Details View (Stitch Project Details) ─────────────────

export function ProjectDetailsView({
  projectId,
  onBack,
  onEdit,
  onNavigate,
}: {
  projectId: string | null;
  onBack: () => void;
  onEdit: (id: string) => void;
  onNavigate: (r: AdminRoute) => void;
}) {
  const {
    user,
    projects,
    students,
    assignments,
    evaluations,
    criteria,
    activeCriteria,
    eventConfig,
    auditLogs,
    toast,
  } = usePems();

  const [reopenTarget, setReopenTarget] = useState<Evaluation | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const project = projects.find((p) => p.id === projectId) || null;

  const row = useMemo(() => {
    if (!project) return null;
    const all = buildProjectResults(
      [project],
      assignments,
      evaluations,
      criteria,
      eventConfig.aggregationRule,
      eventConfig.varianceThreshold,
    );
    return all[0] || null;
  }, [
    project,
    assignments,
    evaluations,
    criteria,
    eventConfig.aggregationRule,
    eventConfig.varianceThreshold,
  ]);

  const criterionMeans = useMemo(() => {
    if (!row || row.submittedEvaluations.length === 0) return [];
    return activeCriteria.map((c) => {
      const vals = row.submittedEvaluations
        .map((e) => e.scores[c.id])
        .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      const mean = vals.length > 0 ? round1(vals.reduce((s, v) => s + v, 0) / vals.length) : 0;
      const pct = c.maxMarks > 0 ? Math.round((mean / c.maxMarks) * 100) : 0;
      return { criterion: c, mean, pct };
    });
  }, [row, activeCriteria]);

  const projectLogs = useMemo(() => {
    if (!project) return [];
    return auditLogs
      .filter(
        (l) =>
          l.entityId === project.id ||
          l.entityId.startsWith(`${project.id}__`) ||
          l.entityLabel.includes(project.code),
      )
      .slice(0, 12);
  }, [auditLogs, project]);

  if (!project || !row) {
    return (
      <EmptyState
        icon={<FolderOpen className="w-5 h-5" />}
        title="Project not found"
        description="The selected project may have been removed."
        action={
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold"
          >
            Back to Directory
          </button>
        }
      />
    );
  }

  const handleReopen = async (ev: Evaluation, reason: string) => {
    if (!user?.email) return;
    await reopenEvaluation(ev, reason, {
      email: user.email,
      name: user.displayName || user.email,
      role: 'admin',
      uid: user.uid,
    });
    toast(`Reopened evaluation for ${ev.judgeName}. Audit entry recorded.`, 'info');
  };

  const handleDelete = async () => {
    if (!user?.email) return;
    setDeleting(true);
    try {
      const projAssignments = assignments.filter((a) => a.projectId === project.id);
      await deleteProjectWithCleanup(project, projAssignments, students, {
        email: user.email,
        name: user.displayName || user.email,
        role: 'admin',
        uid: user.uid,
      });
      toast(`Deleted project ${project.code}. Evaluation history preserved.`, 'info');
      onBack();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete project.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const studentById = new Map(students.map((s) => [s.id, s]));

  return (
    <div className="flex flex-col gap-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-light-secondary-text dark:text-dark-secondary-text hover:text-light-main-text dark:hover:text-dark-main-text"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Projects
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('allocation')}
            className="h-9 px-3.5 rounded-[9px] border border-light-border dark:border-dark-border text-[13px] font-medium hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
          >
            Manage Judges
          </button>
          <button
            type="button"
            onClick={() => onEdit(project.id)}
            className="h-9 px-3.5 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit Project
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label="Delete project"
            className="w-9 h-9 rounded-[9px] border border-light-border dark:border-dark-border text-light-danger dark:text-dark-danger hover:bg-light-danger-container dark:hover:bg-dark-danger-container inline-flex items-center justify-center"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4-Col Bento Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Hero Project Card (2 cols) */}
        <section className="md:col-span-2 pems-card p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[12px] font-bold px-2.5 py-0.5 rounded-[6px] bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
                {project.code}
              </span>
              <ProjectStatusBadge status={project.status} />
              <span className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
                {project.programme} · <span className="capitalize">{project.projectType}</span>
              </span>
            </div>
            <h1 className="font-display text-[22px] sm:text-[24px] font-bold tracking-tight leading-snug">
              {project.title}
            </h1>
            <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text leading-relaxed">
              {project.description || 'No project abstract provided.'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-light-border dark:border-dark-border text-[12px]">
            <div>
              <p className="text-light-muted-text dark:text-dark-muted-text">Domain</p>
              <p className="font-medium mt-0.5">{project.category || '—'}</p>
            </div>
            <div>
              <p className="text-light-muted-text dark:text-dark-muted-text">Faculty Guide</p>
              <p className="font-medium mt-0.5">{project.facultyGuide || '—'}</p>
            </div>
            <div>
              <p className="text-light-muted-text dark:text-dark-muted-text">Panel &amp; Room</p>
              <p className="font-medium mt-0.5">
                {project.panel} · {project.room || 'TBD'}
              </p>
            </div>
            <div>
              <p className="text-light-muted-text dark:text-dark-muted-text">Slot</p>
              <p className="font-mono font-medium mt-0.5">{project.panelSlot || 'TBD'}</p>
            </div>
          </div>

          {(project.repoUrl || project.deckUrl) && (
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {project.repoUrl && isSafeHttpUrl(project.repoUrl) && (
                <a
                  href={project.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-[8px] border border-light-border dark:border-dark-border text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                >
                  Repository
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {project.deckUrl && isSafeHttpUrl(project.deckUrl) && (
                <a
                  href={project.deckUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-[8px] border border-light-border dark:border-dark-border text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                >
                  Presentation Deck
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
        </section>

        {/* Score Spread Tile */}
        <section className="pems-card p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display text-[15px] font-semibold">Inter-Judge Spread</h2>
            <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
              Threshold: &ge; {eventConfig.varianceThreshold} marks
            </p>
          </div>
          {row.minScore !== null && row.maxJudgeScore !== null ? (
            <div className="space-y-3">
              <RangeBar
                min={row.minScore}
                max={row.maxJudgeScore}
                current={row.aggregatedScore ?? row.minScore}
                scaleMax={row.maxScore}
                ariaLabel={`Judge scores span ${row.minScore} to ${row.maxJudgeScore} out of ${row.maxScore}`}
              />
              <div className="flex items-center justify-between text-[12px] font-mono tabular-nums">
                <span>Low: {row.minScore}</span>
                <span
                  className={`font-semibold ${
                    row.highVariance
                      ? 'text-light-warning dark:text-dark-warning'
                      : 'text-light-success dark:text-dark-success'
                  }`}
                >
                  Δ {row.spread ?? 0}
                </span>
                <span>High: {row.maxJudgeScore}</span>
              </div>
              {row.highVariance && (
                <p className="text-[11px] text-light-warning dark:text-dark-warning flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  High variance — consider panel moderation.
                </p>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text py-6 text-center">
              Awaiting submitted evaluations.
            </p>
          )}
        </section>

        {/* Signature Solid-Primary Final Score Tile */}
        <section className="rounded-[18px] p-5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide opacity-85">
              {row.isComplete
                ? 'Complete · Official'
                : row.isPartial
                  ? 'Partial · Incomplete'
                  : 'Awaiting Scores'}
            </span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-[5px] bg-white/15 dark:bg-black/15 tabular-nums">
              {row.submittedCount}/{row.assignedCount}
            </span>
          </div>
          <div>
            <p className="font-mono text-[38px] font-bold leading-none tabular-nums">
              {row.aggregatedScore !== null ? row.aggregatedScore : '—'}
              <span className="text-[16px] opacity-80">/{row.maxScore}</span>
            </p>
            <p className="text-[12px] opacity-85 mt-1.5">
              {row.percentage !== null ? `${row.percentage}% · ` : ''}
              {row.gradeBand}
            </p>
          </div>
          <p className="text-[11px] opacity-75">
            Rule: {getAggregationLabel(eventConfig.aggregationRule)}
          </p>
        </section>
      </div>

      {/* Independent Judge Evaluations + Rubric Split & Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Independent Judge Records (7 cols) */}
        <section className="lg:col-span-7 pems-card p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[17px] font-semibold">
                Independent Judge Evaluations
              </h2>
              <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
                Each examiner submits an isolated, locked scoring record.
              </p>
            </div>
          </div>

          {row.evaluations.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-light-secondary-text dark:text-dark-secondary-text">
              No judges assigned to this project yet.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {row.evaluations.map((ev) => {
                const isCurrentlyAssigned = project.assignedJudgeIds.includes(ev.judgeId);
                return (
                  <article
                    key={ev.id}
                    className="p-4 rounded-[12px] bg-light-surface-secondary/60 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-[14px] font-semibold">{ev.judgeName}</p>
                          <EvalStatusBadge status={ev.status} />
                          {!isCurrentlyAssigned && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-[4px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-light-muted-text">
                              Historical (Unassigned)
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[11px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
                          {ev.submittedAt
                            ? `Locked ${formatTimestamp(ev.submittedAt)} · Rev #${ev.revisionCount || 1}`
                            : `Updated ${formatTimestamp(ev.updatedAt)}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[18px] font-bold tabular-nums">
                          {ev.status === 'pending' ? '—' : ev.totalScore}
                          <span className="text-[12px] font-normal text-light-muted-text">
                            /{ev.maxScore}
                          </span>
                        </span>
                        {ev.status === 'submitted' && (
                          <button
                            type="button"
                            onClick={() => setReopenTarget(ev)}
                            className="h-8 px-2.5 rounded-[7px] border border-light-border dark:border-dark-border text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-light-surface dark:hover:bg-dark-surface"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reopen
                          </button>
                        )}
                      </div>
                    </div>

                    {Object.keys(ev.scores).length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-light-border dark:border-dark-border">
                        {activeCriteria.map((c) => (
                          <div
                            key={c.id}
                            className="px-2.5 py-1.5 rounded-[7px] bg-light-surface dark:bg-dark-surface text-[11px] flex items-center justify-between gap-2"
                          >
                            <span className="truncate text-light-secondary-text dark:text-dark-secondary-text">
                              {c.name}
                            </span>
                            <span className="font-mono font-semibold tabular-nums shrink-0">
                              {ev.scores[c.id] ?? '—'}/{c.maxMarks}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {ev.feedback && (
                      <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text leading-relaxed">
                        <span className="font-semibold text-light-main-text dark:text-dark-main-text">
                          Feedback:{' '}
                        </span>
                        {ev.feedback}
                      </p>
                    )}

                    {ev.status === 'reopened' && ev.reopenedReason && (
                      <p className="text-[11px] px-2.5 py-1.5 rounded-[7px] bg-light-danger-container/60 dark:bg-dark-danger-container/60 text-light-on-danger-container dark:text-dark-on-danger-container">
                        Reopened by {ev.reopenedBy}: {ev.reopenedReason}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Rubric Split, Team Roster, Audit Log (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Rubric Split */}
          <section className="pems-card p-5 flex flex-col gap-3.5">
            <h2 className="font-display text-[15px] font-semibold">Rubric Breakdown (Mean)</h2>
            {criterionMeans.length === 0 ? (
              <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text">
                Awaiting submitted judge marks.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {criterionMeans.map(({ criterion, mean, pct }) => (
                  <div key={criterion.id} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[12px] gap-2">
                      <span className="truncate font-medium">{criterion.name}</span>
                      <span className="font-mono tabular-nums text-light-secondary-text dark:text-dark-secondary-text shrink-0">
                        {mean}/{criterion.maxMarks}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-light-surface-secondary dark:bg-dark-surface-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full bg-light-accent dark:bg-dark-accent"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Student Team Roster */}
          <section className="pems-card p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-semibold">Student Roster</h2>
              <span className="font-mono text-[11px] text-light-secondary-text dark:text-dark-secondary-text">
                {project.teamMembers.length} member(s)
              </span>
            </div>
            {project.teamMembers.length === 0 ? (
              <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text">
                No students linked. Edit project to attach from the central Student Directory.
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-light-border dark:divide-dark-border">
                {project.teamMembers.map((m) => {
                  const full = studentById.get(m.studentId);
                  return (
                    <div key={m.studentId} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium truncate">{m.name}</p>
                        <p className="font-mono text-[11px] text-light-secondary-text dark:text-dark-secondary-text">
                          {m.registerNo} {full?.email ? `· ${full.email}` : ''}
                        </p>
                      </div>
                      <span className="text-[11px] px-2 py-0.5 rounded-[5px] bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-secondary-text dark:text-dark-secondary-text shrink-0">
                        {m.role}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Project Audit Trail */}
          <section className="pems-card p-5 flex flex-col gap-3">
            <h2 className="font-display text-[15px] font-semibold">Audit Trail</h2>
            {projectLogs.length === 0 ? (
              <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
                No audit entries recorded for this project yet.
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-light-border dark:divide-dark-border max-h-60 overflow-y-auto">
                {projectLogs.map((l) => (
                  <div key={l.id} className="py-2 first:pt-0 last:pb-0 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-light-primary dark:text-dark-primary">
                        {l.action}
                      </span>
                      <span className="font-mono text-[10px] text-light-muted-text">
                        {formatTimestamp(l.timestamp)}
                      </span>
                    </div>
                    <p className="text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
                      {l.details}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <ReopenEvaluationModal
        evaluation={reopenTarget}
        onClose={() => setReopenTarget(null)}
        onConfirm={handleReopen}
      />

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${project.code}?`}
        description="Active assignments and student links will be detached. Any previously submitted evaluation documents remain preserved for audit integrity."
        maxWidth="max-w-sm"
      >
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setConfirmDelete(false)}
            className="h-9 px-3.5 rounded-[8px] border border-light-border dark:border-dark-border text-[13px]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleDelete}
            className="h-9 px-3.5 rounded-[8px] bg-light-danger dark:bg-dark-danger text-light-on-danger dark:text-dark-on-danger text-[13px] font-semibold disabled:opacity-60"
          >
            {deleting ? 'Deleting...' : 'Delete Project'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

// ─── 3. Add / Edit Project Form View (Stitch Add/Edit Project) ────────

export function ProjectFormView({
  projectId,
  onCancel,
  onSaved,
}: {
  projectId: string | null;
  onCancel: () => void;
  onSaved: (savedId: string) => void;
}) {
  const {
    user,
    projects,
    students,
    judges,
    assignments,
    eventConfig,
    activeMaxMarks,
    toast,
  } = usePems();

  const existing: Project | undefined = projectId
    ? projects.find((p) => p.id === projectId)
    : undefined;

  const [code, setCode] = useState(existing?.code || formatNextProjectCode(projects));
  const [title, setTitle] = useState(existing?.title || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [category, setCategory] = useState(existing?.category || 'Machine Learning');
  const [programme, setProgramme] = useState<Programme>(existing?.programme || 'M.Sc');
  const [cohort, setCohort] = useState(existing?.cohort || 'II M.Sc. Data Science');
  const [academicYear, setAcademicYear] = useState(
    existing?.academicYear || eventConfig.academicYear,
  );
  const [projectType, setProjectType] = useState<ProjectType>(existing?.projectType || 'team');
  const [facultyGuide, setFacultyGuide] = useState(existing?.facultyGuide || '');
  const [panel, setPanel] = useState(existing?.panel || 'Panel A');
  const [panelSlot, setPanelSlot] = useState(existing?.panelSlot || '10:00 – 10:25');
  const [room, setRoom] = useState(existing?.room || 'Analytics Lab 2');
  const [repoUrl, setRepoUrl] = useState(existing?.repoUrl || '');
  const [deckUrl, setDeckUrl] = useState(existing?.deckUrl || '');
  const [status, setStatus] = useState<ProjectStatus>(existing?.status || 'scheduled');
  const [teamMembers, setTeamMembers] = useState<TeamMemberSummary[]>(existing?.teamMembers || []);
  const [assignedJudgeIds, setAssignedJudgeIds] = useState<string[]>(
    existing?.assignedJudgeIds || [],
  );

  const [studentQuery, setStudentQuery] = useState('');
  const [quickStuOpen, setQuickStuOpen] = useState(false);
  const [qsReg, setQsReg] = useState('');
  const [qsName, setQsName] = useState('');
  const [qsEmail, setQsEmail] = useState('');
  const [qsPhone, setQsPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (existing) {
      setCode(existing.code);
      setTitle(existing.title);
      setDescription(existing.description);
      setCategory(existing.category);
      setProgramme(existing.programme);
      setCohort(existing.cohort);
      setAcademicYear(existing.academicYear);
      setProjectType(existing.projectType);
      setFacultyGuide(existing.facultyGuide);
      setPanel(existing.panel);
      setPanelSlot(existing.panelSlot);
      setRoom(existing.room);
      setRepoUrl(existing.repoUrl);
      setDeckUrl(existing.deckUrl);
      setStatus(existing.status);
      setTeamMembers(existing.teamMembers);
      setAssignedJudgeIds(existing.assignedJudgeIds);
    }
  }, [existing?.id]);

  const judgeLoadMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of assignments) {
      map.set(a.judgeId, (map.get(a.judgeId) || 0) + 1);
    }
    return map;
  }, [assignments]);

  const availableStudents = useMemo(() => {
    const selectedIds = new Set(teamMembers.map((m) => m.studentId));
    const q = studentQuery.trim().toLowerCase();
    return students
      .filter((s) => !selectedIds.has(s.id))
      .filter((s) => !s.projectId || s.projectId === existing?.id)
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.registerNo.toLowerCase().includes(q) ||
          s.cohort.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [students, teamMembers, studentQuery, existing?.id]);

  const addMember = (s: { id: string; registerNo: string; name: string }) => {
    const maxMembers = projectType === 'individual' ? 1 : VALIDATION_LIMITS.MAX_TEAM_MEMBERS;
    if (teamMembers.length >= maxMembers) {
      toast(
        projectType === 'individual'
          ? 'Individual projects can only have 1 student. Switch to Team type to add more.'
          : `Maximum ${VALIDATION_LIMITS.MAX_TEAM_MEMBERS} students per project.`,
        'info',
      );
      return;
    }
    setTeamMembers((prev) => [
      ...prev,
      {
        studentId: s.id,
        registerNo: s.registerNo,
        name: s.name,
        role: prev.length === 0 ? 'Lead' : 'Member',
      },
    ]);
  };

  const handleQuickAddStudent = async () => {
    if (!qsReg.trim() || !qsName.trim() || !user?.email) return;
    try {
      const id = await saveStudent(
        {
          registerNo: qsReg.trim(),
          name: qsName.trim(),
          department: eventConfig.department,
          cohort,
          academicYear,
          email: qsEmail.trim() || `${qsReg.trim().toLowerCase()}@loyolacollege.edu`,
          phone: qsPhone.trim(),
          projectId: '',
          projectCode: '',
        },
        { email: user.email, name: user.displayName || user.email, role: 'admin', uid: user.uid },
      );
      addMember({ id, registerNo: qsReg.trim(), name: qsName.trim() });
      setQsReg('');
      setQsName('');
      setQsEmail('');
      setQsPhone('');
      setQuickStuOpen(false);
      toast('Student created and attached to roster.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create student.', 'error');
    }
  };

  const toggleJudge = (jid: string) => {
    setAssignedJudgeIds((prev) =>
      prev.includes(jid) ? prev.filter((id) => id !== jid) : [...prev, jid],
    );
  };

  const readiness = [
    { label: 'Valid Project Code & Title', ok: Boolean(code.trim() && title.trim().length >= 3) },
    { label: 'Abstract & Domain', ok: Boolean(description.trim().length >= 10 && category.trim()) },
    { label: 'At least 1 student linked', ok: teamMembers.length >= 1 },
    {
      label: `Min ${eventConfig.minJudgesPerProject} judges assigned`,
      ok: assignedJudgeIds.length >= eventConfig.minJudgesPerProject,
    },
  ];
  const readyCount = readiness.filter((r) => r.ok).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!user?.email) return;
    if (!VALIDATION_LIMITS.CODE_PATTERN.test(code.trim())) {
      setError('Project code may only contain letters, numbers, hyphens, and underscores.');
      return;
    }
    if (title.trim().length < 3) {
      setError('Project title must be at least 3 characters.');
      return;
    }
    if (!isSafeHttpUrl(repoUrl) || !isSafeHttpUrl(deckUrl)) {
      setError('Repository and deck URLs must start with https:// or http://');
      return;
    }
    const duplicateCode = projects.some(
      (p) => p.code.toLowerCase() === code.trim().toLowerCase() && p.id !== existing?.id,
    );
    if (duplicateCode) {
      setError(`Project code "${code.trim()}" is already registered.`);
      return;
    }

    setSaving(true);
    try {
      const savedId = await saveProjectWithSync(
        {
          code: code.trim(),
          title,
          description,
          category,
          department: eventConfig.department,
          cohort,
          programme,
          academicYear,
          projectType,
          facultyGuide,
          panel,
          panelSlot,
          room,
          repoUrl,
          deckUrl,
          status:
            status === 'scheduled' && assignedJudgeIds.length > 0 ? 'in_progress' : status,
          teamMembers: projectType === 'individual' ? teamMembers.slice(0, 1) : teamMembers,
          assignedJudgeIds,
        },
        judges,
        students,
        assignments,
        activeMaxMarks,
        { email: user.email, name: user.displayName || user.email, role: 'admin', uid: user.uid },
        existing,
      );
      toast(
        existing ? `Updated project ${code.trim()}.` : `Registered project ${code.trim()}.`,
        'success',
      );
      onSaved(savedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-light-secondary-text dark:text-dark-secondary-text hover:text-light-main-text dark:hover:text-dark-main-text"
        >
          <ArrowLeft className="w-4 h-4" />
          Cancel &amp; Return
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 px-4 rounded-[9px] border border-light-border dark:border-dark-border text-[13px] font-medium"
          >
            Discard
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-hover dark:hover:bg-dark-primary-hover text-[13px] font-semibold disabled:opacity-60"
          >
            {saving ? 'Saving...' : existing ? 'Save Project Changes' : 'Register Project'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-[10px] bg-light-danger-container dark:bg-dark-danger-container text-light-on-danger-container dark:text-dark-on-danger-container text-[13px] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Metadata + Roster + Judges (8 cols) */}
        <div className="xl:col-span-8 flex flex-col gap-5">
          {/* Core Details */}
          <section className="pems-card p-6 flex flex-col gap-4">
            <h1 className="font-display text-[19px] font-bold tracking-tight">
              {existing ? `Edit ${existing.code}` : 'Register New Academic Project'}
            </h1>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium">Project Code *</span>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="DS-2026-025"
                  className={`${INPUT_CLS} font-mono`}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium">Programme *</span>
                <select
                  value={programme}
                  onChange={(e) => {
                    const p = e.target.value as Programme;
                    setProgramme(p);
                    setCohort(p === 'M.Sc' ? 'II M.Sc. Data Science' : 'III B.Sc. Data Science');
                  }}
                  className={SELECT_CLS}
                >
                  <option value="M.Sc">M.Sc. Data Science</option>
                  <option value="B.Sc">B.Sc. Data Science</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium">Project Type *</span>
                <select
                  value={projectType}
                  onChange={(e) => setProjectType(e.target.value as ProjectType)}
                  className={SELECT_CLS}
                >
                  <option value="team">Team Project</option>
                  <option value="individual">Individual Project</option>
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium">Project Title *</span>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.PROJECT_TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Multimodal Clinical Risk Prediction Using Graph Neural Networks"
                className={INPUT_CLS}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium">Abstract / Description</span>
              <textarea
                rows={4}
                maxLength={VALIDATION_LIMITS.PROJECT_DESC_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Summarise the problem statement, dataset, methodology, and expected academic or real-world impact..."
                className={TEXTAREA_CLS}
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium">Domain / Category</span>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="NLP, Computer Vision, FinTech..."
                  className={INPUT_CLS}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium">Faculty Guide</span>
                <input
                  type="text"
                  value={facultyGuide}
                  onChange={(e) => setFacultyGuide(e.target.value)}
                  placeholder="e.g. Dr. Priya Sundaram"
                  className={INPUT_CLS}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium">Status</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                  className={SELECT_CLS}
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="in_progress">In Progress</option>
                  <option value="evaluating">Evaluating</option>
                  <option value="finalized">Finalized</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium">Panel</span>
                <input
                  type="text"
                  value={panel}
                  onChange={(e) => setPanel(e.target.value)}
                  placeholder="Panel A"
                  className={INPUT_CLS}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium">Presentation Slot</span>
                <input
                  type="text"
                  value={panelSlot}
                  onChange={(e) => setPanelSlot(e.target.value)}
                  placeholder="10:00 – 10:25"
                  className={`${INPUT_CLS} font-mono`}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium">Room / Lab</span>
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Analytics Lab 2"
                  className={INPUT_CLS}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium">Repository URL (optional)</span>
                <input
                  type="url"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/..."
                  className={INPUT_CLS}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium">Slide Deck URL (optional)</span>
                <input
                  type="url"
                  value={deckUrl}
                  onChange={(e) => setDeckUrl(e.target.value)}
                  placeholder="https://..."
                  className={INPUT_CLS}
                />
              </label>
            </div>
          </section>

          {/* Student Roster Picker */}
          <section className="pems-card p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-light-accent dark:text-dark-accent" />
                <h2 className="font-display text-[16px] font-semibold">Student Roster</h2>
              </div>
              <button
                type="button"
                onClick={() => setQuickStuOpen((v) => !v)}
                className="h-8 px-3 rounded-[8px] border border-light-border dark:border-dark-border text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Quick-Add New Student
              </button>
            </div>

            {quickStuOpen && (
              <div className="p-4 rounded-[12px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={qsReg}
                  onChange={(e) => setQsReg(e.target.value.toUpperCase())}
                  placeholder="Register No (e.g. 24PDS031)"
                  className={`${INPUT_CLS} h-9 text-[13px] font-mono`}
                />
                <input
                  type="text"
                  value={qsName}
                  onChange={(e) => setQsName(e.target.value)}
                  placeholder="Full Student Name"
                  className={`${INPUT_CLS} h-9 text-[13px]`}
                />
                <input
                  type="email"
                  value={qsEmail}
                  onChange={(e) => setQsEmail(e.target.value)}
                  placeholder="Email address"
                  className={`${INPUT_CLS} h-9 text-[13px]`}
                />
                <div className="flex gap-2">
                  <input
                    type="tel"
                    value={qsPhone}
                    onChange={(e) => setQsPhone(e.target.value)}
                    placeholder="Phone (optional)"
                    className={`${INPUT_CLS} h-9 text-[13px]`}
                  />
                  <button
                    type="button"
                    onClick={handleQuickAddStudent}
                    className="h-9 px-3 rounded-[8px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[12px] font-semibold shrink-0"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}

            {/* Selected Members */}
            {teamMembers.length > 0 && (
              <div className="flex flex-col gap-2">
                {teamMembers.map((m, idx) => (
                  <div
                    key={m.studentId}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[10px] bg-light-primary-container/40 dark:bg-dark-primary-container/50 border border-light-primary/30 dark:border-dark-primary/30"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold truncate">{m.name}</p>
                      <p className="font-mono text-[11px] text-light-secondary-text dark:text-dark-secondary-text">
                        {m.registerNo}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={m.role}
                        onChange={(e) => {
                          const next = [...teamMembers];
                          next[idx] = { ...m, role: e.target.value };
                          setTeamMembers(next);
                        }}
                        className="h-8 px-2 rounded-[6px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-[12px]"
                      >
                        <option value="Lead">Lead</option>
                        <option value="Member">Member</option>
                        <option value="Presenter">Presenter</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setTeamMembers((prev) => prev.filter((x) => x.studentId !== m.studentId))
                        }
                        aria-label={`Remove ${m.name}`}
                        className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-light-danger dark:text-dark-danger hover:bg-light-danger-container dark:hover:bg-dark-danger-container"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Reusable Directory Search */}
            <div className="flex flex-col gap-2">
              <input
                type="search"
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="Search unassigned students from central directory..."
                className={`${INPUT_CLS} h-9 text-[13px]`}
              />
              {availableStudents.length === 0 ? (
                <p className="text-[12px] text-light-muted-text dark:text-dark-muted-text py-2">
                  No unassigned students match your search. Use Quick-Add above to register one.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto">
                  {availableStudents.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => addMember(s)}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] border border-light-border dark:border-dark-border hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary text-left text-[12px]"
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">{s.name}</p>
                        <p className="font-mono text-[10px] text-light-secondary-text dark:text-dark-secondary-text">
                          {s.registerNo} · {s.cohort}
                        </p>
                      </div>
                      <Plus className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Judge Assignment Picker */}
          <section className="pems-card p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[16px] font-semibold">Assign Judges</h2>
              <span className="font-mono text-[12px] text-light-secondary-text dark:text-dark-secondary-text tabular-nums">
                {assignedJudgeIds.length} selected
              </span>
            </div>
            {judges.length === 0 ? (
              <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text">
                No judges registered yet. You can register judges later in the Judge Directory.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {judges
                  .filter((j) => j.active || assignedJudgeIds.includes(j.id))
                  .map((j) => {
                    const selected = assignedJudgeIds.includes(j.id);
                    const load = judgeLoadMap.get(j.id) || 0;
                    const isGuideConflict =
                      facultyGuide.trim().length > 2 &&
                      j.name.toLowerCase().includes(facultyGuide.trim().toLowerCase());
                    return (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => toggleJudge(j.id)}
                        className={`p-3 rounded-[10px] border text-left transition-colors flex items-center justify-between gap-3 ${
                          selected
                            ? 'bg-light-primary-container/60 dark:bg-dark-primary-container border-light-primary dark:border-dark-primary'
                            : 'bg-light-surface-secondary/40 dark:bg-dark-surface-secondary/50 border-light-border dark:border-dark-border hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold truncate">{j.name}</p>
                          <p className="text-[11px] text-light-secondary-text dark:text-dark-secondary-text truncate">
                            {j.panel} · {j.affiliation} ·{' '}
                            <span className="font-mono">{load}/{j.targetLoad}</span>
                          </p>
                          {isGuideConflict && (
                            <p className="text-[10px] text-light-warning dark:text-dark-warning font-medium mt-0.5">
                              Matches Faculty Guide
                            </p>
                          )}
                        </div>
                        <span
                          className={`w-5 h-5 rounded-[5px] border flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-light-primary dark:bg-dark-primary border-light-primary dark:border-dark-primary text-light-on-primary dark:text-dark-on-primary'
                              : 'border-light-border dark:border-dark-border'
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Readiness Solid-Primary Tile (4 cols) */}
        <aside className="xl:col-span-4 xl:sticky xl:top-20 flex flex-col gap-4">
          <section className="rounded-[18px] p-6 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex flex-col gap-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
                Configuration Readiness
              </p>
              <p className="font-mono text-[36px] font-bold leading-none tabular-nums mt-2">
                {readyCount}/{readiness.length}
              </p>
            </div>
            <ul className="flex flex-col gap-2.5 text-[13px]">
              {readiness.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${item.ok ? 'opacity-100' : 'opacity-35'}`}
                  />
                  <span className={item.ok ? 'font-medium' : 'opacity-75'}>{item.label}</span>
                </li>
              ))}
            </ul>
            <p className="text-[11px] opacity-80 leading-relaxed pt-3 border-t border-white/20 dark:border-black/15">
              Unassigning a judge removes their active allocation while preserving any prior
              submitted evaluation record for audit compliance.
            </p>
          </section>
        </aside>
      </div>
    </form>
  );
}
