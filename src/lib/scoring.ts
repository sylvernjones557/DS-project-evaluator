import type {
  AggregationRule,
  Assignment,
  Criterion,
  Evaluation,
  Project,
} from '../types/pems';

export interface ProjectResultRow {
  project: Project;
  assignedCount: number;
  submittedCount: number;
  draftCount: number;
  pendingCount: number;
  reopenedCount: number;
  evaluations: Evaluation[];
  submittedEvaluations: Evaluation[];
  aggregatedScore: number | null;
  maxScore: number;
  percentage: number | null;
  minScore: number | null;
  maxJudgeScore: number | null;
  spread: number | null;
  isComplete: boolean;
  isPartial: boolean;
  highVariance: boolean;
  rank: number | null;
  gradeBand: string;
}

export function computeAggregatedScore(
  values: number[],
  rule: AggregationRule,
): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);

  switch (rule) {
    case 'median': {
      const mid = Math.floor(sorted.length / 2);
      const val =
        sorted.length % 2 !== 0
          ? sorted[mid]
          : (sorted[mid - 1] + sorted[mid]) / 2;
      return round2(val);
    }
    case 'trimmed_mean': {
      if (sorted.length >= 3) {
        const inner = sorted.slice(1, sorted.length - 1);
        return round2(inner.reduce((s, v) => s + v, 0) / inner.length);
      }
      return round2(sorted.reduce((s, v) => s + v, 0) / sorted.length);
    }
    case 'highest':
      return round2(sorted[sorted.length - 1]);
    case 'average':
    default:
      return round2(sorted.reduce((s, v) => s + v, 0) / sorted.length);
  }
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function round1(n: number): number {
  return Math.round((n + Number.EPSILON) * 10) / 10;
}

export function getGradeBand(percentage: number | null): string {
  if (percentage === null) return 'Pending';
  if (percentage >= 90) return 'O · Distinction';
  if (percentage >= 80) return 'A+ · First Class';
  if (percentage >= 70) return 'A · Very Good';
  if (percentage >= 60) return 'B+ · Good';
  if (percentage >= 50) return 'B · Pass';
  return 'R · Revise';
}

export function getAggregationLabel(rule: AggregationRule): string {
  switch (rule) {
    case 'average':
      return 'Arithmetic Mean';
    case 'median':
      return 'Median Score';
    case 'trimmed_mean':
      return 'Trimmed Mean';
    case 'highest':
      return 'Highest Score';
  }
}

export function buildProjectResults(
  projects: Project[],
  assignments: Assignment[],
  evaluations: Evaluation[],
  criteria: Criterion[],
  rule: AggregationRule,
  varianceThreshold = 12,
): ProjectResultRow[] {
  const activeMax =
    criteria.filter((c) => c.active).reduce((s, c) => s + c.maxMarks, 0) || 100;

  const rows: ProjectResultRow[] = projects.map((project) => {
    const projAssignments = assignments.filter((a) => a.projectId === project.id);
    const projEvals = evaluations.filter((e) => e.projectId === project.id);
    const submittedEvals = projEvals.filter((e) => e.status === 'submitted');
    const draftCount = projAssignments.filter((a) => a.status === 'draft').length;
    const reopenedCount = projAssignments.filter((a) => a.status === 'reopened').length;
    const submittedCount = submittedEvals.length;
    const assignedCount = Math.max(projAssignments.length, project.assignedJudgeIds.length);
    const pendingCount = Math.max(0, assignedCount - submittedCount - draftCount - reopenedCount);

    const isComplete = assignedCount > 0 && submittedCount === assignedCount;
    const isPartial = submittedCount > 0 && submittedCount < assignedCount;

    const normalizedScores = submittedEvals.map((e) => e.totalScore);
    const maxScore = submittedEvals[0]?.maxScore || activeMax;
    const aggregatedScore = computeAggregatedScore(normalizedScores, rule);
    const percentage =
      aggregatedScore !== null && maxScore > 0
        ? round1((aggregatedScore / maxScore) * 100)
        : null;
    const minScore = normalizedScores.length > 0 ? Math.min(...normalizedScores) : null;
    const maxJudgeScore = normalizedScores.length > 0 ? Math.max(...normalizedScores) : null;
    const spread =
      minScore !== null && maxJudgeScore !== null && normalizedScores.length >= 2
        ? round1(maxJudgeScore - minScore)
        : null;

    return {
      project,
      assignedCount,
      submittedCount,
      draftCount,
      pendingCount,
      reopenedCount,
      evaluations: projEvals,
      submittedEvaluations: submittedEvals,
      aggregatedScore,
      maxScore,
      percentage,
      minScore,
      maxJudgeScore,
      spread,
      isComplete,
      isPartial,
      highVariance: spread !== null && spread >= varianceThreshold,
      rank: null,
      gradeBand: isComplete ? getGradeBand(percentage) : isPartial ? 'Partial' : 'Pending',
    };
  });

  // Assign official ranks strictly to COMPLETE projects only (ties share rank)
  const completeSorted = rows
    .filter((r) => r.isComplete && r.aggregatedScore !== null)
    .sort((a, b) => (b.aggregatedScore ?? 0) - (a.aggregatedScore ?? 0));

  let currentRank = 1;
  completeSorted.forEach((row, idx) => {
    if (
      idx > 0 &&
      completeSorted[idx - 1].aggregatedScore !== row.aggregatedScore
    ) {
      currentRank = idx + 1;
    }
    row.rank = currentRank;
  });

  return rows;
}

export function getInitials(name: string): string {
  const cleaned = name
    .replace(/\b(Dr|Prof|Mr|Ms|Mrs|Rev|Fr)\.?\s*/gi, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EX';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatTimestamp(date: Date | null): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatShortTime(date: Date | null): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatRelativeTime(date: Date | null): string {
  if (!date) return 'just now';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatNextProjectCode(projects: Project[]): string {
  const year = 2026;
  const maxNum = projects.reduce((max, p) => {
    const match = p.code.match(/(\d+)$/);
    if (!match) return max;
    const n = parseInt(match[1], 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  return `DS-${year}-${String(maxNum + 1).padStart(3, '0')}`;
}
