import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import type { Evaluation, EvaluationStatus, ProjectStatus } from '../../types/pems';

/** Stitch-faithful 156×88 semicircle gauge with dynamic needle */
export function SemicircleGauge({
  percent,
  valueLabel,
  subLabel,
  suffix = '%',
}: {
  percent: number;
  valueLabel: string;
  subLabel: string;
  suffix?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const arcLength = Math.PI * 64; // ~201.06
  const dashOffset = arcLength * (1 - clamped / 100);
  // Angle from 180 deg (left) to 0 deg (right)
  const rad = Math.PI * (1 - clamped / 100);
  const needleLen = 50;
  const nx = 78 + needleLen * Math.cos(rad);
  const ny = 78 - needleLen * Math.sin(rad);

  return (
    <div className="flex flex-col items-center justify-center py-2">
      <svg width="156" height="88" viewBox="0 0 156 88" aria-hidden="true">
        <path
          d="M 14 78 A 64 64 0 0 1 142 78"
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
          className="text-light-surface-secondary dark:text-dark-surface-secondary"
        />
        <path
          d="M 14 78 A 64 64 0 0 1 142 78"
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={arcLength.toFixed(1)}
          strokeDashoffset={dashOffset.toFixed(1)}
          className="text-light-primary dark:text-dark-primary transition-all duration-300"
        />
        <line
          x1="78"
          y1="78"
          x2={nx.toFixed(1)}
          y2={ny.toFixed(1)}
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="text-light-main-text dark:text-dark-main-text"
        />
        <circle
          cx="78"
          cy="78"
          r="5"
          fill="currentColor"
          className="text-light-main-text dark:text-dark-main-text"
        />
      </svg>
      <p className="font-mono text-[28px] font-bold leading-none tracking-tight text-light-main-text dark:text-dark-main-text tabular-nums mt-2">
        {valueLabel}
        <span className="text-[14px] font-medium text-light-secondary-text dark:text-dark-secondary-text">
          {suffix}
        </span>
      </p>
      <p className="font-mono text-[12px] text-light-secondary-text dark:text-dark-secondary-text tabular-nums mt-1.5">
        {subLabel}
      </p>
    </div>
  );
}

/** Stitch-faithful range bar (used for Judge Load & Inter-Judge Score Spread) */
export function RangeBar({
  min,
  max,
  current,
  scaleMax,
  ariaLabel,
}: {
  min: number;
  max: number;
  current: number;
  scaleMax: number;
  ariaLabel: string;
}) {
  const safeScale = scaleMax > 0 ? scaleMax : 100;
  const leftPct = Math.max(0, Math.min(96, (min / safeScale) * 100));
  const rightPct = Math.max(leftPct + 4, Math.min(100, (max / safeScale) * 100));
  const widthPct = Math.max(4, rightPct - leftPct);
  const markerPct = Math.max(1, Math.min(99, (current / safeScale) * 100));

  return (
    <div className="relative h-8 flex items-center" role="img" aria-label={ariaLabel}>
      <div className="w-full h-1 rounded-full bg-light-surface-secondary dark:bg-dark-surface-secondary" />
      <div
        className="absolute h-6 rounded-[6px] bg-light-primary-container dark:bg-dark-primary-container border border-light-primary dark:border-dark-primary"
        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
      />
      <div
        className="absolute h-9 w-0.5 rounded-full bg-light-main-text dark:bg-dark-main-text"
        style={{ left: `${markerPct}%` }}
      />
    </div>
  );
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const map: Record<ProjectStatus, { label: string; cls: string }> = {
    finalized: {
      label: 'Finalized',
      cls: 'text-light-success dark:text-dark-success bg-light-success-container dark:bg-dark-success-container',
    },
    evaluating: {
      label: 'Evaluating',
      cls: 'text-light-on-primary-container dark:text-dark-on-primary-container bg-light-primary-container dark:bg-dark-primary-container',
    },
    in_progress: {
      label: 'In Progress',
      cls: 'text-light-on-warning-container dark:text-dark-on-warning-container bg-light-warning-container dark:bg-dark-warning-container',
    },
    scheduled: {
      label: 'Scheduled',
      cls: 'text-light-secondary-text dark:text-dark-secondary-text bg-light-surface-secondary dark:bg-dark-surface-secondary',
    },
  };
  const item = map[status] || map.scheduled;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-[6px] font-label text-[12px] font-semibold whitespace-nowrap ${item.cls}`}
    >
      {item.label}
    </span>
  );
}

export function EvalStatusBadge({ status }: { status: EvaluationStatus }) {
  const map: Record<EvaluationStatus, { label: string; cls: string }> = {
    submitted: {
      label: 'Submitted',
      cls: 'text-light-success dark:text-dark-success bg-light-success-container dark:bg-dark-success-container',
    },
    draft: {
      label: 'Draft',
      cls: 'text-light-on-primary-container dark:text-dark-on-primary-container bg-light-primary-container dark:bg-dark-primary-container',
    },
    reopened: {
      label: 'Reopened',
      cls: 'text-light-on-danger-container dark:text-dark-on-danger-container bg-light-danger-container dark:bg-dark-danger-container',
    },
    pending: {
      label: 'Pending',
      cls: 'text-light-on-warning-container dark:text-dark-on-warning-container bg-light-warning-container dark:bg-dark-warning-container',
    },
  };
  const item = map[status] || map.pending;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-[6px] font-label text-[12px] font-semibold whitespace-nowrap ${item.cls}`}
    >
      {item.label}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  maxWidth = 'max-w-lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-light-main-text/40 dark:bg-dark-canvas/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} rounded-[14px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-5 shadow-xl my-auto max-h-[90vh] overflow-y-auto`}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="min-w-0">
            <h2 className="font-display text-[18px] font-semibold tracking-tight text-light-main-text dark:text-dark-main-text">
              {title}
            </h2>
            {description && (
              <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-1">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-[6px] inline-flex items-center justify-center text-light-secondary-text dark:text-dark-secondary-text hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ReopenEvaluationModal({
  evaluation,
  onClose,
  onConfirm,
}: {
  evaluation: Evaluation | null;
  onClose: () => void;
  onConfirm: (evaluation: Evaluation, reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setReason('');
    setError('');
    setSubmitting(false);
  }, [evaluation?.id]);

  if (!evaluation) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      setError('Enter an administrative reason (at least 5 characters) for the audit trail.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onConfirm(evaluation, reason.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reopen evaluation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(evaluation)}
      onClose={onClose}
      title="Authorize Evaluation Reopen"
      description="Reopening a locked evaluation records an immutable audit entry with your administrator identity and reason. The judge must re-submit to finalize."
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="p-3 rounded-[9px] bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
              {evaluation.projectCode}
            </p>
            <p className="text-[14px] font-semibold text-light-main-text dark:text-dark-main-text truncate">
              {evaluation.judgeName}
            </p>
          </div>
          <span className="font-mono text-[15px] font-semibold tabular-nums text-light-main-text dark:text-dark-main-text shrink-0">
            {evaluation.totalScore}/{evaluation.maxScore}
          </span>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-light-main-text dark:text-dark-main-text">
            Reason for reopening <span className="text-light-danger dark:text-dark-danger">*</span>
          </span>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            required
            placeholder="e.g. Examiner requested correction on Technical Implementation criterion after viva clarification"
            className="p-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px] text-light-main-text dark:text-dark-main-text placeholder:text-light-muted-text dark:placeholder:text-dark-muted-text focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
          />
          {error && (
            <span className="text-[12px] text-light-danger dark:text-dark-danger">{error}</span>
          )}
        </label>

        <div className="flex justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-[9px] border border-light-border dark:border-dark-border text-[13px] font-medium text-light-main-text dark:text-dark-main-text hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-10 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold hover:bg-light-primary-hover dark:hover:bg-dark-primary-hover transition-colors disabled:opacity-60"
          >
            {submitting ? 'Authorizing...' : 'Authorize Reopen'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="pems-card p-10 flex flex-col items-center justify-center text-center gap-3">
      <div className="w-11 h-11 rounded-[9px] bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border flex items-center justify-center text-light-secondary-text dark:text-dark-secondary-text">
        {icon}
      </div>
      <div className="max-w-md">
        <h3 className="font-display text-[17px] font-semibold text-light-main-text dark:text-dark-main-text">
          {title}
        </h3>
        <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-1">
          {description}
        </p>
      </div>
      {action && <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">{action}</div>}
    </div>
  );
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: Array<{ id: string; type: 'success' | 'error' | 'info'; text: string }>;
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-[12px] bg-light-surface dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border shadow-lg text-[13px] text-light-main-text dark:text-dark-main-text"
        >
          {t.type === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-light-success dark:text-dark-success shrink-0 mt-0.5" />
          )}
          {t.type === 'error' && (
            <AlertTriangle className="w-4 h-4 text-light-danger dark:text-dark-danger shrink-0 mt-0.5" />
          )}
          {t.type === 'info' && (
            <Info className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0 mt-0.5" />
          )}
          <span className="flex-1 leading-snug">{t.text}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss message"
            className="text-light-muted-text dark:text-dark-muted-text hover:text-light-main-text dark:hover:text-dark-main-text"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

export const INPUT_CLS =
  'w-full h-11 px-3.5 rounded-[9px] bg-light-surface dark:bg-dark-canvas border border-light-border dark:border-dark-border font-body text-[14px] text-light-main-text dark:text-dark-main-text placeholder:text-light-muted-text dark:placeholder:text-dark-muted-text focus:border-light-primary dark:focus:border-dark-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/40 dark:focus-visible:ring-dark-primary/40 transition-colors';

export const SELECT_CLS =
  'w-full h-11 px-3 rounded-[9px] bg-light-surface dark:bg-dark-canvas border border-light-border dark:border-dark-border font-body text-[14px] text-light-main-text dark:text-dark-main-text focus:border-light-primary dark:focus:border-dark-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/40 dark:focus-visible:ring-dark-primary/40 transition-colors';

export const TEXTAREA_CLS =
  'w-full p-3.5 rounded-[9px] bg-light-surface dark:bg-dark-canvas border border-light-border dark:border-dark-border font-body text-[14px] text-light-main-text dark:text-dark-main-text placeholder:text-light-muted-text dark:placeholder:text-dark-muted-text focus:border-light-primary dark:focus:border-dark-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/40 dark:focus-visible:ring-dark-primary/40 transition-colors';
