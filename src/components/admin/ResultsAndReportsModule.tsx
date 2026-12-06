import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Download,
  EyeOff,
  FileText,
  Printer,
  Trophy,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePems } from '../../context/PemsContext';
import {
  buildProjectResults,
  downloadCsv,
  formatTimestamp,
  getAggregationLabel,
  round1,
} from '../../lib/scoring';
import type { AggregationRule } from '../../types/pems';
import { EmptyState } from '../ui/Primitives';

// ─── 1. Results Dashboard View ────────────────────────────────────────

export function ResultsDashboardView({
  onOpenProject,
}: {
  onOpenProject: (id: string) => void;
}) {
  const {
    projects,
    assignments,
    evaluations,
    criteria,
    eventConfig,
    activeMaxMarks,
    toast,
  } = usePems();

  const [rule, setRule] = useState<AggregationRule>(eventConfig.aggregationRule);
  const [filter, setFilter] = useState<'all' | 'complete' | 'incomplete' | 'M.Sc' | 'B.Sc'>('all');
  const [blindCodes, setBlindCodes] = useState(false);

  const results = useMemo(
    () =>
      buildProjectResults(
        projects,
        assignments,
        evaluations,
        criteria,
        rule,
        eventConfig.varianceThreshold,
      ),
    [projects, assignments, evaluations, criteria, rule, eventConfig.varianceThreshold],
  );

  const filtered = useMemo(() => {
    return results
      .filter((r) => {
        if (filter === 'complete') return r.isComplete;
        if (filter === 'incomplete') return !r.isComplete;
        if (filter === 'M.Sc' || filter === 'B.Sc') return r.project.programme === filter;
        return true;
      })
      .sort((a, b) => {
        if (a.isComplete && !b.isComplete) return -1;
        if (!a.isComplete && b.isComplete) return 1;
        return (b.aggregatedScore ?? -1) - (a.aggregatedScore ?? -1);
      });
  }, [results, filter]);

  const completeRows = results.filter((r) => r.isComplete);
  const partialRows = results.filter((r) => r.isPartial);
  const meanFinal =
    completeRows.length > 0
      ? round1(
          completeRows.reduce((s, r) => s + (r.aggregatedScore ?? 0), 0) /
            completeRows.length,
        )
      : null;
  const topRow = completeRows.find((r) => r.rank === 1) || null;

  const exportSheet = () => {
    downloadCsv(
      `pems-results-${rule}.csv`,
      [
        'Official Rank',
        'Completion',
        'Project Code',
        'Title',
        'Programme',
        'Panel',
        'Team',
        'Submitted / Assigned',
        'Individual Judge Scores',
        `Final Score (${rule})`,
        'Max Marks',
        'Percentage',
        'Spread',
        'Grade Band',
      ],
      filtered.map((r) => [
        r.rank ?? 'Unranked (Incomplete)',
        r.isComplete ? 'Complete' : r.isPartial ? 'Partial' : 'Pending',
        r.project.code,
        blindCodes ? `Blind Entry ${r.project.code}` : r.project.title,
        r.project.programme,
        r.project.panel,
        blindCodes
          ? 'Masked'
          : r.project.teamMembers.map((m) => `${m.name} (${m.registerNo})`).join('; '),
        `${r.submittedCount}/${r.assignedCount}`,
        r.submittedEvaluations.map((e) => `${e.judgeName}: ${e.totalScore}`).join(' | '),
        r.aggregatedScore ?? '',
        r.maxScore,
        r.percentage !== null ? `${r.percentage}%` : '',
        r.spread ?? '',
        r.gradeBand,
      ]),
    );
    toast(`Exported consolidated results (${getAggregationLabel(rule)}).`, 'success');
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Top Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-[18px] p-5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex flex-col justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
            Top Ranked (Complete)
          </p>
          <p className="font-mono text-[26px] font-bold tabular-nums mt-1">
            {topRow ? `${topRow.aggregatedScore}/${topRow.maxScore}` : '—'}
          </p>
          <p className="text-[12px] opacity-85 truncate">
            {topRow ? `${topRow.project.code} · ${topRow.project.programme}` : 'Awaiting finalized projects'}
          </p>
        </div>
        <div className="pems-card p-5">
          <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
            Complete (Official Rank)
          </p>
          <p className="font-mono text-[28px] font-bold tabular-nums text-light-success dark:text-dark-success mt-1">
            {completeRows.length}
            <span className="text-[15px] text-light-muted-text">/{projects.length}</span>
          </p>
          <p className="text-[11px] text-light-muted-text mt-0.5">All assigned judges submitted</p>
        </div>
        <div className="pems-card p-5">
          <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
            Partial / Incomplete
          </p>
          <p className="font-mono text-[28px] font-bold tabular-nums text-light-warning dark:text-dark-warning mt-1">
            {projects.length - completeRows.length}
          </p>
          <p className="text-[11px] text-light-muted-text mt-0.5">
            {partialRows.length} partial · excluded from ranking
          </p>
        </div>
        <div className="pems-card p-5">
          <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
            Finalized Mean
          </p>
          <p className="font-mono text-[28px] font-bold tabular-nums mt-1">
            {meanFinal !== null ? meanFinal : '—'}
            <span className="text-[14px] text-light-muted-text">/{activeMaxMarks}</span>
          </p>
          <p className="text-[11px] text-light-muted-text mt-0.5">
            Rule: {getAggregationLabel(rule)}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="pems-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Aggregation rule"
            value={rule}
            onChange={(e) => setRule(e.target.value as AggregationRule)}
            className="h-9 px-3 rounded-[8px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[12px] font-medium"
          >
            <option value="average">Rule: Arithmetic Mean</option>
            <option value="median">Rule: Median Score</option>
            <option value="trimmed_mean">Rule: Trimmed Mean</option>
            <option value="highest">Rule: Highest Score</option>
          </select>
          <div className="inline-flex rounded-[8px] bg-light-surface-secondary dark:bg-dark-surface-secondary p-0.5 text-[12px]">
            {(
              [
                ['all', 'All'],
                ['complete', 'Complete'],
                ['incomplete', 'Incomplete'],
                ['M.Sc', 'M.Sc'],
                ['B.Sc', 'B.Sc'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`px-2.5 py-1 rounded-[6px] ${
                  filter === id
                    ? 'bg-light-surface dark:bg-dark-surface font-semibold shadow-2xs'
                    : 'text-light-secondary-text dark:text-dark-secondary-text'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBlindCodes((b) => !b)}
            className={`h-9 px-3 rounded-[8px] border text-[12px] font-medium inline-flex items-center gap-1.5 ${
              blindCodes
                ? 'bg-light-primary-container dark:bg-dark-primary-container border-light-primary dark:border-dark-primary text-light-on-primary-container dark:text-dark-on-primary-container'
                : 'border-light-border dark:border-dark-border'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            {blindCodes ? 'Blind Codes On' : 'Blind Codes'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3 rounded-[8px] border border-light-border dark:border-dark-border text-[12px] font-medium inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={exportSheet}
            disabled={filtered.length === 0}
            className="h-9 px-3.5 rounded-[8px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Ranking Disclaimer Banner when partial rows exist */}
      {partialRows.length > 0 && (
        <div className="px-4 py-3 rounded-[12px] bg-light-warning-container/70 dark:bg-dark-warning-container/70 text-light-on-warning-container dark:text-dark-on-warning-container text-[12px] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Official ranks are assigned exclusively to <strong>Complete</strong> projects (where all
            assigned judges have submitted locked evaluations). <strong>Partial</strong> scores are
            provisional and remain unranked.
          </span>
        </div>
      )}

      {/* Results Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Trophy className="w-5 h-5" />}
          title="No results in this view"
          description="Submitted evaluations will consolidate automatically here."
        />
      ) : (
        <section className="pems-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-border dark:border-dark-border text-[11px] font-semibold uppercase tracking-wide text-light-secondary-text dark:text-dark-secondary-text">
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Judge Scores</th>
                  <th className="py-3 px-4 text-center">Spread</th>
                  <th className="py-3 px-4 text-right">Consolidated</th>
                  <th className="py-3 px-4 text-right">%</th>
                  <th className="py-3 px-4">Grade / State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border dark:divide-dark-border text-[13px]">
                {filtered.map((r) => (
                  <tr
                    key={r.project.id}
                    className="hover:bg-light-surface-secondary/50 dark:hover:bg-dark-surface-secondary/50"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold tabular-nums whitespace-nowrap">
                      {r.rank !== null ? (
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-[7px] bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-[12px]">
                          #{r.rank}
                        </span>
                      ) : (
                        <span className="text-[11px] font-normal text-light-muted-text">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 max-w-[290px]">
                      <button
                        type="button"
                        onClick={() => onOpenProject(r.project.id)}
                        className="text-left hover:text-light-primary dark:hover:text-dark-primary block"
                      >
                        <span className="font-mono text-[12px] font-semibold text-light-primary dark:text-dark-primary">
                          {r.project.code}
                        </span>
                        <span className="text-[11px] text-light-muted-text ml-2">
                          {r.project.programme} · {r.project.panel}
                        </span>
                        <p className="font-medium truncate mt-0.5">
                          {blindCodes ? `Anonymized Entry ${r.project.code}` : r.project.title}
                        </p>
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {r.submittedEvaluations.map((ev) => (
                          <span
                            key={ev.id}
                            className="font-mono text-[11px] px-2 py-0.5 rounded-[5px] bg-light-surface-secondary dark:bg-dark-surface-secondary tabular-nums"
                            title={ev.judgeName}
                          >
                            {ev.judgeName.split(' ').slice(-1)[0]}: {ev.totalScore}
                          </span>
                        ))}
                        {r.submittedCount < r.assignedCount && (
                          <span className="font-mono text-[11px] px-2 py-0.5 rounded-[5px] border border-dashed border-light-border dark:border-dark-border text-light-muted-text">
                            +{r.assignedCount - r.submittedCount} pending
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono text-[12px] tabular-nums whitespace-nowrap">
                      {r.spread !== null ? (
                        <span
                          className={
                            r.highVariance
                              ? 'font-bold text-light-warning dark:text-dark-warning'
                              : 'text-light-secondary-text dark:text-dark-secondary-text'
                          }
                        >
                          Δ {r.spread}
                        </span>
                      ) : (
                        <span className="text-light-muted-text">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                      {r.aggregatedScore !== null ? (
                        <>
                          {r.aggregatedScore}
                          <span className="text-[11px] font-normal text-light-muted-text">
                            /{r.maxScore}
                          </span>
                        </>
                      ) : (
                        <span className="text-light-muted-text">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-[12px] tabular-nums whitespace-nowrap">
                      {r.percentage !== null ? `${r.percentage}%` : '—'}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {r.isComplete ? (
                        <span className="px-2.5 py-0.5 rounded-[6px] text-[11px] font-semibold bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container">
                          {r.gradeBand}
                        </span>
                      ) : r.isPartial ? (
                        <span className="px-2.5 py-0.5 rounded-[6px] text-[11px] font-semibold bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container">
                          Partial ({r.submittedCount}/{r.assignedCount})
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-[6px] text-[11px] font-semibold bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-secondary-text">
                          Pending
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

// ─── 2. Analytics & Variance View (Recharts) ──────────────────────────

export function AnalyticsView({
  onOpenProject,
}: {
  onOpenProject: (id: string) => void;
}) {
  const {
    projects,
    judges,
    assignments,
    evaluations,
    criteria,
    activeCriteria,
    eventConfig,
    theme,
  } = usePems();

  const submittedEvals = useMemo(
    () => evaluations.filter((e) => e.status === 'submitted'),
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

  const criterionData = useMemo(() => {
    return activeCriteria.map((c) => {
      const vals = submittedEvals
        .map((e) => e.scores[c.id])
        .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      const mean = vals.length ? round1(vals.reduce((s, v) => s + v, 0) / vals.length) : 0;
      return {
        name: c.name.length > 14 ? `${c.name.slice(0, 14)}…` : c.name,
        fullName: c.name,
        mean,
        max: c.maxMarks,
      };
    });
  }, [activeCriteria, submittedEvals]);

  const judgeData = useMemo(() => {
    return judges
      .filter((j) => j.active)
      .map((j) => {
        const je = submittedEvals.filter((e) => e.judgeId === j.id);
        const scores = je.map((e) => e.totalScore);
        const mean = scores.length ? round1(scores.reduce((s, v) => s + v, 0) / scores.length) : 0;
        return {
          name: j.initials,
          fullName: j.name,
          mean,
          count: scores.length,
        };
      });
  }, [judges, submittedEvals]);

  const histogramData = useMemo(() => {
    const bands = [
      { band: '<60%', count: 0 },
      { band: '60-69%', count: 0 },
      { band: '70-79%', count: 0 },
      { band: '80-89%', count: 0 },
      { band: '90%+', count: 0 },
    ];
    results.forEach((r) => {
      if (r.percentage === null) return;
      if (r.percentage < 60) bands[0].count += 1;
      else if (r.percentage < 70) bands[1].count += 1;
      else if (r.percentage < 80) bands[2].count += 1;
      else if (r.percentage < 90) bands[3].count += 1;
      else bands[4].count += 1;
    });
    return bands;
  }, [results]);

  const varianceRows = useMemo(
    () =>
      results
        .filter((r) => r.spread !== null)
        .sort((a, b) => (b.spread ?? 0) - (a.spread ?? 0)),
    [results],
  );

  const primaryColor = theme === 'dark' ? '#75A9D1' : '#2563EB';
  const accentColor = theme === 'dark' ? '#42A99B' : '#0F766E';
  const mutedBar = theme === 'dark' ? '#292F38' : '#CBD5E1';
  const gridColor = theme === 'dark' ? '#1E242C' : '#E2E8F0';
  const axisColor = theme === 'dark' ? '#9AA3AE' : '#475569';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#111419' : '#F8FAFC',
    borderColor: theme === 'dark' ? '#292F38' : '#D3DCE8',
    borderRadius: 10,
    fontSize: 12,
  };

  if (submittedEvals.length === 0) {
    return (
      <EmptyState
        icon={<BarChart3 className="w-5 h-5" />}
        title="No analytics data yet"
        description="Once judges submit evaluations, criterion averages, examiner distributions, and inter-judge variance will render here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Criterion-wise Mean vs Max */}
        <section className="pems-card p-5 flex flex-col gap-3">
          <div>
            <h2 className="font-display text-[16px] font-semibold">
              Criterion Mean vs Max Marks
            </h2>
            <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
              Department-wide average across {submittedEvals.length} locked evaluation(s)
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={criterionData} margin={{ top: 10, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="max" name="Max Marks" fill={mutedBar} radius={[5, 5, 0, 0]} />
                <Bar dataKey="mean" name="Mean Awarded" fill={primaryColor} radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Judge Mean Scoring Comparison */}
        <section className="pems-card p-5 flex flex-col gap-3">
          <div>
            <h2 className="font-display text-[16px] font-semibold">
              Judge Scoring Mean Comparison
            </h2>
            <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
              Identify strict vs lenient grading patterns across examiners
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={judgeData} margin={{ top: 10, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: axisColor }} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [`${v}`, 'Mean Score']}
                  labelFormatter={(lbl) =>
                    judgeData.find((d) => d.name === lbl)?.fullName || String(lbl)
                  }
                />
                <Bar dataKey="mean" name="Mean Score" fill={accentColor} radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Bottom Row: Histogram + Inter-Judge Variance Moderation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 pems-card p-5 flex flex-col gap-3">
          <h2 className="font-display text-[16px] font-semibold">Score Band Distribution</h2>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogramData} margin={{ top: 10, right: 8, left: -18, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="band" tick={{ fontSize: 11, fill: axisColor }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: axisColor }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Projects" fill={primaryColor} radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-7 pems-card overflow-hidden flex flex-col">
          <div className="p-5 border-b border-light-border dark:border-dark-border">
            <h2 className="font-display text-[16px] font-semibold">
              Inter-Judge Variance Moderation
            </h2>
            <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
              Flags projects where max − min judge score is &ge; {eventConfig.varianceThreshold}{' '}
              marks
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-light-border dark:border-dark-border text-[11px] font-semibold uppercase text-light-secondary-text">
                  <th className="py-2.5 px-4">Project</th>
                  <th className="py-2.5 px-3 text-right">Low</th>
                  <th className="py-2.5 px-3 text-right">High</th>
                  <th className="py-2.5 px-3 text-right">Spread</th>
                  <th className="py-2.5 px-4">Flag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border dark:divide-dark-border">
                {varianceRows.map((r) => (
                  <tr key={r.project.id}>
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenProject(r.project.id)}
                        className="font-mono text-[12px] font-semibold text-light-primary dark:text-dark-primary hover:underline mr-2"
                      >
                        {r.project.code}
                      </button>
                      <span className="text-[12px] truncate">{r.project.title.slice(0, 34)}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.minScore}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {r.maxJudgeScore}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                      Δ {r.spread}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {r.highVariance ? (
                        <span className="px-2 py-0.5 rounded-[5px] text-[11px] font-semibold bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container">
                          Review
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-[5px] text-[11px] font-semibold bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container">
                          Aligned
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

// ─── 3. Reports & CSV Exports View ────────────────────────────────────

export function ReportsExportsView() {
  const {
    projects,
    students,
    judges,
    assignments,
    evaluations,
    criteria,
    activeCriteria,
    auditLogs,
    eventConfig,
    toast,
  } = usePems();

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

  const cards = [
    {
      title: 'Consolidated Results Sheet',
      desc: `Final ranks (complete projects only), individual judge totals, ${getAggregationLabel(eventConfig.aggregationRule)}, percentage, spread, and grade bands.`,
      meta: `${results.length} projects`,
      onExport: () => {
        downloadCsv(
          'pems-consolidated-results.csv',
          [
            'Rank',
            'Status',
            'Code',
            'Title',
            'Programme',
            'Panel',
            'Submitted/Assigned',
            'Score',
            'Max',
            'Percent',
            'Spread',
            'Grade Band',
          ],
          results.map((r) => [
            r.rank ?? 'Unranked',
            r.isComplete ? 'Complete' : r.isPartial ? 'Partial' : 'Pending',
            r.project.code,
            r.project.title,
            r.project.programme,
            r.project.panel,
            `${r.submittedCount}/${r.assignedCount}`,
            r.aggregatedScore ?? '',
            r.maxScore,
            r.percentage !== null ? `${r.percentage}%` : '',
            r.spread ?? '',
            r.gradeBand,
          ]),
        );
        toast('Downloaded Consolidated Results Sheet CSV.', 'success');
      },
    },
    {
      title: 'Detailed Criterion Breakdown',
      desc: 'Every independent judge evaluation with individual rubric criterion marks, recommendation, feedback, strengths, and lock timestamp.',
      meta: `${evaluations.length} records`,
      onExport: () => {
        downloadCsv(
          'pems-criterion-evaluations.csv',
          [
            'Project Code',
            'Project Title',
            'Judge',
            'Status',
            ...activeCriteria.map((c) => `${c.name} (/${c.maxMarks})`),
            'Total',
            'Max',
            'Recommendation',
            'Feedback',
            'Strengths',
            'Improvements',
            'Submitted At',
          ],
          evaluations.map((e) => [
            e.projectCode,
            e.projectTitle,
            e.judgeName,
            e.status,
            ...activeCriteria.map((c) => e.scores[c.id] ?? ''),
            e.totalScore,
            e.maxScore,
            e.recommendation,
            e.feedback,
            e.strengths,
            e.improvements,
            formatTimestamp(e.submittedAt),
          ]),
        );
        toast('Downloaded Detailed Criterion Breakdown CSV.', 'success');
      },
    },
    {
      title: 'Project Directory Export',
      desc: 'Complete academic project register including domain, programme, guide, panel, time slot, room, and linked students.',
      meta: `${projects.length} projects`,
      onExport: () => {
        downloadCsv(
          'pems-projects.csv',
          ['Code', 'Title', 'Domain', 'Programme', 'Type', 'Guide', 'Panel', 'Slot', 'Room', 'Students'],
          projects.map((p) => [
            p.code,
            p.title,
            p.category,
            p.programme,
            p.projectType,
            p.facultyGuide,
            p.panel,
            p.panelSlot,
            p.room,
            p.teamMembers.map((m) => `${m.registerNo} ${m.name}`).join('; '),
          ]),
        );
        toast('Downloaded Project Directory CSV.', 'success');
      },
    },
    {
      title: 'Central Student Roster (Admin Only)',
      desc: 'Student register numbers, cohorts, institutional emails, phone numbers, and linked project codes.',
      meta: `${students.length} students`,
      onExport: () => {
        downloadCsv(
          'pems-students.csv',
          ['Register No', 'Name', 'Cohort', 'Year', 'Email', 'Phone', 'Project Code'],
          students.map((s) => [
            s.registerNo,
            s.name,
            s.cohort,
            s.academicYear,
            s.email,
            s.phone,
            s.projectCode || 'Unassigned',
          ]),
        );
        toast('Downloaded Student Roster CSV.', 'success');
      },
    },
    {
      title: 'Judge Progress & Workload Summary',
      desc: 'Examiner panel assignments, target load, submitted count, draft count, and mean awarded score.',
      meta: `${judges.length} judges`,
      onExport: () => {
        downloadCsv(
          'pems-judge-progress.csv',
          ['Name', 'Email', 'Affiliation', 'Panel', 'Active', 'Assigned', 'Submitted', 'Target Load', 'Mean Score'],
          judges.map((j) => {
            const ja = assignments.filter((a) => a.judgeId === j.id);
            const je = evaluations.filter((e) => e.judgeId === j.id && e.status === 'submitted');
            const mean = je.length
              ? round1(je.reduce((s, e) => s + e.totalScore, 0) / je.length)
              : '';
            return [
              j.name,
              j.email,
              j.affiliation,
              j.panel,
              j.active ? 'Yes' : 'No',
              ja.length,
              je.length,
              j.targetLoad,
              mean,
            ];
          }),
        );
        toast('Downloaded Judge Progress Summary CSV.', 'success');
      },
    },
    {
      title: 'Immutable Audit Trail Log',
      desc: 'Chronological record of submissions, authorized reopens with reasons, allocations, and configuration updates.',
      meta: `${auditLogs.length} events`,
      onExport: () => {
        downloadCsv(
          'pems-audit-trail.csv',
          ['Timestamp', 'Action', 'Entity Type', 'Entity', 'Actor', 'Role', 'Details'],
          auditLogs.map((l) => [
            formatTimestamp(l.timestamp),
            l.action,
            l.entityType,
            l.entityLabel,
            `${l.actorName} (${l.actorEmail})`,
            l.actorRole,
            l.details,
          ]),
        );
        toast('Downloaded Immutable Audit Trail CSV.', 'success');
      },
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="pems-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="font-display text-[24px] font-bold tracking-tight">Reports &amp; Exports</h1>
          <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
            Generate official CSV spreadsheets and printable department moderation sheets.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="h-10 px-4 rounded-[9px] border border-light-border dark:border-dark-border text-[13px] font-medium inline-flex items-center gap-2 self-start"
        >
          <Printer className="w-4 h-4" />
          Print Executive Summary
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 print:hidden">
        {cards.map((c) => (
          <article key={c.title} className="pems-card p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <FileText className="w-4 h-4 text-light-primary dark:text-dark-primary" />
                <span className="font-mono text-[11px] text-light-muted-text">{c.meta}</span>
              </div>
              <h2 className="font-display text-[16px] font-semibold">{c.title}</h2>
              <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text leading-relaxed">
                {c.desc}
              </p>
            </div>
            <button
              type="button"
              onClick={c.onExport}
              className="w-full h-9 rounded-[9px] bg-light-surface-secondary dark:bg-dark-surface-secondary hover:bg-light-surface-hover dark:hover:bg-dark-surface-hover border border-light-border dark:border-dark-border text-[12px] font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
          </article>
        ))}
      </div>

      {/* Printable Official Summary Sheet */}
      <section className="pems-card p-6">
        <div className="flex items-start justify-between border-b border-light-border dark:border-dark-border pb-4 mb-4">
          <div>
            <p className="text-[12px] font-medium text-light-secondary-text">
              {eventConfig.collegeName} · {eventConfig.department}
            </p>
            <h2 className="font-display text-[18px] font-bold mt-0.5">
              {eventConfig.title} — Executive Summary
            </h2>
          </div>
          <span className="font-mono text-[11px] text-light-muted-text">
            {eventConfig.academicYear}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[13px]">
          <div>
            <p className="text-light-muted-text text-[11px]">Projects Finalized</p>
            <p className="font-mono font-bold text-[16px]">
              {results.filter((r) => r.isComplete).length} / {projects.length}
            </p>
          </div>
          <div>
            <p className="text-light-muted-text text-[11px]">Evaluations Locked</p>
            <p className="font-mono font-bold text-[16px]">
              {evaluations.filter((e) => e.status === 'submitted').length} / {assignments.length}
            </p>
          </div>
          <div>
            <p className="text-light-muted-text text-[11px]">Aggregation Rule</p>
            <p className="font-semibold text-[14px]">
              {getAggregationLabel(eventConfig.aggregationRule)}
            </p>
          </div>
          <div>
            <p className="text-light-muted-text text-[11px]">Coordinator</p>
            <p className="font-semibold text-[14px]">{eventConfig.coordinatorName}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
