import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Database,
  Edit3,
  ListChecks,
  Moon,
  Plus,
  Search,
  Shield,
  Sun,
  Trash2,
} from 'lucide-react';
import { usePems } from '../../context/PemsContext';
import {
  addAdminUser,
  deleteCriterion,
  removeAdminUser,
  saveCriterion,
  saveEventConfig,
  updateUserRole,
} from '../../lib/pemsService';
import { formatTimestamp } from '../../lib/scoring';
import { seedCapstoneDataset } from '../../lib/seedData';
import type {
  AggregationRule,
  Criterion,
  EventStatus,
  PortalRole,
} from '../../types/pems';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  VALIDATION_LIMITS,
} from '../../types/pems';
import {
  EmptyState,
  INPUT_CLS,
  Modal,
  SELECT_CLS,
  TEXTAREA_CLS,
} from '../ui/Primitives';

// ─── 1. Evaluation Criteria Builder ───────────────────────────────────

export function CriteriaBuilderView() {
  const { user, criteria, activeCriteria, activeMaxMarks, eventConfig, evaluations, toast } =
    usePems();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Criterion | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Criterion | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [guidance, setGuidance] = useState('');
  const [category, setCategory] = useState('Technical');
  const [maxMarks, setMaxMarks] = useState(15);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const hasSubmitted = evaluations.some((e) => e.status === 'submitted');
  const sumMismatch = activeCriteria.length > 0 && activeMaxMarks !== eventConfig.targetMaxMarks;

  const openNew = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setGuidance('');
    setCategory('Technical');
    setMaxMarks(15);
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (c: Criterion) => {
    setEditing(c);
    setName(c.name);
    setDescription(c.description);
    setGuidance(c.guidance);
    setCategory(c.category);
    setMaxMarks(c.maxMarks);
    setActive(c.active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !name.trim()) return;
    setSaving(true);
    try {
      await saveCriterion(
        {
          name: name.trim(),
          description: description.trim(),
          guidance: guidance.trim(),
          category: category.trim(),
          maxMarks: Math.max(1, Number(maxMarks) || 10),
          order: editing ? editing.order : criteria.length + 1,
          active,
        },
        { email: user.email, name: user.displayName || user.email, role: 'admin', uid: user.uid },
        editing?.id,
      );
      toast(editing ? 'Criterion updated.' : 'Criterion added to rubric.', 'success');
      setModalOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save criterion.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const moveOrder = async (idx: number, dir: -1 | 1) => {
    if (!user?.email) return;
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= criteria.length) return;
    const a = criteria[idx];
    const b = criteria[swapIdx];
    const actor = {
      email: user.email,
      name: user.displayName || user.email,
      role: 'admin' as const,
      uid: user.uid,
    };
    try {
      await Promise.all([
        saveCriterion({ ...a, order: swapIdx + 1 }, actor, a.id),
        saveCriterion({ ...b, order: idx + 1 }, actor, b.id),
      ]);
      toast('Reordered rubric criteria.', 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to reorder.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete || !user?.email) return;
    try {
      await deleteCriterion(confirmDelete.id, confirmDelete.name, {
        email: user.email,
        name: user.displayName || user.email,
        role: 'admin',
        uid: user.uid,
      });
      toast(`Deleted "${confirmDelete.name}".`, 'info');
      setConfirmDelete(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete criterion.', 'error');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="pems-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-bold tracking-tight">
            Evaluation Criteria Builder
          </h1>
          <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
            Configure dynamic rubric dimensions, maximum marks, and scoring guidance. Changes reflect
            live in the Judge Evaluation Portal.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <p className="font-mono text-[22px] font-bold tabular-nums leading-none">
              {activeMaxMarks}
              <span className="text-[13px] text-light-muted-text">
                /{eventConfig.targetMaxMarks}
              </span>
            </p>
            <p className="text-[10px] text-light-secondary-text mt-1">Active total marks</p>
          </div>
          <button
            type="button"
            onClick={openNew}
            className="h-10 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Criterion
          </button>
        </div>
      </div>

      {(sumMismatch || hasSubmitted) && (
        <div className="flex flex-col gap-2">
          {sumMismatch && (
            <div className="px-4 py-3 rounded-[10px] bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container text-[12px] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Active criteria sum to <strong className="font-mono">{activeMaxMarks}</strong> marks,
              while Event Configuration target maximum is{' '}
              <strong className="font-mono">{eventConfig.targetMaxMarks}</strong>.
            </div>
          )}
          {hasSubmitted && (
            <div className="px-4 py-2.5 rounded-[10px] bg-light-primary-container/70 dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-[12px]">
              Submitted evaluations already exist. Existing locked totals remain preserved; prefer
              deactivating rather than deleting criteria mid-event.
            </div>
          )}
        </div>
      )}

      {criteria.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="w-5 h-5" />}
          title="No rubric criteria configured"
          description="Add evaluation criteria such as Problem Identification, Innovation, Technical Implementation, and Presentation."
          action={
            <button
              type="button"
              onClick={openNew}
              className="h-9 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold"
            >
              Create First Criterion
            </button>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {criteria.map((c, idx) => (
            <article
              key={c.id}
              className={`pems-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                !c.active ? 'opacity-60' : ''
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span className="w-8 h-8 rounded-[8px] bg-light-surface-secondary dark:bg-dark-surface-secondary font-mono text-[12px] font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-[15px] font-semibold">{c.name}</h2>
                    <span className="text-[11px] px-2 py-0.5 rounded-[5px] bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-secondary-text">
                      {c.category}
                    </span>
                    {!c.active && (
                      <span className="text-[10px] font-mono text-light-muted-text">Inactive</span>
                    )}
                  </div>
                  {c.description && (
                    <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-1">
                      {c.description}
                    </p>
                  )}
                  {c.guidance && (
                    <p className="text-[11px] text-light-muted-text mt-1">
                      Guidance: {c.guidance}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <span className="font-mono text-[16px] font-bold px-3 py-1 rounded-[8px] bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container tabular-nums">
                  {c.maxMarks}m
                </span>
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveOrder(idx, -1)}
                  aria-label="Move up"
                  className="w-8 h-8 rounded-[7px] border border-light-border dark:border-dark-border inline-flex items-center justify-center disabled:opacity-30"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === criteria.length - 1}
                  onClick={() => moveOrder(idx, 1)}
                  aria-label="Move down"
                  className="w-8 h-8 rounded-[7px] border border-light-border dark:border-dark-border inline-flex items-center justify-center disabled:opacity-30"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(c)}
                  aria-label={`Edit ${c.name}`}
                  className="w-8 h-8 rounded-[7px] inline-flex items-center justify-center hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(c)}
                  aria-label={`Delete ${c.name}`}
                  className="w-8 h-8 rounded-[7px] text-light-danger dark:text-dark-danger inline-flex items-center justify-center hover:bg-light-danger-container dark:hover:bg-dark-danger-container"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Criterion' : 'Add Rubric Criterion'}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Criterion Name *</span>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.CRITERION_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Technical Implementation"
              className={INPUT_CLS}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium">Maximum Marks *</span>
              <input
                type="number"
                required
                min={1}
                max={500}
                value={maxMarks}
                onChange={(e) => setMaxMarks(Number(e.target.value))}
                className={`${INPUT_CLS} font-mono`}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium">Category</span>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Technical, Research, Viva..."
                className={INPUT_CLS}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Description</span>
            <textarea
              rows={2}
              maxLength={VALIDATION_LIMITS.CRITERION_DESC_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={TEXTAREA_CLS}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Examiner Evaluation Guidance</span>
            <textarea
              rows={2}
              maxLength={VALIDATION_LIMITS.CRITERION_GUIDANCE_MAX}
              value={guidance}
              onChange={(e) => setGuidance(e.target.value)}
              placeholder="What distinguishes full marks vs partial credit?"
              className={TEXTAREA_CLS}
            />
          </label>
          <label className="inline-flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            <span>Active in Judge Evaluation Workspace</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-10 px-4 rounded-[9px] border border-light-border dark:border-dark-border text-[13px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Criterion'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete Criterion?"
        description="Consider setting it to inactive instead if locked evaluations already reference it."
        maxWidth="max-w-sm"
      >
        <p className="text-[13px] font-medium mb-4">{confirmDelete?.name}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmDelete(null)}
            className="h-9 px-3.5 rounded-[8px] border border-light-border dark:border-dark-border text-[13px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="h-9 px-3.5 rounded-[8px] bg-light-danger dark:bg-dark-danger text-light-on-danger dark:text-dark-on-danger text-[13px] font-semibold"
          >
            Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}

// ─── 2. Event Configuration View ──────────────────────────────────────

export function EventConfigView() {
  const { user, eventConfig, toast } = usePems();
  const [form, setForm] = useState({ ...eventConfig });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({ ...eventConfig });
  }, [eventConfig]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    setSaving(true);
    try {
      const { id: _id, updatedAt: _u, ...rest } = form;
      await saveEventConfig(rest, {
        email: user.email,
        name: user.displayName || user.email,
        role: 'admin',
        uid: user.uid,
      });
      toast('Event configuration saved.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save configuration.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 max-w-4xl">
      <div className="pems-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-bold tracking-tight">Event Configuration</h1>
          <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
            Institutional metadata, scoring aggregation rules, moderation thresholds, and privacy toggles.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="h-10 px-5 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold disabled:opacity-60 shrink-0 self-start"
        >
          {saving ? 'Saving...' : 'Save Configuration'}
        </button>
      </div>

      <section className="pems-card p-6 flex flex-col gap-4">
        <h2 className="font-display text-[16px] font-semibold">Event Metadata</h2>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium">Event Title</span>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className={INPUT_CLS}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium">Description</span>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className={TEXTAREA_CLS}
          />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Institution</span>
            <input
              type="text"
              value={form.collegeName}
              onChange={(e) => setForm({ ...form, collegeName: e.target.value })}
              className={INPUT_CLS}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Department</span>
            <input
              type="text"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className={INPUT_CLS}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Academic Year</span>
            <input
              type="text"
              value={form.academicYear}
              onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
              className={`${INPUT_CLS} font-mono`}
            />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Event Status</span>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as EventStatus })}
              className={SELECT_CLS}
            >
              <option value="draft">Draft</option>
              <option value="scheduled">Scheduled</option>
              <option value="evaluating">Evaluating (Live)</option>
              <option value="completed">Completed</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Presentation Date &amp; Time</span>
            <input
              type="text"
              value={form.presentationDate}
              onChange={(e) => setForm({ ...form, presentationDate: e.target.value })}
              className={INPUT_CLS}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Lock Cutoff Time</span>
            <input
              type="text"
              value={form.lockDeadline}
              onChange={(e) => setForm({ ...form, lockDeadline: e.target.value })}
              className={`${INPUT_CLS} font-mono`}
            />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Venue</span>
            <input
              type="text"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              className={INPUT_CLS}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Cohorts Summary</span>
            <input
              type="text"
              value={form.batchesSummary}
              onChange={(e) => setForm({ ...form, batchesSummary: e.target.value })}
              className={INPUT_CLS}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Coordinator Name</span>
            <input
              type="text"
              value={form.coordinatorName}
              onChange={(e) => setForm({ ...form, coordinatorName: e.target.value })}
              className={INPUT_CLS}
            />
          </label>
        </div>
      </section>

      <section className="pems-card p-6 flex flex-col gap-4">
        <h2 className="font-display text-[16px] font-semibold">Scoring &amp; Moderation Policies</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Default Aggregation Rule</span>
            <select
              value={form.aggregationRule}
              onChange={(e) =>
                setForm({ ...form, aggregationRule: e.target.value as AggregationRule })
              }
              className={SELECT_CLS}
            >
              <option value="average">Arithmetic Mean</option>
              <option value="median">Median Score</option>
              <option value="trimmed_mean">Trimmed Mean</option>
              <option value="highest">Highest Score</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Target Max Marks</span>
            <input
              type="number"
              min={1}
              max={1000}
              value={form.targetMaxMarks}
              onChange={(e) => setForm({ ...form, targetMaxMarks: Number(e.target.value) })}
              className={`${INPUT_CLS} font-mono`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Target Benchmark Score</span>
            <input
              type="number"
              min={0}
              max={1000}
              value={form.benchmarkScore}
              onChange={(e) => setForm({ ...form, benchmarkScore: Number(e.target.value) })}
              className={`${INPUT_CLS} font-mono`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Min Judges / Project</span>
            <input
              type="number"
              min={1}
              max={15}
              value={form.minJudgesPerProject}
              onChange={(e) => setForm({ ...form, minJudgesPerProject: Number(e.target.value) })}
              className={`${INPUT_CLS} font-mono`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Max Judges / Project</span>
            <input
              type="number"
              min={1}
              max={15}
              value={form.maxJudgesPerProject}
              onChange={(e) => setForm({ ...form, maxJudgesPerProject: Number(e.target.value) })}
              className={`${INPUT_CLS} font-mono`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Variance Flag Threshold (Δ)</span>
            <input
              type="number"
              min={1}
              max={100}
              value={form.varianceThreshold}
              onChange={(e) => setForm({ ...form, varianceThreshold: Number(e.target.value) })}
              className={`${INPUT_CLS} font-mono`}
            />
          </label>
        </div>

        <div className="flex flex-col gap-2.5 pt-2 border-t border-light-border dark:border-dark-border text-[13px]">
          <label className="inline-flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={form.blindScoring}
              onChange={(e) => setForm({ ...form, blindScoring: e.target.checked })}
            />
            <span>Blind independent scoring (judges never view peer evaluations)</span>
          </label>
          <label className="inline-flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={form.hideStudentIdentity}
              onChange={(e) => setForm({ ...form, hideStudentIdentity: e.target.checked })}
            />
            <span>Mask student names in Judge Evaluation Portal (show register codes only)</span>
          </label>
          <label className="inline-flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={form.requireFeedbackOnSubmit}
              onChange={(e) => setForm({ ...form, requireFeedbackOnSubmit: e.target.checked })}
            />
            <span>Require qualitative feedback before final submission lock</span>
          </label>
        </div>
      </section>
    </form>
  );
}

// ─── 3. Access Management View ────────────────────────────────────────

export function AccessManagementView() {
  const { user, admins, users, toast } = usePems();
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !uid.trim() || !email.trim()) return;
    setAdding(true);
    try {
      await addAdminUser(uid.trim(), email.trim(), name.trim() || email.trim(), {
        email: user.email,
        name: user.displayName || user.email,
        role: 'admin',
        uid: user.uid,
      });
      setUid('');
      setEmail('');
      setName('');
      toast('Administrator granted in /admins registry.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to grant admin.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveAdmin = async (targetUid: string, targetEmail: string) => {
    if (!user?.email) return;
    if (targetUid === user.uid || targetEmail.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
      toast('You cannot revoke the active or bootstrapped administrator.', 'error');
      return;
    }
    try {
      await removeAdminUser(targetUid, targetEmail, {
        email: user.email,
        name: user.displayName || user.email,
        role: 'admin',
        uid: user.uid,
      });
      toast(`Revoked admin access for ${targetEmail}.`, 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to revoke admin.', 'error');
    }
  };

  const handleRoleChange = async (targetUid: string, role: PortalRole, active: boolean) => {
    if (!user?.email) return;
    try {
      await updateUserRole(targetUid, role, active, {
        email: user.email,
        name: user.displayName || user.email,
        role: 'admin',
        uid: user.uid,
      });
      toast('Updated user record.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update user.', 'error');
    }
  };

  return (
    <div className="flex flex-col gap-5 max-w-5xl">
      <div className="pems-card p-6">
        <div className="flex items-center gap-2.5">
          <Shield className="w-5 h-5 text-light-primary dark:text-dark-primary" />
          <h1 className="font-display text-[22px] font-bold tracking-tight">Access Management</h1>
        </div>
        <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-1">
          Manage administrator privileges and monitor authenticated Google accounts. Security rules
          enforce strict database isolation between Administrators and Judges — review{' '}
          <span className="font-mono text-[12px]">firestore.rules</span> before department-wide rollout.
        </p>
      </div>

      {/* Administrators Registry */}
      <section className="pems-card p-6 flex flex-col gap-4">
        <h2 className="font-display text-[16px] font-semibold">Administrator Registry</h2>
        <div className="flex flex-col divide-y divide-light-border dark:divide-dark-border text-[13px]">
          <div className="py-2.5 flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold">Bootstrapped Primary Administrator</p>
              <p className="font-mono text-[11px] text-light-secondary-text">
                {BOOTSTRAPPED_ADMIN_EMAIL}
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-[5px] text-[10px] font-semibold bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
              Primary
            </span>
          </div>
          {admins.map((a) => (
            <div key={a.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium truncate">{a.name}</p>
                <p className="font-mono text-[11px] text-light-secondary-text truncate">
                  {a.email} · UID: {a.uid}
                </p>
              </div>
              {a.uid !== user?.uid && (
                <button
                  type="button"
                  onClick={() => handleRemoveAdmin(a.uid, a.email)}
                  className="h-8 px-3 rounded-[7px] text-[12px] text-light-danger dark:text-dark-danger border border-light-border dark:border-dark-border hover:bg-light-danger-container dark:hover:bg-dark-danger-container"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddAdmin}
          className="pt-4 border-t border-light-border dark:border-dark-border grid grid-cols-1 sm:grid-cols-4 gap-2.5"
        >
          <input
            type="text"
            required
            value={uid}
            onChange={(e) => setUid(e.target.value)}
            placeholder="Firebase User UID"
            className={`${INPUT_CLS} h-9 text-[12px] font-mono`}
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Google Email"
            className={`${INPUT_CLS} h-9 text-[12px]`}
          />
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name"
            className={`${INPUT_CLS} h-9 text-[12px]`}
          />
          <button
            type="submit"
            disabled={adding}
            className="h-9 px-3 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[12px] font-semibold disabled:opacity-60"
          >
            {adding ? 'Granting...' : 'Grant Admin'}
          </button>
        </form>
      </section>

      {/* Signed-in Users Directory */}
      <section className="pems-card overflow-hidden">
        <div className="p-5 border-b border-light-border dark:border-dark-border">
          <h2 className="font-display text-[16px] font-semibold">Signed-In Accounts ({users.length})</h2>
          <p className="text-[12px] text-light-secondary-text mt-0.5">
            To grant Judge access, register the user&apos;s Google email in the Judge Directory.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-light-border dark:border-dark-border text-[11px] font-semibold uppercase text-light-secondary-text">
                <th className="py-2.5 px-4">Name</th>
                <th className="py-2.5 px-4">Email</th>
                <th className="py-2.5 px-4">UID</th>
                <th className="py-2.5 px-4">Directory Label</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-border dark:divide-dark-border">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 px-4 font-medium">{u.displayName}</td>
                  <td className="py-2.5 px-4 font-mono text-[12px]">{u.email}</td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-light-muted-text">
                    {u.uid}
                  </td>
                  <td className="py-2.5 px-4">
                    <select
                      aria-label={`Role for ${u.email}`}
                      value={u.role}
                      onChange={(e) =>
                        handleRoleChange(u.uid, e.target.value as PortalRole, u.active)
                      }
                      className="h-8 px-2 rounded-[6px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[12px]"
                    >
                      <option value="admin">admin</option>
                      <option value="judge">judge</option>
                      <option value="viewer">viewer</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ─── 4. General Settings & Immutable Audit Log ────────────────────────

export function GeneralSettingsView() {
  const { user, theme, setTheme, auditLogs, projects, eventConfig, toast } = usePems();
  const [logSearch, setLogSearch] = useState('');
  const [seeding, setSeeding] = useState(false);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.entityLabel.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q),
    );
  }, [auditLogs, logSearch]);

  const handleSeed = async () => {
    if (!user?.email) return;
    setSeeding(true);
    try {
      await seedCapstoneDataset(user.email, user.displayName || 'Administrator');
      toast('Sample Capstone 2026 dataset loaded.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load sample dataset.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Theme Picker */}
        <section className="pems-card p-6 flex flex-col gap-4">
          <div>
            <h2 className="font-display text-[17px] font-semibold">Appearance</h2>
            <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
              Choose between Obsidian Dark and Frosted Light across both portals.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`p-4 rounded-[12px] border text-left transition-colors ${
                theme === 'dark'
                  ? 'border-light-primary dark:border-dark-primary bg-light-primary-container/40 dark:bg-dark-primary-container'
                  : 'border-light-border dark:border-dark-border'
              }`}
            >
              <Moon className="w-4 h-4 mb-2" />
              <p className="font-display text-[14px] font-semibold">Obsidian Dark</p>
              <p className="text-[11px] text-light-secondary-text dark:text-dark-secondary-text">
                Default low-glare studio canvas
              </p>
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`p-4 rounded-[12px] border text-left transition-colors ${
                theme === 'light'
                  ? 'border-light-primary dark:border-dark-primary bg-light-primary-container/40 dark:bg-dark-primary-container'
                  : 'border-light-border dark:border-dark-border'
              }`}
            >
              <Sun className="w-4 h-4 mb-2" />
              <p className="font-display text-[14px] font-semibold">Frosted Light</p>
              <p className="text-[11px] text-light-secondary-text dark:text-dark-secondary-text">
                Translucent glass daylight theme
              </p>
            </button>
          </div>
        </section>

        {/* Explicit Sample Dataset Loader */}
        <section className="pems-card p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-light-primary dark:text-dark-primary" />
              <h2 className="font-display text-[17px] font-semibold">Sample Capstone Dataset</h2>
            </div>
            <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-1">
              Populate 8 realistic Data Science projects, 15 students, 5 judges, 6 rubric criteria
              (100 marks), and 18 evaluations (including submitted, draft, pending, and high-variance
              examples).
            </p>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[11px] text-light-muted-text">
              {projects.length} project(s) currently stored
              {eventConfig.seeded ? ' · Dataset seeded' : ''}
            </span>
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="h-9 px-4 rounded-[9px] border border-light-border dark:border-dark-border hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary text-[12px] font-semibold disabled:opacity-60"
            >
              {seeding ? 'Loading...' : eventConfig.seeded ? 'Restore Sample Records' : 'Load Sample Dataset'}
            </button>
          </div>
        </section>
      </div>

      {/* Immutable Audit Log Viewer */}
      <section className="pems-card overflow-hidden">
        <div className="p-5 border-b border-light-border dark:border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-semibold">Immutable Audit Log</h2>
            <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
              Append-only compliance ledger (updates and deletions are blocked in database rules).
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-light-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Search action, entity, actor..."
              className="w-full h-9 pl-9 pr-3 rounded-[8px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[12px]"
            />
          </div>
        </div>
        <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-[12px]">
            <thead className="sticky top-0 bg-light-surface dark:bg-dark-surface border-b border-light-border dark:border-dark-border text-[11px] uppercase text-light-secondary-text">
              <tr>
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Entity</th>
                <th className="py-2.5 px-4">Actor</th>
                <th className="py-2.5 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-border dark:divide-dark-border">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-light-muted-text">
                    No matching audit records.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-light-muted-text whitespace-nowrap">
                      {formatTimestamp(l.timestamp)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] font-semibold text-light-primary dark:text-dark-primary whitespace-nowrap">
                      {l.action}
                    </td>
                    <td className="py-2.5 px-4 font-medium whitespace-nowrap">{l.entityLabel}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span>{l.actorName}</span>
                      <span className="ml-1.5 text-[10px] font-mono text-light-muted-text">
                        ({l.actorRole})
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-light-secondary-text dark:text-dark-secondary-text">
                      {l.details}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
