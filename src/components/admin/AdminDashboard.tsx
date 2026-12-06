import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Database,
  Download,
  FolderPlus,
  Gavel,
  UserCheck,
} from 'lucide-react';
import { usePems } from '../../context/PemsContext';
import {
  buildProjectResults,
  downloadCsv,
  formatRelativeTime,
  round1,
} from '../../lib/scoring';
import { seedCapstoneDataset } from '../../lib/seedData';
import type { AdminRoute } from '../../types/pems';
import { RangeBar, SemicircleGauge } from '../ui/Primitives';

export function AdminDashboard({
  onNavigate,
  onNewProject,
  onOpenProject,
  onPreviewJudge,
}: {
  onNavigate: (r: AdminRoute) => void;
  onNewProject: () => void;
  onOpenProject: (projectId: string) => void;
  onPreviewJudge: (judgeId: string) => void;
}) {
  const {
    user,
    eventConfig,
    projects,
    judges,
    assignments,
    evaluations,
    criteria,
    activeCriteria,
    activeMaxMarks,
    auditLogs,
    toast,
  } = usePems();

  const [progFilter, setProgFilter] = useState<'all' | 'B.Sc' | 'M.Sc'>('all');
  const [panelFilter, setPanelFilter] = useState<'all' | 'Panel A' | 'Panel B'>('all');
  const [seeding, setSeeding] = useState(false);

  const handleSeed = async () => {
    if (!user?.email) return;
    setSeeding(true);
    try {
      await seedCapstoneDataset(user.email, user.displayName || 'Administrator');
      toast('Loaded sample Capstone 2026 dataset (8 projects, 15 students, 5 judges, 6 criteria).', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load sample dataset.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const summary = useMemo(() => {
    const totalAssignments = assignments.length;
    const submitted = assignments.filter((a) => a.status === 'submitted').length;
    const draft = assignments.filter((a) => a.status === 'draft').length;
    const reopened = assignments.filter((a) => a.status === 'reopened').length;
    const pending = Math.max(0, totalAssignments - submitted - draft - reopened);

    // Filtered gauge
    const scopedAssignments =
      progFilter === 'all'
        ? assignments
        : assignments.filter((a) => a.programme === progFilter);
    const scopedSub = scopedAssignments.filter((a) => a.status === 'submitted').length;
    const scopedTotal = scopedAssignments.length;
    const scopedPct = scopedTotal > 0 ? Math.round((scopedSub / scopedTotal) * 100) : 0;

    // Overall results
    const results = buildProjectResults(
      projects,
      assignments,
      evaluations,
      criteria,
      eventConfig.aggregationRule,
      eventConfig.varianceThreshold,
    );
    const finalizedProjects = results.filter((r) => r.isComplete).length;
    const partialProjects = results.filter((r) => r.isPartial).length;
    const highVarianceCount = results.filter((r) => r.highVariance).length;

    // Score trend scoped by panel
    const panelResults = results.filter((r) => {
      if (panelFilter !== 'all' && r.project.panel !== panelFilter) return false;
      return r.aggregatedScore !== null;
    });
    const avgScore =
      panelResults.length > 0
        ? round1(
            panelResults.reduce((s, r) => s + (r.aggregatedScore ?? 0), 0) /
              panelResults.length,
          )
        : 0;

    // Split by programme & project type
    const mscCount = projects.filter((p) => p.programme === 'M.Sc').length;
    const bscCount = projects.filter((p) => p.programme === 'B.Sc').length;
    const teamCount = projects.filter((p) => p.projectType === 'team').length;
    const indivCount = projects.filter((p) => p.projectType === 'individual').length;

    // Judge workload range
    const activeJudges = judges.filter((j) => j.active);
    const judgeStats = activeJudges.map((j) => {
      const ja = assignments.filter((a) => a.judgeId === j.id);
      const jSub = ja.filter((a) => a.status === 'submitted').length;
      const jDraft = ja.filter((a) => a.status === 'draft' || a.status === 'reopened').length;
      return { judge: j, total: ja.length, submitted: jSub, draft: jDraft };
    });
    const loads = judgeStats.map((x) => x.total);
    const minLoad = loads.length ? Math.min(...loads) : 0;
    const maxLoad = loads.length ? Math.max(...loads) : 0;
    const avgLoad = loads.length ? round1(loads.reduce((s, v) => s + v, 0) / loads.length) : 0;
    const maxTarget = Math.max(
      maxLoad + 2,
      ...activeJudges.map((j) => j.targetLoad || 6),
      6,
    );

    // Mini activity bar strip (16 bars derived from project submission ratio)
    const bars = Array.from({ length: 16 }, (_, idx) => {
      const r = results[idx % Math.max(1, results.length)];
      if (!r || results.length === 0) return { h: 16, active: false };
      if (idx >= results.length) {
        const subRatio = r.assignedCount > 0 ? r.submittedCount / r.assignedCount : 0.15;
        return { h: Math.max(18, Math.round(subRatio * 56)), active: r.isComplete };
      }
      const pct = r.assignedCount > 0 ? r.submittedCount / r.assignedCount : 0;
      return { h: Math.max(20, Math.round(pct * 100)), active: r.isComplete };
    });

    return {
      totalAssignments,
      submitted,
      draft,
      reopened,
      pending,
      overallPct: totalAssignments > 0 ? Math.round((submitted / totalAssignments) * 100) : 0,
      scopedSub,
      scopedTotal,
      scopedPct,
      results,
      finalizedProjects,
      partialProjects,
      highVarianceCount,
      panelResults,
      avgScore,
      mscCount,
      bscCount,
      teamCount,
      indivCount,
      judgeStats,
      minLoad,
      maxLoad,
      avgLoad,
      maxTarget,
      bars,
    };
  }, [
    assignments,
    projects,
    evaluations,
    criteria,
    judges,
    progFilter,
    panelFilter,
    eventConfig.aggregationRule,
    eventConfig.varianceThreshold,
  ]);

  const handleQuickExport = () => {
    const headers = [
      'Rank',
      'Project Code',
      'Title',
      'Programme',
      'Panel',
      'Assigned Judges',
      'Submitted',
      'Status',
      `Aggregated Score (${eventConfig.aggregationRule})`,
      'Max Marks',
      'Percentage',
      'Spread',
      'Grade Band',
    ];
    const rows = summary.results.map((r) => [
      r.rank ?? 'Unranked',
      r.project.code,
      r.project.title,
      r.project.programme,
      r.project.panel,
      r.assignedCount,
      r.submittedCount,
      r.isComplete ? 'Complete' : r.isPartial ? 'Partial' : 'Pending',
      r.aggregatedScore ?? '',
      r.maxScore,
      r.percentage !== null ? `${r.percentage}%` : '',
      r.spread ?? '',
      r.gradeBand,
    ]);
    downloadCsv('pems-capstone-2026-summary.csv', headers, rows);
    toast('Exported consolidated evaluation summary CSV.', 'success');
  };

  // Build SVG polyline points for Score Trend vs Target
  const trendPoints = useMemo(() => {
    const pts = summary.panelResults.slice(0, 10);
    if (pts.length === 0) return { line: '', area: '', dots: [] as Array<{ x: number; y: number; code: string; score: number }> };
    const w = 320;
    const h = 110;
    const padX = 14;
    const padY = 12;
    const minVal = 40;
    const maxVal = Math.max(activeMaxMarks, 100);
    const mapY = (v: number) =>
      padY + ((maxVal - Math.max(minVal, Math.min(maxVal, v))) / (maxVal - minVal)) * (h - padY * 2);

    const dots = pts.map((r, i) => {
      const x =
        pts.length === 1
          ? w / 2
          : padX + (i / (pts.length - 1)) * (w - padX * 2);
      const y = mapY(r.aggregatedScore ?? 0);
      return { x, y, code: r.project.code, score: r.aggregatedScore ?? 0 };
    });
    const line = dots.map((d) => `${d.x.toFixed(1)},${d.y.toFixed(1)}`).join(' ');
    const area = `${dots[0].x.toFixed(1)},${h - 4} ${line} ${dots[dots.length - 1].x.toFixed(1)},${h - 4}`;
    return { line, area, dots, targetY: mapY(eventConfig.benchmarkScore || 75) };
  }, [summary.panelResults, activeMaxMarks, eventConfig.benchmarkScore]);

  return (
    <div className="flex flex-col gap-5">
      {/* Explicit One-Time Sample Dataset Seeder Banner when database is empty */}
      {projects.length === 0 && !eventConfig.seeded && (
        <div className="pems-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-light-primary/40 dark:border-dark-primary/40">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-[10px] bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-[15px] font-semibold">
                Your PEMS workspace is ready
              </h2>
              <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5 max-w-2xl">
                Start registering projects manually, or load the Loyola College Capstone 2026
                sample dataset (8 projects, 15 students, 5 judges, 6 rubric criteria, and 18
                allocations including submitted, draft, and high-variance records).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="h-10 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-hover dark:hover:bg-dark-primary-hover text-[13px] font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {seeding ? 'Loading Dataset...' : 'Load Sample Capstone 2026 Dataset'}
            </button>
          </div>
        </div>
      )}

      {/* Row 1: 4-Column Bento Grid matching Stitch */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Hero Overview Tile (2 cols) */}
        <section className="md:col-span-2 pems-card p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-light-secondary-text dark:text-dark-secondary-text">
                {eventConfig.department} · {eventConfig.academicYear}
              </p>
              <h1 className="font-display text-[26px] sm:text-[28px] font-bold tracking-tight leading-tight mt-1">
                Capstone 2026
              </h1>
              <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-1 truncate">
                {eventConfig.presentationDate} · {eventConfig.venue}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-mono text-[32px] font-bold leading-none tracking-tight tabular-nums">
                {summary.submitted}
                <span className="text-[17px] font-medium text-light-secondary-text dark:text-dark-secondary-text">
                  /{summary.totalAssignments}
                </span>
              </p>
              <p className="text-[11px] font-medium text-light-secondary-text dark:text-dark-secondary-text mt-1.5">
                Evaluations locked
              </p>
            </div>
          </div>

          {/* 16-bar mini activity strip */}
          <div className="flex flex-col gap-2">
            <div className="h-14 flex items-end gap-1.5" aria-hidden="true">
              {summary.bars.map((b, i) => (
                <div
                  key={i}
                  className={`flex-1 rounded-[4px] transition-all ${
                    b.active
                      ? 'bg-light-primary dark:bg-dark-primary'
                      : 'bg-light-surface-secondary dark:bg-dark-surface-secondary'
                  }`}
                  style={{ height: `${b.h}%` }}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-mono text-light-secondary-text dark:text-dark-secondary-text tabular-nums">
              <span>{projects.length} projects · {summary.finalizedProjects} finalized</span>
              <span>{summary.draft} drafts · {summary.pending} pending</span>
            </div>
          </div>
        </section>

        {/* Quick Actions Tile (1 col) */}
        <section className="pems-card p-5 flex flex-col justify-between gap-3">
          <div>
            <h2 className="font-display text-[15px] font-semibold">Quick Actions</h2>
            <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
              Common coordinator workflows
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onNavigate('allocation')}
              className="w-full h-10 px-3 rounded-[9px] bg-light-surface-secondary/80 dark:bg-dark-surface-secondary hover:bg-light-surface-hover dark:hover:bg-dark-surface-hover border border-light-border dark:border-dark-border flex items-center justify-between text-[13px] font-medium transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-light-primary dark:text-dark-primary" />
                Allocate Judges
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-light-muted-text" />
            </button>
            <button
              type="button"
              onClick={handleQuickExport}
              disabled={projects.length === 0}
              className="w-full h-10 px-3 rounded-[9px] bg-light-surface-secondary/80 dark:bg-dark-surface-secondary hover:bg-light-surface-hover dark:hover:bg-dark-surface-hover border border-light-border dark:border-dark-border flex items-center justify-between text-[13px] font-medium transition-colors disabled:opacity-50"
            >
              <span className="flex items-center gap-2.5">
                <Download className="w-4 h-4 text-light-accent dark:text-dark-accent" />
                Export Reports CSV
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-light-muted-text" />
            </button>
            <button
              type="button"
              onClick={onNewProject}
              className="w-full h-10 px-3 rounded-[9px] bg-light-surface-secondary/80 dark:bg-dark-surface-secondary hover:bg-light-surface-hover dark:hover:bg-dark-surface-hover border border-light-border dark:border-dark-border flex items-center justify-between text-[13px] font-medium transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <FolderPlus className="w-4 h-4 text-light-success dark:text-dark-success" />
                Add Project
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-light-muted-text" />
            </button>
          </div>
        </section>

        {/* Completion Gauge Tile (1 col) */}
        <section className="pems-card p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[15px] font-semibold">Completion</h2>
            <div className="inline-flex rounded-[7px] bg-light-surface-secondary dark:bg-dark-surface-secondary p-0.5 text-[11px] font-medium">
              {(['all', 'M.Sc', 'B.Sc'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setProgFilter(tab)}
                  className={`px-2 py-0.5 rounded-[5px] transition-colors ${
                    progFilter === tab
                      ? 'bg-light-surface dark:bg-dark-surface text-light-main-text dark:text-dark-main-text shadow-2xs'
                      : 'text-light-secondary-text dark:text-dark-secondary-text'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab}
                </button>
              ))}
            </div>
          </div>
          <SemicircleGauge
            percent={summary.scopedPct}
            valueLabel={String(summary.scopedPct)}
            subLabel={`${summary.scopedSub} / ${summary.scopedTotal} locked`}
          />
        </section>
      </div>

      {/* Row 2: Score Trend, Project Split, Signature Featured Primary Accent Tile */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Score Trend vs Target (2 cols) */}
        <section className="md:col-span-2 pems-card p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[15px] font-semibold">Score Trend vs Target</h2>
              <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
                Mean {summary.avgScore > 0 ? `${summary.avgScore}/${activeMaxMarks}` : '—'} · Target benchmark{' '}
                <span className="font-mono">{eventConfig.benchmarkScore}</span>
              </p>
            </div>
            <div className="inline-flex rounded-[7px] bg-light-surface-secondary dark:bg-dark-surface-secondary p-0.5 text-[11px] font-medium">
              {(['all', 'Panel A', 'Panel B'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setPanelFilter(tab)}
                  className={`px-2.5 py-1 rounded-[5px] transition-colors ${
                    panelFilter === tab
                      ? 'bg-light-surface dark:bg-dark-surface text-light-main-text dark:text-dark-main-text shadow-2xs'
                      : 'text-light-secondary-text dark:text-dark-secondary-text'
                  }`}
                >
                  {tab === 'all' ? 'All Panels' : tab}
                </button>
              ))}
            </div>
          </div>

          {trendPoints.dots.length === 0 ? (
            <div className="h-[120px] flex items-center justify-center text-[13px] text-light-secondary-text dark:text-dark-secondary-text rounded-[10px] bg-light-surface-secondary/50 dark:bg-dark-surface-secondary/50">
              No submitted scores in this panel yet.
            </div>
          ) : (
            <div className="w-full overflow-hidden">
              <svg viewBox="0 0 320 116" className="w-full h-[126px]" role="img" aria-label="Project score trend chart">
                {/* Target dashed line */}
                {trendPoints.targetY !== undefined && (
                  <line
                    x1="10"
                    y1={trendPoints.targetY}
                    x2="310"
                    y2={trendPoints.targetY}
                    stroke="currentColor"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                    className="text-light-warning dark:text-dark-warning opacity-80"
                  />
                )}
                {/* Soft fill under curve */}
                <polygon
                  points={trendPoints.area}
                  className="fill-light-primary/12 dark:fill-dark-primary/15"
                />
                {/* Main polyline */}
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={trendPoints.line}
                  className="text-light-primary dark:text-dark-primary"
                />
                {trendPoints.dots.map((d) => (
                  <g key={d.code}>
                    <circle
                      cx={d.x}
                      cy={d.y}
                      r="3.5"
                      className="fill-light-surface dark:fill-dark-surface stroke-light-primary dark:stroke-dark-primary"
                      strokeWidth="2"
                    >
                      <title>{`${d.code}: ${d.score}/${activeMaxMarks}`}</title>
                    </circle>
                  </g>
                ))}
              </svg>
              <div className="flex items-center justify-between text-[11px] font-mono text-light-muted-text dark:text-dark-muted-text px-2">
                {trendPoints.dots.slice(0, 6).map((d) => (
                  <span key={d.code} className="truncate">
                    {d.code.replace('DS-2026-', '#')}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Project Split Segmented Tile (1 col) */}
        <section className="pems-card p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display text-[15px] font-semibold">Project Split</h2>
            <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
              Programme &amp; team distribution
            </p>
          </div>

          <div className="flex flex-col gap-4">
            {/* M.Sc vs B.Sc */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium">M.Sc. vs B.Sc.</span>
                <span className="font-mono text-light-secondary-text dark:text-dark-secondary-text tabular-nums">
                  {summary.mscCount} / {summary.bscCount}
                </span>
              </div>
              <div className="h-2.5 rounded-full overflow-hidden flex bg-light-surface-secondary dark:bg-dark-surface-secondary gap-0.5">
                <div
                  className="bg-light-primary dark:bg-dark-primary rounded-l-full"
                  style={{
                    width: `${projects.length ? (summary.mscCount / projects.length) * 100 : 50}%`,
                  }}
                />
                <div
                  className="bg-light-accent dark:bg-dark-accent rounded-r-full"
                  style={{
                    width: `${projects.length ? (summary.bscCount / projects.length) * 100 : 50}%`,
                  }}
                />
              </div>
            </div>

            {/* Team vs Individual */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium">Team vs Individual</span>
                <span className="font-mono text-light-secondary-text dark:text-dark-secondary-text tabular-nums">
                  {summary.teamCount} / {summary.indivCount}
                </span>
              </div>
              <div className="h-2.5 rounded-full overflow-hidden flex bg-light-surface-secondary dark:bg-dark-surface-secondary gap-0.5">
                <div
                  className="bg-light-success dark:bg-dark-success rounded-l-full"
                  style={{
                    width: `${projects.length ? (summary.teamCount / projects.length) * 100 : 50}%`,
                  }}
                />
                <div
                  className="bg-light-warning dark:bg-dark-warning rounded-r-full"
                  style={{
                    width: `${projects.length ? (summary.indivCount / projects.length) * 100 : 50}%`,
                  }}
                />
              </div>
            </div>

            {/* Variance callout */}
            <div className="pt-2 border-t border-light-border dark:border-dark-border flex items-center justify-between text-[12px]">
              <span className="text-light-secondary-text dark:text-dark-secondary-text">
                Moderation flags
              </span>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className={`font-mono font-semibold tabular-nums hover:underline ${
                  summary.highVarianceCount > 0
                    ? 'text-light-warning dark:text-dark-warning'
                    : 'text-light-success dark:text-dark-success'
                }`}
              >
                {summary.highVarianceCount} spread &ge; {eventConfig.varianceThreshold}
              </button>
            </div>
          </div>
        </section>

        {/* Signature Featured Solid-Primary Accent Highlight Tile (1 col) */}
        <section className="rounded-[18px] p-5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
                Lock Cutoff · {eventConfig.lockDeadline || '16:00 IST'}
              </p>
              <p className="font-mono text-[38px] font-bold leading-none tracking-tight tabular-nums mt-2">
                {summary.overallPct}
                <span className="text-[18px] font-medium opacity-80">%</span>
              </p>
            </div>
            <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-white/15 dark:bg-black/15">
              {activeCriteria.length} criteria · {activeMaxMarks}m
            </span>
          </div>

          <div className="space-y-2">
            <div className="h-1.5 rounded-full bg-white/25 dark:bg-black/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-light-on-primary dark:bg-dark-on-primary transition-all"
                style={{ width: `${summary.overallPct}%` }}
              />
            </div>
            <p className="text-[12px] opacity-85 leading-snug">
              {summary.finalizedProjects} complete · {summary.partialProjects} partial ·{' '}
              {eventConfig.blindScoring ? 'Blind scoring active' : 'Open scoring'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('monitoring')}
            className="w-full h-9 px-3 rounded-[9px] bg-light-on-primary dark:bg-dark-on-primary text-light-primary dark:text-dark-primary font-label text-[12px] font-semibold inline-flex items-center justify-between hover:opacity-92 transition-opacity"
          >
            <span>Open Monitoring Matrix</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      </div>

      {/* Row 3: Judge Load RangeBar, Examiner Progress, Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Judge Load RangeBar (1 col) */}
        <section className="pems-card p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display text-[15px] font-semibold">Judge Load</h2>
            <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
              Assigned projects per examiner
            </p>
          </div>

          <div className="space-y-3">
            <RangeBar
              min={summary.minLoad}
              max={summary.maxLoad}
              current={summary.avgLoad}
              scaleMax={summary.maxTarget}
              ariaLabel={`Judge load ranges from ${summary.minLoad} to ${summary.maxLoad}, average ${summary.avgLoad}`}
            />
            <div className="grid grid-cols-3 gap-2 text-center pt-1">
              <div className="p-2 rounded-[8px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary">
                <p className="font-mono text-[15px] font-bold tabular-nums">{summary.minLoad}</p>
                <p className="text-[10px] text-light-secondary-text dark:text-dark-secondary-text">
                  Min
                </p>
              </div>
              <div className="p-2 rounded-[8px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary">
                <p className="font-mono text-[15px] font-bold tabular-nums">{summary.avgLoad}</p>
                <p className="text-[10px] text-light-secondary-text dark:text-dark-secondary-text">
                  Avg
                </p>
              </div>
              <div className="p-2 rounded-[8px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary">
                <p className="font-mono text-[15px] font-bold tabular-nums">{summary.maxLoad}</p>
                <p className="text-[10px] text-light-secondary-text dark:text-dark-secondary-text">
                  Max
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('allocation')}
            className="text-[12px] font-medium text-light-primary dark:text-dark-primary hover:underline inline-flex items-center gap-1"
          >
            Rebalance panel assignments
            <ArrowRight className="w-3 h-3" />
          </button>
        </section>

        {/* Examiner Progress Tile (2 cols) */}
        <section className="lg:col-span-2 pems-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[15px] font-semibold">Examiner Progress</h2>
              <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
                {summary.judgeStats.length} active judges · click to preview portal
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('judges')}
              className="text-[12px] font-medium text-light-primary dark:text-dark-primary hover:underline"
            >
              Manage all
            </button>
          </div>

          {summary.judgeStats.length === 0 ? (
            <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text py-6 text-center">
              No active judges registered yet.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {summary.judgeStats.slice(0, 5).map(({ judge, total, submitted }) => {
                const pct = total > 0 ? Math.round((submitted / total) * 100) : 0;
                return (
                  <button
                    key={judge.id}
                    type="button"
                    onClick={() => onPreviewJudge(judge.id)}
                    className="w-full flex items-center gap-3 p-2 -mx-2 rounded-[10px] hover:bg-light-surface-secondary/80 dark:hover:bg-dark-surface-secondary transition-colors text-left"
                  >
                    <span className="w-8 h-8 rounded-[8px] bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                      {judge.initials}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="font-medium truncate">{judge.name}</span>
                        <span className="font-mono text-[12px] text-light-secondary-text dark:text-dark-secondary-text tabular-nums shrink-0">
                          {submitted}/{total}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-light-surface-secondary dark:bg-dark-surface-secondary overflow-hidden mt-1.5">
                        <div
                          className={`h-full rounded-full transition-all ${
                            pct === 100 && total > 0
                              ? 'bg-light-success dark:bg-dark-success'
                              : 'bg-light-primary dark:bg-dark-primary'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <Gavel className="w-3.5 h-3.5 text-light-muted-text shrink-0" />
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-light-border dark:border-dark-border text-[12px] font-mono tabular-nums">
            <span className="text-light-success dark:text-dark-success">
              {summary.submitted} submitted
            </span>
            <span className="text-light-primary dark:text-dark-primary text-center">
              {summary.draft + summary.reopened} in draft
            </span>
            <span className="text-light-secondary-text dark:text-dark-secondary-text text-right">
              {summary.pending} unstarted
            </span>
          </div>
        </section>

        {/* Recent Activity Tile (1 col) */}
        <section className="pems-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[15px] font-semibold">Recent Activity</h2>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-[12px] font-medium text-light-primary dark:text-dark-primary hover:underline"
            >
              Audit log
            </button>
          </div>

          {auditLogs.length === 0 ? (
            <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text py-6 text-center">
              Activity will appear here as actions occur.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-light-border dark:divide-dark-border">
              {auditLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (log.entityType === 'project') onOpenProject(log.entityId);
                        else if (log.entityType === 'evaluation') onNavigate('monitoring');
                      }}
                      className="text-[12px] font-semibold text-left truncate hover:text-light-primary dark:hover:text-dark-primary"
                    >
                      {log.entityLabel || log.action}
                    </button>
                    <span className="font-mono text-[10px] text-light-muted-text dark:text-dark-muted-text shrink-0">
                      {formatRelativeTime(log.timestamp)}
                    </span>
                  </div>
                  <p className="text-[11px] text-light-secondary-text dark:text-dark-secondary-text truncate mt-0.5">
                    {log.details}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
