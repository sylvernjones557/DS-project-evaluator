import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FolderOpen,
  History,
  Lock,
  Megaphone,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { usePems } from '../../context/PemsContext';
import { assignmentDocId } from '../../lib/firebase';
import {
  saveOrSubmitEvaluation,
  updateOwnJudgeProfile,
} from '../../lib/pemsService';
import {
  formatTimestamp,
  getGradeBand,
  isSafeHttpUrl,
  round1,
  round2,
} from '../../lib/scoring';
import type {
  EvaluationStatus,
  JudgeRoute,
  Recommendation,
} from '../../types/pems';
import { VALIDATION_LIMITS } from '../../types/pems';
import {
  EmptyState,
  EvalStatusBadge,
  INPUT_CLS,
  Modal,
  SELECT_CLS,
  SemicircleGauge,
  TEXTAREA_CLS,
} from '../ui/Primitives';

/** Shared helper scoping data strictly to the active examiner */
function useJudgeScope() {
  const ctx = usePems();
  const { activeJudge, projects, assignments, evaluations } = ctx;

  const myAssignments = useMemo(
    () => (activeJudge ? assignments.filter((a) => a.judgeId === activeJudge.id) : []),
    [assignments, activeJudge],
  );
  const myProjectIds = useMemo(
    () => new Set(myAssignments.map((a) => a.projectId)),
    [myAssignments],
  );
  const myProjects = useMemo(
    () => projects.filter((p) => myProjectIds.has(p.id)),
    [projects, myProjectIds],
  );
  const myEvaluations = useMemo(
    () => (activeJudge ? evaluations.filter((e) => e.judgeId === activeJudge.id) : []),
    [evaluations, activeJudge],
  );
  const evalByProject = useMemo(() => {
    const map = new Map<string, (typeof myEvaluations)[number]>();
    myEvaluations.forEach((e) => map.set(e.projectId, e));
    return map;
  }, [myEvaluations]);

  return {
    ...ctx,
    myAssignments,
    myProjects,
    myEvaluations,
    evalByProject,
  };
}

// ─── 1. Judge Dashboard View ──────────────────────────────────────────

