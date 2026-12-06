import { useMemo, useState } from 'react';
import {
  Activity,
  RotateCcw,
  Search,
} from 'lucide-react';
import { usePems } from '../../context/PemsContext';
import { reopenEvaluation } from '../../lib/pemsService';
import { buildProjectResults, formatTimestamp } from '../../lib/scoring';
import type { Evaluation, EvaluationStatus } from '../../types/pems';
import {
  EmptyState,
  EvalStatusBadge,
  ReopenEvaluationModal,
} from '../ui/Primitives';

export function MonitoringModule({
  onOpenProject,
}: {
  onOpenProject: (projectId: string) => void;
}) {
  const {
    user,
    projects,
    judges,
    assignments,
    evaluations,
    criteria,
    activeCriteria,
    eventConfig,
    toast,
  } = usePems();

  const [tab, setTab] = useState<'overview' | 'tracker' | 'review'>('overview');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EvaluationStatus>('all');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?.id || '');
  const [reopenTarget, setReopenTarget] = useState<Evaluation | null>(null);

  const evalMap = useMemo(
    () => new Map(evaluations.map((e) => [e.id, e])),
    [evaluations],
  );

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

  const kpis = useMemo(() => {
    const total = assignments.length;
    const submitted = assignments.filter((a) => a.status === 'submitted').length;
    const draft = assignments.filter((a) => a.status === 'draft').length;
    const reopened = assignments.filter((a) => a.status === 'reopened').length;
    const pending = Math.max(0, total - submitted - draft - reopened);
    const pct = total > 0 ? Math.round((submitted / total) * 100) : 0;
    return {
      totalProjects: projects.length,
      totalJudges: judges.filter((j) => j.active).length,
      totalAssignments: total,
      pending,
      draft: draft + reopened,
      submitted,
      pct,
    };
  }, [assignments, projects.length, judges]);

  const trackerRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments
      .filter((a) => {
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (!q) return true;
        return (
          a.projectCode.toLowerCase().includes(q) ||
          a.projectTitle.toLowerCase().includes(q) ||
          a.judgeName.toLowerCase().includes(q) ||
          a.panel.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.projectCode.localeCompare(b.projectCode));
  }, [assignments, statusFilter, search]);

  const activeReviewProjectId =
    projects.some((p) => p.id === selectedProjectId) ? selectedProjectId : projects[0]?.id || '';
  const reviewRow = results.find((r) => r.project.id === activeReviewProjectId) || null;

  const handleReopen = async (ev: Evaluation, reason: string) => {
    if (!user?.email) return;
    await reopenEvaluation(ev, reason, {
      email: user.email,
      name: user.displayName || user.email,
      role: 'admin',
      uid: user.uid,
    });
    toast(`Reopened evaluation for ${ev.judgeName} on ${ev.projectCode}.`, 'info');
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header + Segmented Tabs */}
      <div className="pems-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[22px] font-bold tracking-tight">
            Evaluation Monitoring
          </h1>
          <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
            Track live submission progress, inspect individual assignments, and compare examiner scorecards.
          </p>
        </div>
        <div className="inline-flex rounded-[9px] bg-light-surface-secondary dark:bg-dark-surface-secondary p-1 text-[13px] font-medium self-start">
          {(
            [
              ['overview', 'Overview'],
              ['tracker', 'Tracker'],
              ['review', 'Review'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 rounded-[7px] transition-colors ${
                tab === id
                  ? 'bg-light-surface dark:bg-dark-surface text-light-main-text dark:text-dark-main-text font-semibold shadow-2xs'
                  : 'text-light-secondary-text dark:text-dark-secondary-text'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 7 Brief KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
        {[
          { label: 'Projects', value: kpis.totalProjects, cls: '' },
          { label: 'Active Judges', value: kpis.totalJudges, cls: '' },
          { label: 'Assignments', value: kpis.totalAssignments, cls: '' },
          { label: 'Pending', value: kpis.pending, cls: 'text-light-warning dark:text-dark-warning' },
          { label: 'In Draft', value: kpis.draft, cls: 'text-light-primary dark:text-dark-primary' },
          { label: 'Submitted', value: kpis.submitted, cls: 'text-light-success dark:text-dark-success' },
          { label: 'Completion', value: `${kpis.pct}%`, cls: 'text-light-accent dark:text-dark-accent' },
        ].map((k) => (
          <div key={k.label} className="pems-card p-4">
            <p className="text-[11px] text-light-secondary-text dark:text-dark-secondary-text">
              {k.label}
            </p>
            <p className={`font-mono text-[22px] font-bold tabular-nums mt-1 ${k.cls}`}>
              {k.value}
            </p>
          </div>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Project-wise Completion */}
          <section className="pems-card p-5 flex flex-col gap-3.5">
            <h2 className="font-display text-[16px] font-semibold">Project-Wise Completion</h2>
            {results.length === 0 ? (
              <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text py-6 text-center">
                No projects registered yet.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {results.map((r) => {
                  const pct =
                    r.assignedCount > 0
                      ? Math.round((r.submittedCount / r.assignedCount) * 100)
                      : 0;
                  return (
                    <div key={r.project.id} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProjectId(r.project.id);
                            setTab('review');
                          }}
                          className="truncate font-medium hover:text-light-primary dark:hover:text-dark-primary text-left"
                        >
                          <span className="font-mono font-semibold mr-1.5">{r.project.code}</span>
                          {r.project.title}
                        </button>
                        <span className="font-mono tabular-nums text-light-secondary-text shrink-0">
                          {r.submittedCount}/{r.assignedCount} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-light-surface-secondary dark:bg-dark-surface-secondary overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            r.isComplete
                              ? 'bg-light-success dark:bg-dark-success'
                              : 'bg-light-primary dark:bg-dark-primary'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Judge-wise Completion */}
          <section className="pems-card p-5 flex flex-col gap-3.5">
            <h2 className="font-display text-[16px] font-semibold">Judge-Wise Completion</h2>
            {judges.length === 0 ? (
              <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text py-6 text-center">
                No judges registered yet.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {judges
                  .filter((j) => j.active)
                  .map((j) => {
                    const ja = assignments.filter((a) => a.judgeId === j.id);
                    const sub = ja.filter((a) => a.status === 'submitted').length;
                    const draft = ja.filter(
                      (a) => a.status === 'draft' || a.status === 'reopened',
                    ).length;
                    const pct = ja.length > 0 ? Math.round((sub / ja.length) * 100) : 0;
                    return (
                      <div key={j.id} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2 text-[12px]">
                          <span className="font-medium truncate">
                            {j.name}{' '}
                            <span className="text-light-muted-text font-normal">· {j.panel}</span>
                          </span>
                          <span className="font-mono tabular-nums text-light-secondary-text shrink-0">
                            {sub}/{ja.length} locked · {draft} draft
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-light-surface-secondary dark:bg-dark-surface-secondary overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct === 100 && ja.length > 0
                                ? 'bg-light-success dark:bg-dark-success'
                                : 'bg-light-accent dark:bg-dark-accent'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'tracker' && (
        <div className="flex flex-col gap-4">
          <div className="pems-card p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-light-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search project code, title, judge name, or panel..."
                className="w-full h-10 pl-9 pr-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
              />
            </div>
            <select
              aria-label="Filter assignment status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="h-10 px-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="draft">Draft</option>
              <option value="reopened">Reopened</option>
              <option value="submitted">Submitted</option>
            </select>
          </div>

          {trackerRows.length === 0 ? (
            <EmptyState
              icon={<Activity className="w-5 h-5" />}
              title="No matching assignments"
              description="Try adjusting your status filter or allocate judges in the Allocation Workspace."
            />
          ) : (
            <section className="pems-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-light-border dark:border-dark-border text-[11px] font-semibold uppercase tracking-wide text-light-secondary-text dark:text-dark-secondary-text">
                      <th className="py-3 px-4">Project</th>
                      <th className="py-3 px-4">Judge</th>
                      <th className="py-3 px-4">Panel</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Score</th>
                      <th className="py-3 px-4">Last Updated</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-border dark:divide-dark-border text-[13px]">
                    {trackerRows.map((a) => {
                      const ev = evalMap.get(a.id);
                      return (
                        <tr
                          key={a.id}
                          className="hover:bg-light-surface-secondary/50 dark:hover:bg-dark-surface-secondary/50"
                        >
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => onOpenProject(a.projectId)}
                              className="text-left hover:text-light-primary dark:hover:text-dark-primary"
                            >
                              <span className="font-mono text-[12px] font-semibold mr-1.5">
                                {a.projectCode}
                              </span>
                              <span className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
                                {a.projectTitle.slice(0, 42)}
                                {a.projectTitle.length > 42 ? '…' : ''}
                              </span>
                            </button>
                          </td>
                          <td className="py-3 px-4 font-medium whitespace-nowrap">{a.judgeName}</td>
                          <td className="py-3 px-4 text-[12px] whitespace-nowrap">{a.panel}</td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <EvalStatusBadge status={a.status} />
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                            {ev && ev.status !== 'pending'
                              ? `${ev.totalScore}/${ev.maxScore}`
                              : '—'}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-light-secondary-text whitespace-nowrap">
                            {formatTimestamp(ev?.submittedAt || a.updatedAt)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedProjectId(a.projectId);
                                  setTab('review');
                                }}
                                className="h-7 px-2.5 rounded-[6px] border border-light-border dark:border-dark-border text-[11px] font-medium hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                              >
                                Inspect
                              </button>
                              {ev && ev.status === 'submitted' && (
                                <button
                                  type="button"
                                  onClick={() => setReopenTarget(ev)}
                                  className="h-7 px-2 rounded-[6px] border border-light-border dark:border-dark-border text-[11px] font-medium inline-flex items-center gap-1 hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Reopen
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'review' && (
        <div className="flex flex-col gap-4">
          <div className="pems-card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <label className="text-[12px] font-semibold shrink-0">Select Project:</label>
            <select
              value={activeReviewProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="flex-1 h-10 px-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.title} ({p.panel})
                </option>
              ))}
            </select>
            {reviewRow && (
              <span className="font-mono text-[12px] font-semibold shrink-0 tabular-nums">
                {reviewRow.submittedCount}/{reviewRow.assignedCount} locked
                {reviewRow.spread !== null ? ` · Δ ${reviewRow.spread}` : ''}
              </span>
            )}
          </div>

          {!reviewRow || reviewRow.evaluations.length === 0 ? (
            <EmptyState
              icon={<Activity className="w-5 h-5" />}
              title="No evaluation records for this project"
              description="Assign judges to begin collecting independent criterion evaluations."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
              {reviewRow.evaluations.map((ev) => (
                <article key={ev.id} className="pems-card p-5 flex flex-col justify-between gap-4">
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-display text-[15px] font-semibold truncate">
                          {ev.judgeName}
                        </h3>
                        <p className="font-mono text-[11px] text-light-muted-text">
                          {ev.submittedAt
                            ? `Locked ${formatTimestamp(ev.submittedAt)}`
                            : `Updated ${formatTimestamp(ev.updatedAt)}`}
                        </p>
                      </div>
                      <EvalStatusBadge status={ev.status} />
                    </div>

                    <div className="p-3 rounded-[10px] bg-light-surface-secondary/80 dark:bg-dark-surface-secondary flex items-center justify-between">
                      <span className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
                        Total Awarded
                      </span>
                      <span className="font-mono text-[22px] font-bold tabular-nums">
                        {ev.status === 'pending' ? '—' : ev.totalScore}
                        <span className="text-[12px] font-normal text-light-muted-text">
                          /{ev.maxScore}
                        </span>
                      </span>
                    </div>

                    {/* Criterion table */}
                    <div className="flex flex-col divide-y divide-light-border dark:divide-dark-border text-[12px]">
                      {activeCriteria.map((c) => (
                        <div key={c.id} className="py-1.5 flex items-center justify-between gap-2">
                          <span className="truncate text-light-secondary-text dark:text-dark-secondary-text">
                            {c.name}
                          </span>
                          <span className="font-mono font-semibold tabular-nums shrink-0">
                            {ev.scores[c.id] ?? '—'}/{c.maxMarks}
                          </span>
                        </div>
                      ))}
                    </div>

                    {ev.recommendation && (
                      <p className="text-[12px]">
                        <span className="text-light-secondary-text dark:text-dark-secondary-text">
                          Recommendation:{' '}
                        </span>
                        <span className="font-semibold capitalize">{ev.recommendation}</span>
                      </p>
                    )}

                    {ev.feedback && (
                      <div className="text-[12px] space-y-1 pt-2 border-t border-light-border dark:border-dark-border">
                        <p className="font-semibold">Overall Feedback</p>
                        <p className="text-light-secondary-text dark:text-dark-secondary-text leading-relaxed">
                          {ev.feedback}
                        </p>
                      </div>
                    )}
                    {ev.strengths && (
                      <p className="text-[11px] text-light-secondary-text dark:text-dark-secondary-text">
                        <strong className="text-light-success dark:text-dark-success">
                          Strengths:{' '}
                        </strong>
                        {ev.strengths}
                      </p>
                    )}
                    {ev.improvements && (
                      <p className="text-[11px] text-light-secondary-text dark:text-dark-secondary-text">
                        <strong className="text-light-warning dark:text-dark-warning">
                          Improvements:{' '}
                        </strong>
                        {ev.improvements}
                      </p>
                    )}
                  </div>

                  {ev.status === 'submitted' && (
                    <button
                      type="button"
                      onClick={() => setReopenTarget(ev)}
                      className="w-full h-9 rounded-[8px] border border-light-border dark:border-dark-border hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary text-[12px] font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Authorize Reopen
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      <ReopenEvaluationModal
        evaluation={reopenTarget}
        onClose={() => setReopenTarget(null)}
        onConfirm={handleReopen}
      />
    </div>
  );
}