export function JudgeDashboardView({
  onNavigate,
  onOpenProject,
}: {
  onNavigate: (r: JudgeRoute) => void;
  onOpenProject: (projectId: string, evaluate?: boolean) => void;
}) {
  const {
    activeJudge,
    eventConfig,
    announcements,
    activeCriteria,
    activeMaxMarks,
    myProjects,
    myAssignments,
    evalByProject,
  } = useJudgeScope();

  if (!activeJudge) {
    return (
      <EmptyState
        icon={<FolderOpen className="w-5 h-5" />}
        title="No judge profile available"
        description="Register at least one judge in the Admin Judge Directory to preview the examiner workspace."
      />
    );
  }

  const submitted = myAssignments.filter((a) => a.status === 'submitted').length;
  const draft = myAssignments.filter((a) => a.status === 'draft').length;
  const reopened = myAssignments.filter((a) => a.status === 'reopened').length;
  const pending = Math.max(0, myAssignments.length - submitted - draft - reopened);
  const pct =
    myAssignments.length > 0 ? Math.round((submitted / myAssignments.length) * 100) : 0;

  const pendingQueue = myProjects.filter((p) => {
    const st = evalByProject.get(p.id)?.status || 'pending';
    return st !== 'submitted';
  });
  const nextProject = pendingQueue[0] || null;

  const judgeNotices = announcements.filter(
    (a) => a.active && (a.audience === 'all' || a.audience === 'judges'),
  );

  return (
    <div className="flex flex-col gap-5">
      {/* 4-Column Bento Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <section className="md:col-span-2 pems-card p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
                {activeJudge.panel} · {activeJudge.affiliation} Examiner
              </p>
              <h1 className="font-display text-[25px] font-bold tracking-tight mt-0.5 truncate">
                Welcome, {activeJudge.name}
              </h1>
              <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-1">
                {eventConfig.title} · {eventConfig.presentationDate}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-mono text-[32px] font-bold leading-none tabular-nums">
                {submitted}
                <span className="text-[16px] text-light-muted-text">/{myAssignments.length}</span>
              </p>
              <p className="text-[11px] text-light-secondary-text mt-1">Submitted</p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-4 border-t border-light-border dark:border-dark-border text-center">
            <div className="p-2.5 rounded-[9px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary">
              <p className="font-mono text-[18px] font-bold tabular-nums">{myAssignments.length}</p>
              <p className="text-[11px] text-light-secondary-text">Assigned</p>
            </div>
            <div className="p-2.5 rounded-[9px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary">
              <p className="font-mono text-[18px] font-bold tabular-nums text-light-warning dark:text-dark-warning">
                {pending}
              </p>
              <p className="text-[11px] text-light-secondary-text">Pending</p>
            </div>
            <div className="p-2.5 rounded-[9px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary">
              <p className="font-mono text-[18px] font-bold tabular-nums text-light-primary dark:text-dark-primary">
                {draft + reopened}
              </p>
              <p className="text-[11px] text-light-secondary-text">Draft</p>
            </div>
            <div className="p-2.5 rounded-[9px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary">
              <p className="font-mono text-[18px] font-bold tabular-nums text-light-success dark:text-dark-success">
                {submitted}
              </p>
              <p className="text-[11px] text-light-secondary-text">Locked</p>
            </div>
          </div>
        </section>

        <section className="pems-card p-5 flex flex-col justify-between">
          <h2 className="font-display text-[15px] font-semibold">My Progress</h2>
          <SemicircleGauge
            percent={pct}
            valueLabel={String(pct)}
            subLabel={`${submitted} of ${myAssignments.length} finalized`}
          />
        </section>

        {/* Featured Solid-Primary Panel Cutoff CTA */}
        <section className="rounded-[18px] p-5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex flex-col justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
              Lock Cutoff · {eventConfig.lockDeadline || '16:00 IST'}
            </p>
            <p className="font-display text-[19px] font-bold leading-snug mt-2">
              {nextProject ? `Next: ${nextProject.code}` : 'All Evaluations Complete'}
            </p>
            <p className="text-[12px] opacity-85 line-clamp-2 mt-1">
              {nextProject
                ? nextProject.title
                : 'Thank you. Every assigned project evaluation has been submitted and locked.'}
            </p>
          </div>
          <div className="text-[11px] font-mono opacity-80">
            Rubric: {activeCriteria.length} criteria · {activeMaxMarks} max marks
          </div>
          {nextProject ? (
            <button
              type="button"
              onClick={() => onOpenProject(nextProject.id, true)}
              className="w-full h-9 px-3 rounded-[9px] bg-light-on-primary dark:bg-dark-on-primary text-light-primary dark:text-dark-primary text-[12px] font-semibold inline-flex items-center justify-between"
            >
              <span>Evaluate Project</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('judge-submitted')}
              className="w-full h-9 px-3 rounded-[9px] bg-light-on-primary dark:bg-dark-on-primary text-light-primary dark:text-dark-primary text-[12px] font-semibold inline-flex items-center justify-between"
            >
              <span>Review Submissions</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </section>
      </div>

      {/* Pending Queue & Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 pems-card p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[17px] font-semibold">Pending Evaluation Queue</h2>
            <button
              type="button"
              onClick={() => onNavigate('judge-projects')}
              className="text-[12px] font-medium text-light-primary dark:text-dark-primary hover:underline"
            >
              View all ({myProjects.length})
            </button>
          </div>
          {pendingQueue.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-light-success dark:text-dark-success" />
              <p className="text-[14px] font-semibold">All assigned projects evaluated</p>
              <p className="text-[12px] text-light-secondary-text">
                Your locked scorecards are available under Submitted Evaluations.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {pendingQueue.map((p) => {
                const ev = evalByProject.get(p.id);
                const st: EvaluationStatus = ev?.status || 'pending';
                return (
                  <div
                    key={p.id}
                    className="p-4 rounded-[12px] bg-light-surface-secondary/60 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[12px] font-semibold text-light-primary dark:text-dark-primary">
                          {p.code}
                        </span>
                        <EvalStatusBadge status={st} />
                        <span className="font-mono text-[11px] text-light-muted-text">
                          {p.panelSlot} · {p.room}
                        </span>
                      </div>
                      <p className="text-[14px] font-semibold truncate mt-1">{p.title}</p>
                      {st === 'reopened' && ev?.reopenedReason && (
                        <p className="text-[11px] text-light-danger dark:text-dark-danger mt-0.5">
                          Reopened: {ev.reopenedReason}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenProject(p.id, false)}
                        className="h-9 px-3 rounded-[8px] border border-light-border dark:border-dark-border text-[12px] font-medium hover:bg-light-surface dark:hover:bg-dark-surface"
                      >
                        Brief
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProject(p.id, true)}
                        className="h-9 px-3.5 rounded-[8px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[12px] font-semibold"
                      >
                        {st === 'draft' || st === 'reopened' ? 'Resume' : 'Evaluate'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 pems-card p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-light-primary dark:text-dark-primary" />
            <h2 className="font-display text-[17px] font-semibold">Coordinator Notices</h2>
          </div>
          {judgeNotices.length === 0 ? (
            <p className="text-[13px] text-light-secondary-text py-6">
              No active announcements right now.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {judgeNotices.map((a) => (
                <article
                  key={a.id}
                  className="p-3.5 rounded-[10px] bg-light-surface-secondary/60 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border"
                >
                  <p className="text-[13px] font-semibold">{a.title}</p>
                  <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text mt-1 leading-relaxed">
                    {a.body}
                  </p>
                </article>
              ))}
            </div>
          )}
          <div className="mt-auto p-3.5 rounded-[10px] border border-light-border dark:border-dark-border text-[12px] text-light-secondary-text dark:text-dark-secondary-text flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-light-accent dark:text-dark-accent shrink-0 mt-0.5" />
            <span>
              Your evaluations are strictly isolated and private. Peer judges cannot view your marks
              or qualitative feedback.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

// ─── 2. My Assigned Projects View ─────────────────────────────────────

export function JudgeProjectsView({
  onOpenProject,
}: {
  onOpenProject: (projectId: string, evaluate?: boolean) => void;
}) {
  const { myProjects, evalByProject } = useJudgeScope();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EvaluationStatus>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myProjects.filter((p) => {
      const st = evalByProject.get(p.id)?.status || 'pending';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [myProjects, evalByProject, search, statusFilter]);

  return (
    <div className="flex flex-col gap-5">
      <div className="pems-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-light-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assigned project code, title, or domain..."
            className="w-full h-10 pl-9 pr-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
          />
        </div>
        <div className="inline-flex rounded-[8px] bg-light-surface-secondary dark:bg-dark-surface-secondary p-0.5 text-[12px] overflow-x-auto">
          {(['all', 'pending', 'draft', 'reopened', 'submitted'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-[6px] capitalize whitespace-nowrap ${
                statusFilter === tab
                  ? 'bg-light-surface dark:bg-dark-surface font-semibold shadow-2xs'
                  : 'text-light-secondary-text dark:text-dark-secondary-text'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="w-5 h-5" />}
          title="No assigned projects match"
          description="Only projects explicitly assigned to your examiner account appear here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((p) => {
            const ev = evalByProject.get(p.id);
            const st: EvaluationStatus = ev?.status || 'pending';
            const isLocked = st === 'submitted';
            return (
              <article key={p.id} className="pems-card p-5 flex flex-col justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-bold text-light-primary dark:text-dark-primary">
                      {p.code}
                    </span>
                    <EvalStatusBadge status={st} />
                  </div>
                  <h2 className="font-display text-[16px] font-semibold leading-snug">{p.title}</h2>
                  <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text line-clamp-2">
                    {p.description}
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono text-light-muted-text pt-1">
                    <span>{p.programme}</span>
                    <span>{p.category}</span>
                    <span>{p.panelSlot || 'TBD'}</span>
                    <span>{p.room}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-light-border dark:border-dark-border">
                  <span className="font-mono text-[13px] font-semibold tabular-nums">
                    {ev && st !== 'pending' ? `${ev.totalScore}/${ev.maxScore}` : 'Not scored'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProject(p.id, false)}
                      className="h-9 px-3 rounded-[8px] border border-light-border dark:border-dark-border text-[12px] font-medium hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                    >
                      View Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenProject(p.id, true)}
                      className={`h-9 px-3.5 rounded-[8px] text-[12px] font-semibold inline-flex items-center gap-1.5 ${
                        isLocked
                          ? 'bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border'
                          : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      }`}
                    >
                      {isLocked && <Lock className="w-3 h-3" />}
                      {isLocked ? 'View Submitted' : st === 'draft' || st === 'reopened' ? 'Resume Draft' : 'Evaluate'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── 3. Judge Project Details View ────────────────────────────────────

export function JudgeProjectDetailsView({
  projectId,
  onBack,
  onEvaluate,
}: {
  projectId: string | null;
  onBack: () => void;
  onEvaluate: (projectId: string) => void;
}) {
  const { myProjects, evalByProject, eventConfig } = useJudgeScope();
  const project = myProjects.find((p) => p.id === projectId) || null;
  const ev = project ? evalByProject.get(project.id) : undefined;

  if (!project) {
    return (
      <EmptyState
        icon={<FolderOpen className="w-5 h-5" />}
        title="Project unavailable"
        description="This project is not currently assigned to your examiner account."
        action={
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold"
          >
            Back to Assigned Projects
          </button>
        }
      />
    );
  }

  const st: EvaluationStatus = ev?.status || 'pending';
  const isLocked = st === 'submitted';

  return (
    <div className="flex flex-col gap-5 max-w-4xl">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-light-secondary-text hover:text-light-main-text dark:hover:text-dark-main-text"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to My Projects
        </button>
        <button
          type="button"
          onClick={() => onEvaluate(project.id)}
          className="h-10 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-2"
        >
          {isLocked ? <Lock className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
          {isLocked ? 'Open Locked Scorecard' : 'Open Evaluation Workspace'}
        </button>
      </div>

      {st === 'reopened' && ev?.reopenedReason && (
        <div className="p-4 rounded-[12px] bg-light-danger-container/75 dark:bg-dark-danger-container text-light-on-danger-container dark:text-dark-on-danger-container text-[13px] flex items-start gap-2.5">
          <RotateCcw className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Evaluation Reopened by Administrator</p>
            <p className="text-[12px] mt-0.5">Reason: {ev.reopenedReason}</p>
          </div>
        </div>
      )}

      <section className="pems-card p-6 lg:p-7 flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[12px] font-bold px-2.5 py-0.5 rounded-[6px] bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
            {project.code}
          </span>
          <EvalStatusBadge status={st} />
          <span className="text-[12px] text-light-secondary-text">
            {project.programme} · <span className="capitalize">{project.projectType}</span>
          </span>
        </div>
        <h1 className="font-display text-[24px] font-bold tracking-tight leading-snug">
          {project.title}
        </h1>
        <p className="text-[14px] text-light-secondary-text dark:text-dark-secondary-text leading-relaxed">
          {project.description || 'No abstract submitted.'}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 pt-4 border-t border-light-border dark:border-dark-border text-[13px]">
          <div>
            <p className="text-[11px] text-light-muted-text">Domain</p>
            <p className="font-medium mt-0.5">{project.category}</p>
          </div>
          <div>
            <p className="text-[11px] text-light-muted-text">Cohort</p>
            <p className="font-medium mt-0.5">{project.cohort}</p>
          </div>
          <div>
            <p className="text-[11px] text-light-muted-text">Panel &amp; Slot</p>
            <p className="font-mono text-[12px] font-medium mt-0.5">
              {project.panel} · {project.panelSlot}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-light-muted-text">Room / Lab</p>
            <p className="font-medium mt-0.5">{project.room || 'TBD'}</p>
          </div>
        </div>

        {(project.repoUrl || project.deckUrl) && (
          <div className="flex flex-wrap gap-2.5 pt-2">
            {project.repoUrl && isSafeHttpUrl(project.repoUrl) && (
              <a
                href={project.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3.5 rounded-[9px] border border-light-border dark:border-dark-border text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
              >
                Open Source Repository
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {project.deckUrl && isSafeHttpUrl(project.deckUrl) && (
              <a
                href={project.deckUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3.5 rounded-[9px] border border-light-border dark:border-dark-border text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
              >
                Open Presentation Slides
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}
      </section>

      <section className="pems-card p-6 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[16px] font-semibold">Student Team</h2>
          {eventConfig.hideStudentIdentity && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-[5px] bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container">
              Blind Identity Mode
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {project.teamMembers.map((m) => (
            <div
              key={m.studentId}
              className="px-3.5 py-2.5 rounded-[10px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border flex items-center justify-between gap-2"
            >
              <div>
                <p className="text-[13px] font-semibold">
                  {eventConfig.hideStudentIdentity ? `Candidate ${m.registerNo}` : m.name}
                </p>
                <p className="font-mono text-[11px] text-light-muted-text">{m.registerNo}</p>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded-[5px] bg-light-surface dark:bg-dark-surface text-light-secondary-text">
                {m.role}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

// ─── 4. Judge Evaluation + Feedback + Submission Confirmation ─────────

export function JudgeEvaluationWorkspace({
  projectId,
  onBack,
  onSubmitted,
}: {
  projectId: string | null;
  onBack: () => void;
  onSubmitted: () => void;
}) {
  const {
    user,
    isAdmin,
    activeJudge,
    myProjects,
    assignments,
    evalByProject,
    activeCriteria,
    activeMaxMarks,
    eventConfig,
    toast,
  } = useJudgeScope();

  const project = myProjects.find((p) => p.id === projectId) || null;
  const evaluation = project ? evalByProject.get(project.id) : undefined;

  const [step, setStep] = useState<'scores' | 'feedback'>('scores');
  const [scores, setScores] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const [strengths, setStrengths] = useState('');
  const [improvements, setImprovements] = useState('');
  const [recommendation, setRecommendation] = useState<Recommendation>('');
  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    const init: Record<string, string> = {};
    activeCriteria.forEach((c) => {
      const val = evaluation?.scores[c.id];
      init[c.id] = typeof val === 'number' && Number.isFinite(val) ? String(val) : '';
    });
    setScores(init);
    setFeedback(evaluation?.feedback || '');
    setStrengths(evaluation?.strengths || '');
    setImprovements(evaluation?.improvements || '');
    setRecommendation(evaluation?.recommendation || '');
    setValidationError('');
    setConfirmOpen(false);
    setConfirmChecked(false);
  }, [project?.id, evaluation?.id, evaluation?.status, activeCriteria]);

  const parsedStats = useMemo(() => {
    let awarded = 0;
    let scoredCount = 0;
    const errors: Record<string, string> = {};
    const numericScores: Record<string, number> = {};

    for (const c of activeCriteria) {
      const raw = (scores[c.id] ?? '').trim();
      if (raw === '') continue;
      const n = Number(raw);
      if (!Number.isFinite(n)) {
        errors[c.id] = 'Enter a valid number.';
      } else if (n < 0) {
        errors[c.id] = 'Marks cannot be negative.';
      } else if (n > c.maxMarks) {
        errors[c.id] = `Maximum allowed is ${c.maxMarks}.`;
      } else {
        const rounded = round2(n);
        numericScores[c.id] = rounded;
        awarded += rounded;
        scoredCount += 1;
      }
    }
    awarded = round2(awarded);
    const remaining = round2(Math.max(0, activeMaxMarks - awarded));
    const pct = activeMaxMarks > 0 ? round1((awarded / activeMaxMarks) * 100) : 0;
    return { awarded, remaining, pct, scoredCount, errors, numericScores };
  }, [scores, activeCriteria, activeMaxMarks]);

  if (!project || !activeJudge) {
    return (
      <EmptyState
        icon={<FolderOpen className="w-5 h-5" />}
        title="Evaluation unavailable"
        description="Select a project assigned to your examiner account."
        action={
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold"
          >
            Back to Projects
          </button>
        }
      />
    );
  }

  const effectiveEval = evaluation || {
    id: assignmentDocId(project.id, activeJudge.id),
    assignmentId: assignmentDocId(project.id, activeJudge.id),
    projectId: project.id,
    projectCode: project.code,
    projectTitle: project.title,
    judgeId: activeJudge.id,
    judgeName: activeJudge.name,
    judgeEmail: activeJudge.email,
    judgeUid: activeJudge.linkedUid || '',
    status: 'pending' as EvaluationStatus,
    scores: {},
    totalScore: 0,
    maxScore: activeMaxMarks,
    feedback: '',
    strengths: '',
    improvements: '',
    recommendation: '' as Recommendation,
    submittedAt: null,
    reopenedAt: null,
    reopenedBy: '',
    reopenedReason: '',
    revisionCount: 0,
    createdAt: null,
    updatedAt: null,
  };

  const isLocked = effectiveEval.status === 'submitted';

  const adjustScore = (criterionId: string, maxMarks: number, delta: number) => {
    if (isLocked) return;
    const curr = Number(scores[criterionId] || 0);
    const safeCurr = Number.isFinite(curr) ? curr : 0;
    const next = Math.max(0, Math.min(maxMarks, round2(safeCurr + delta)));
    setScores((prev) => ({ ...prev, [criterionId]: String(next) }));
  };

  const handleSaveDraft = async () => {
    if (isLocked || !user?.email) return;
    if (Object.keys(parsedStats.errors).length > 0) {
      setValidationError('Fix highlighted criterion mark errors before saving draft.');
      return;
    }
    setValidationError('');
    setSavingDraft(true);
    try {
      await saveOrSubmitEvaluation(
        {
          evaluation: effectiveEval,
          scores: parsedStats.numericScores,
          maxScore: activeMaxMarks,
          feedback,
          strengths,
          improvements,
          recommendation,
          mode: 'draft',
          isAdminPreview: isAdmin && user.email.toLowerCase() !== activeJudge.email.toLowerCase(),
        },
        {
          email: user.email,
          name: user.displayName || activeJudge.name,
          role: isAdmin ? 'admin' : 'judge',
          uid: user.uid,
        },
      );
      toast(`Draft saved (${parsedStats.awarded}/${activeMaxMarks}).`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save draft.', 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  const openSubmitConfirm = () => {
    if (isLocked) return;
    if (Object.keys(parsedStats.errors).length > 0) {
      setValidationError('Please fix invalid criterion marks before submitting.');
      setStep('scores');
      return;
    }
    if (parsedStats.scoredCount < activeCriteria.length) {
      setValidationError(
        `Please enter marks for all ${activeCriteria.length} active criteria (${parsedStats.scoredCount}/${activeCriteria.length} completed).`,
      );
      setStep('scores');
      return;
    }
    if (eventConfig.requireFeedbackOnSubmit && feedback.trim().length < 8) {
      setValidationError(
        'Overall qualitative feedback (at least 8 characters) is required before locking your evaluation.',
      );
      setStep('feedback');
      return;
    }
    setValidationError('');
    setConfirmChecked(false);
    setConfirmOpen(true);
  };

  const handleFinalSubmit = async () => {
    if (!user?.email || !confirmChecked) return;
    setSubmitting(true);
    try {
      await saveOrSubmitEvaluation(
        {
          evaluation: effectiveEval,
          scores: parsedStats.numericScores,
          maxScore: activeMaxMarks,
          feedback,
          strengths,
          improvements,
          recommendation,
          mode: 'submitted',
          allProjectAssignments: isAdmin
            ? assignments.filter((a) => a.projectId === project.id)
            : undefined,
          isAdminPreview: isAdmin && user.email.toLowerCase() !== activeJudge.email.toLowerCase(),
        },
        {
          email: user.email,
          name: user.displayName || activeJudge.name,
          role: isAdmin ? 'admin' : 'judge',
          uid: user.uid,
        },
      );
      toast(`Final evaluation locked for ${project.code} (${parsedStats.awarded}/${activeMaxMarks}).`, 'success');
      setConfirmOpen(false);
      onSubmitted();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to submit evaluation.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-light-secondary-text hover:text-light-main-text dark:hover:text-dark-main-text"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Project Brief
        </button>

        <div className="inline-flex rounded-[9px] bg-light-surface-secondary dark:bg-dark-surface-secondary p-1 text-[12px] font-medium">
          <button
            type="button"
            onClick={() => setStep('scores')}
            className={`px-3 py-1 rounded-[7px] ${
              step === 'scores'
                ? 'bg-light-surface dark:bg-dark-surface font-semibold shadow-2xs'
                : 'text-light-secondary-text'
            }`}
          >
            1. Rubric Scores ({parsedStats.scoredCount}/{activeCriteria.length})
          </button>
          <button
            type="button"
            onClick={() => setStep('feedback')}
            className={`px-3 py-1 rounded-[7px] ${
              step === 'feedback'
                ? 'bg-light-surface dark:bg-dark-surface font-semibold shadow-2xs'
                : 'text-light-secondary-text'
            }`}
          >
            2. Feedback &amp; Submit
          </button>
        </div>
      </div>

      {/* Locked or Reopened Banner */}
      {isLocked && (
        <div className="p-4 rounded-[12px] bg-light-success-container/75 dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container text-[13px] flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-medium">
            <Lock className="w-4 h-4 shrink-0" />
            This evaluation is permanently locked (Rev #{effectiveEval.revisionCount || 1} ·{' '}
            {formatTimestamp(effectiveEval.submittedAt)}). Only the Administrator can authorize a
            reopen.
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-8 px-3 rounded-[7px] bg-light-surface dark:bg-dark-surface text-light-main-text dark:text-dark-main-text text-[12px] font-semibold inline-flex items-center gap-1.5 print:hidden"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Receipt
          </button>
        </div>
      )}

      {effectiveEval.status === 'reopened' && effectiveEval.reopenedReason && (
        <div className="p-4 rounded-[12px] bg-light-danger-container/75 dark:bg-dark-danger-container text-light-on-danger-container dark:text-dark-on-danger-container text-[13px] flex items-start gap-2">
          <RotateCcw className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Reopened by Administrator:</strong> {effectiveEval.reopenedReason}. Review your
            marks and submit again to lock.
          </span>
        </div>
      )}

      {validationError && (
        <div className="p-3.5 rounded-[10px] bg-light-danger-container dark:bg-dark-danger-container text-light-on-danger-container dark:text-dark-on-danger-container text-[13px] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {validationError}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Main Scoring / Feedback Column (8 cols) */}
        <div className="xl:col-span-8 flex flex-col gap-4">
          <section className="pems-card p-5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[12px] font-bold text-light-primary dark:text-dark-primary">
                {project.code}
              </span>
              <EvalStatusBadge status={effectiveEval.status} />
            </div>
            <h1 className="font-display text-[19px] font-bold mt-1">{project.title}</h1>
            <p className="text-[12px] text-light-secondary-text mt-1">
              {project.programme} · {project.category} ·{' '}
              {project.teamMembers
                .map((m) => (eventConfig.hideStudentIdentity ? m.registerNo : m.name))
                .join(', ')}
            </p>
          </section>

          {step === 'scores' ? (
            <div className="flex flex-col gap-3.5">
              {activeCriteria.map((c, idx) => {
                const rawVal = scores[c.id] ?? '';
                const numVal = Number(rawVal);
                const sliderVal =
                  rawVal !== '' && Number.isFinite(numVal)
                    ? Math.max(0, Math.min(c.maxMarks, numVal))
                    : 0;
                const err = parsedStats.errors[c.id];
                return (
                  <section key={c.id} className="pems-card p-5 flex flex-col gap-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-[5px] bg-light-surface-secondary dark:bg-dark-surface-secondary">
                            C{idx + 1}
                          </span>
                          <h2 className="font-display text-[15px] font-semibold">{c.name}</h2>
                        </div>
                        {c.description && (
                          <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text mt-1">
                            {c.description}
                          </p>
                        )}
                        {c.guidance && (
                          <p className="text-[11px] text-light-muted-text mt-1 italic">
                            Guidance: {c.guidance}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => adjustScore(c.id, c.maxMarks, -0.5)}
                          aria-label={`Decrease ${c.name}`}
                          className="w-8 h-10 rounded-[8px] border border-light-border dark:border-dark-border inline-flex items-center justify-center disabled:opacity-40"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <div className="relative w-24">
                          <input
                            type="number"
                            step="0.5"
                            min={0}
                            max={c.maxMarks}
                            disabled={isLocked}
                            aria-label={`${c.name} marks out of ${c.maxMarks}`}
                            value={rawVal}
                            onChange={(e) =>
                              setScores((prev) => ({ ...prev, [c.id]: e.target.value }))
                            }
                            placeholder="0"
                            className={`w-full h-10 px-2.5 pr-9 rounded-[8px] bg-light-canvas dark:bg-dark-canvas border font-mono text-[15px] font-bold text-right tabular-nums focus:outline-none disabled:opacity-75 ${
                              err
                                ? 'border-light-danger dark:border-dark-danger'
                                : 'border-light-border dark:border-dark-border focus:border-light-primary dark:focus:border-dark-primary'
                            }`}
                          />
                          <span className="font-mono text-[11px] text-light-muted-text absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                            /{c.maxMarks}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => adjustScore(c.id, c.maxMarks, 0.5)}
                          aria-label={`Increase ${c.name}`}
                          className="w-8 h-10 rounded-[8px] border border-light-border dark:border-dark-border inline-flex items-center justify-center disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={c.maxMarks}
                      step={0.5}
                      disabled={isLocked}
                      value={sliderVal}
                      onChange={(e) =>
                        setScores((prev) => ({ ...prev, [c.id]: e.target.value }))
                      }
                      aria-label={`${c.name} slider`}
                      className="w-full accent-light-primary dark:accent-dark-primary cursor-pointer disabled:cursor-not-allowed"
                    />
                    {err && (
                      <p className="text-[11px] text-light-danger dark:text-dark-danger">{err}</p>
                    )}
                  </section>
                );
              })}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep('feedback')}
                  className="h-10 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5"
                >
                  Continue to Feedback
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <section className="pems-card p-6 flex flex-col gap-4">
              <h2 className="font-display text-[17px] font-semibold">
                Qualitative Feedback &amp; Recommendation
              </h2>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium">
                  Overall Examiner Feedback{' '}
                  {eventConfig.requireFeedbackOnSubmit && (
                    <span className="text-light-danger dark:text-dark-danger">*</span>
                  )}
                </span>
                <textarea
                  rows={4}
                  disabled={isLocked}
                  maxLength={VALIDATION_LIMITS.FEEDBACK_MAX}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Provide clear academic evaluation summarizing problem rigor, methodology, and viva defence..."
                  className={TEXTAREA_CLS}
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium">Key Strengths</span>
                  <textarea
                    rows={3}
                    disabled={isLocked}
                    maxLength={VALIDATION_LIMITS.STRENGTHS_MAX}
                    value={strengths}
                    onChange={(e) => setStrengths(e.target.value)}
                    placeholder="Notable technical contributions, dataset curation, clarity..."
                    className={TEXTAREA_CLS}
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium">Areas for Improvement</span>
                  <textarea
                    rows={3}
                    disabled={isLocked}
                    maxLength={VALIDATION_LIMITS.IMPROVEMENTS_MAX}
                    value={improvements}
                    onChange={(e) => setImprovements(e.target.value)}
                    placeholder="Suggested ablation studies, validation benchmarks, deployment scope..."
                    className={TEXTAREA_CLS}
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1.5 max-w-xs">
                <span className="text-[12px] font-medium">Overall Recommendation</span>
                <select
                  disabled={isLocked}
                  value={recommendation}
                  onChange={(e) => setRecommendation(e.target.value as Recommendation)}
                  className={SELECT_CLS}
                >
                  <option value="">Select recommendation</option>
                  <option value="distinction">Distinction (Best Project Contender)</option>
                  <option value="merit">Merit / First Class</option>
                  <option value="pass">Pass / Satisfactory</option>
                  <option value="revise">Revise &amp; Resubmit</option>
                </select>
              </label>
            </section>
          )}
        </div>

        {/* Sticky Live Score Summary Tile (4 cols) */}
        <aside className="xl:col-span-4 xl:sticky xl:top-20 flex flex-col gap-4">
          <section className="rounded-[18px] p-6 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex flex-col gap-4">
            <div className="flex items-start justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
                Awarded Total
              </span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded-[5px] bg-white/15 dark:bg-black/15 tabular-nums">
                {parsedStats.scoredCount}/{activeCriteria.length} scored
              </span>
            </div>
            <div>
              <p className="font-mono text-[42px] font-bold leading-none tabular-nums">
                {parsedStats.awarded}
                <span className="text-[18px] opacity-80">/{activeMaxMarks}</span>
              </p>
              <p className="text-[12px] opacity-90 mt-2">
                {parsedStats.pct}% · {getGradeBand(parsedStats.scoredCount > 0 ? parsedStats.pct : null)}
              </p>
            </div>
            <div className="h-2 rounded-full bg-white/25 dark:bg-black/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-light-on-primary dark:bg-dark-on-primary transition-all"
                style={{ width: `${Math.min(100, parsedStats.pct)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[12px] font-mono opacity-85 tabular-nums">
              <span>Remaining pool</span>
              <span>{parsedStats.remaining} marks</span>
            </div>

            {!isLocked && (
              <div className="flex flex-col gap-2 pt-2 print:hidden">
                <button
                  type="button"
                  disabled={savingDraft}
                  onClick={handleSaveDraft}
                  className="w-full h-10 rounded-[9px] bg-white/15 dark:bg-black/15 hover:bg-white/25 dark:hover:bg-black/25 text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  {savingDraft ? 'Saving Draft...' : 'Save Draft'}
                </button>
                <button
                  type="button"
                  onClick={openSubmitConfirm}
                  className="w-full h-10 rounded-[9px] bg-light-on-primary dark:bg-dark-on-primary text-light-primary dark:text-dark-primary hover:opacity-92 text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-opacity"
                >
                  <Send className="w-4 h-4" />
                  Review &amp; Submit Final
                </button>
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Submission Confirmation Modal (Irreversible Lock Step) */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm & Lock Final Evaluation"
        description={`Review your criterion scores for ${project.code}. Once submitted, your evaluation is locked and cannot be edited unless the Administrator authorizes a reopen.`}
        maxWidth="max-w-lg"
      >
        <div className="flex flex-col gap-4">
          <div className="rounded-[10px] border border-light-border dark:border-dark-border overflow-hidden text-[12px]">
            <div className="divide-y divide-light-border dark:divide-dark-border">
              {activeCriteria.map((c) => (
                <div key={c.id} className="px-3.5 py-2 flex items-center justify-between">
                  <span>{c.name}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {parsedStats.numericScores[c.id] ?? 0}/{c.maxMarks}
                  </span>
                </div>
              ))}
            </div>
            <div className="px-3.5 py-2.5 bg-light-surface-secondary dark:bg-dark-surface-secondary flex items-center justify-between font-semibold">
              <span>Final Total Score</span>
              <span className="font-mono text-[15px] tabular-nums">
                {parsedStats.awarded}/{activeMaxMarks} ({parsedStats.pct}%)
              </span>
            </div>
          </div>

          {feedback && (
            <div className="p-3 rounded-[9px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary text-[12px]">
              <p className="font-semibold mb-1">Feedback Preview</p>
              <p className="text-light-secondary-text dark:text-dark-secondary-text">{feedback}</p>
            </div>
          )}

          <label className="flex items-start gap-2.5 text-[12px] cursor-pointer">
            <input
              type="checkbox"
              checked={confirmChecked}
              onChange={(e) => setConfirmChecked(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I confirm these marks represent my independent academic evaluation and understand this
              record will be <strong>locked</strong> upon submission.
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="h-10 px-4 rounded-[9px] border border-light-border dark:border-dark-border text-[13px]"
            >
              Back to Edit
            </button>
            <button
              type="button"
              disabled={!confirmChecked || submitting}
              onClick={handleFinalSubmit}
              className="h-10 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5" />
              {submitting ? 'Locking...' : 'Lock & Submit Final Evaluation'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── 5. Submitted Evaluations Archive ─────────────────────────────────

export function JudgeSubmittedView({
  onOpenProject,
}: {
  onOpenProject: (projectId: string, evaluate?: boolean) => void;
}) {
  const { myEvaluations, activeCriteria } = useJudgeScope();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const submitted = useMemo(
    () =>
      myEvaluations
        .filter((e) => e.status === 'submitted')
        .sort((a, b) => (b.submittedAt?.getTime() || 0) - (a.submittedAt?.getTime() || 0)),
    [myEvaluations],
  );

  if (submitted.length === 0) {
    return (
      <EmptyState
        icon={<Lock className="w-5 h-5" />}
        title="No submitted evaluations yet"
        description="Once you lock and submit an evaluation, your read-only scorecard receipt will appear here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="pems-card p-5 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] font-bold">Submitted Evaluations</h1>
          <p className="text-[13px] text-light-secondary-text">
            {submitted.length} locked evaluation record(s). Contact the Administrator if an
            authorized reopen is needed.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="h-9 px-3.5 rounded-[9px] border border-light-border dark:border-dark-border text-[12px] font-medium inline-flex items-center gap-1.5 print:hidden"
        >
          <Printer className="w-3.5 h-3.5" />
          Print All
        </button>
      </div>

      {submitted.map((ev) => {
        const open = expandedId === ev.id;
        return (
          <article key={ev.id} className="pems-card p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[12px] font-bold text-light-primary dark:text-dark-primary">
                    {ev.projectCode}
                  </span>
                  <EvalStatusBadge status="submitted" />
                  <span className="font-mono text-[11px] text-light-muted-text">
                    Rev #{ev.revisionCount || 1} · {formatTimestamp(ev.submittedAt)}
                  </span>
                </div>
                <p className="font-display text-[15px] font-semibold mt-0.5">{ev.projectTitle}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-[20px] font-bold tabular-nums">
                  {ev.totalScore}/{ev.maxScore}
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedId(open ? null : ev.id)}
                  className="h-8 px-2.5 rounded-[7px] border border-light-border dark:border-dark-border text-[12px] inline-flex items-center gap-1"
                >
                  {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  Scorecard
                </button>
              </div>
            </div>
            {open && (
              <div className="pt-3 border-t border-light-border dark:border-dark-border flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[12px]">
                  {activeCriteria.map((c) => (
                    <div
                      key={c.id}
                      className="px-3 py-2 rounded-[8px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{c.name}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {ev.scores[c.id] ?? '—'}/{c.maxMarks}
                      </span>
                    </div>
                  ))}
                </div>
                {ev.feedback && (
                  <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
                    <strong className="text-light-main-text dark:text-dark-main-text">
                      Feedback:{' '}
                    </strong>
                    {ev.feedback}
                  </p>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onOpenProject(ev.projectId, true)}
                    className="text-[12px] font-medium text-light-primary dark:text-dark-primary hover:underline"
                  >
                    Open full read-only sheet
                  </button>
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

// ─── 6. Evaluation History Timeline ───────────────────────────────────

export function JudgeHistoryView() {
  const { activeJudge, myEvaluations, auditLogs } = useJudgeScope();

  const timeline = useMemo(() => {
    const items: Array<{
      id: string;
      time: Date | null;
      label: string;
      badge: string;
      details: string;
    }> = [];

    if (activeJudge) {
      auditLogs
        .filter(
          (l) =>
            l.actorEmail.toLowerCase() === activeJudge.email.toLowerCase() ||
            l.entityLabel.includes(activeJudge.name),
        )
        .forEach((l) => {
          items.push({
            id: l.id,
            time: l.timestamp,
            label: l.entityLabel,
            badge: l.action,
            details: l.details,
          });
        });
    }

    if (items.length === 0) {
      myEvaluations
        .filter((e) => e.status !== 'pending')
        .forEach((e) => {
          items.push({
            id: e.id,
            time: e.submittedAt || e.updatedAt,
            label: `${e.projectCode} · ${e.projectTitle}`,
            badge: e.status.toUpperCase(),
            details: `Score ${e.totalScore}/${e.maxScore}${
              e.reopenedReason ? ` · Reopen reason: ${e.reopenedReason}` : ''
            }`,
          });
        });
    }

    return items.sort((a, b) => (b.time?.getTime() || 0) - (a.time?.getTime() || 0));
  }, [activeJudge, auditLogs, myEvaluations]);

  if (timeline.length === 0) {
    return (
      <EmptyState
        icon={<History className="w-5 h-5" />}
        title="No activity recorded yet"
        description="Your draft saves, final submissions, and any administrator reopen notices will appear chronologically here."
      />
    );
  }

  return (
    <section className="pems-card p-6 flex flex-col gap-4 max-w-4xl">
      <h1 className="font-display text-[20px] font-bold">Evaluation History</h1>
      <div className="flex flex-col divide-y divide-light-border dark:divide-dark-border">
        {timeline.map((item) => (
          <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col gap-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-[5px] bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
                  {item.badge}
                </span>
                <span className="text-[13px] font-semibold">{item.label}</span>
              </div>
              <span className="font-mono text-[11px] text-light-muted-text">
                {formatTimestamp(item.time)}
              </span>
            </div>
            <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
              {item.details}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ─── 7. Judge Profile View ────────────────────────────────────────────

export function JudgeProfileView() {
  const { activeJudge, myAssignments, theme, toggleTheme, logout, toast } = useJudgeScope();
  const [phone, setPhone] = useState(activeJudge?.phone || '');
  const [specialization, setSpecialization] = useState(activeJudge?.specialization || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPhone(activeJudge?.phone || '');
    setSpecialization(activeJudge?.specialization || '');
  }, [activeJudge?.id, activeJudge?.phone, activeJudge?.specialization]);

  if (!activeJudge) return null;

  const submitted = myAssignments.filter((a) => a.status === 'submitted').length;
  const pct =
    myAssignments.length > 0 ? Math.round((submitted / myAssignments.length) * 100) : 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOwnJudgeProfile(activeJudge.id, { phone, specialization });
      toast('Examiner profile updated.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 max-w-4xl">
      <section className="lg:col-span-5 pems-card p-6 flex flex-col justify-between gap-5">
        <div className="flex flex-col gap-3">
          <span className="w-12 h-12 rounded-[12px] bg-light-accent-container dark:bg-dark-accent-container text-light-on-accent-container dark:text-dark-on-accent-container font-mono text-[16px] font-bold flex items-center justify-center">
            {activeJudge.initials}
          </span>
          <div>
            <h1 className="font-display text-[20px] font-bold">{activeJudge.name}</h1>
            <p className="text-[13px] text-light-secondary-text">
              {activeJudge.designation} · {activeJudge.affiliation}
            </p>
            <p className="font-mono text-[12px] text-light-muted-text mt-1">{activeJudge.email}</p>
          </div>
          <div className="text-[12px] pt-3 border-t border-light-border dark:border-dark-border space-y-1.5">
            <div className="flex justify-between">
              <span className="text-light-secondary-text">Panel</span>
              <span className="font-semibold">{activeJudge.panel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-light-secondary-text">Department</span>
              <span className="font-medium truncate max-w-[180px]">{activeJudge.department}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-light-secondary-text">Completion</span>
              <span className="font-mono font-semibold tabular-nums">
                {submitted}/{myAssignments.length} ({pct}%)
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="h-9 rounded-[9px] border border-light-border dark:border-dark-border text-[12px] font-medium"
          >
            Theme: {theme === 'dark' ? 'Obsidian Dark' : 'Frosted Light'} (Toggle)
          </button>
          <button
            type="button"
            onClick={logout}
            className="h-9 rounded-[9px] border border-light-border dark:border-dark-border text-[12px] font-medium text-light-danger dark:text-dark-danger"
          >
            Sign Out
          </button>
        </div>
      </section>

      <form onSubmit={handleSave} className="lg:col-span-7 pems-card p-6 flex flex-col gap-4">
        <h2 className="font-display text-[17px] font-semibold">Editable Examiner Details</h2>
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium">Contact Phone</span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98400 00000"
            className={INPUT_CLS}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium">Domain Specialization</span>
          <input
            type="text"
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            placeholder="Machine Learning, NLP, Statistical Inference..."
            className={INPUT_CLS}
          />
        </label>
        <p className="text-[11px] text-light-muted-text">
          Panel assignment, email, and active status are managed by the Department Administrator.
        </p>
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
