import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Edit3,
  Info,
  MapPin,
  Megaphone,
  Plus,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { usePems } from '../../context/PemsContext';
import { deleteAnnouncement, saveAnnouncement } from '../../lib/pemsService';
import { formatTimestamp, getAggregationLabel } from '../../lib/scoring';
import type {
  AdminRoute,
  Announcement,
  AnnouncementAudience,
  AnnouncementSeverity,
} from '../../types/pems';
import {
  INPUT_CLS,
  Modal,
  SELECT_CLS,
  TEXTAREA_CLS,
} from '../ui/Primitives';

export function EventOverviewView({
  onNavigate,
}: {
  onNavigate: (r: AdminRoute) => void;
}) {
  const {
    user,
    eventConfig,
    announcements,
    projects,
    students,
    judges,
    assignments,
    activeCriteria,
    activeMaxMarks,
    toast,
  } = usePems();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Announcement | null>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [severity, setSeverity] = useState<AnnouncementSeverity>('info');
  const [audience, setAudience] = useState<AnnouncementAudience>('all');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const stats = useMemo(() => {
    const total = assignments.length;
    const submitted = assignments.filter((a) => a.status === 'submitted').length;
    const pct = total > 0 ? Math.round((submitted / total) * 100) : 0;
    return { total, submitted, pct };
  }, [assignments]);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setBody('');
    setSeverity('info');
    setAudience('all');
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (a: Announcement) => {
    setEditing(a);
    setTitle(a.title);
    setBody(a.body);
    setSeverity(a.severity);
    setAudience(a.audience);
    setActive(a.active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim() || !user?.email) return;
    setSaving(true);
    try {
      await saveAnnouncement(
        {
          title,
          body,
          severity,
          audience,
          active,
          postedBy: user.displayName || user.email,
        },
        { email: user.email, name: user.displayName || user.email, role: 'admin', uid: user.uid },
        editing?.id,
      );
      toast(editing ? 'Announcement updated.' : 'Announcement posted.', 'success');
      setModalOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save announcement.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete || !user?.email) return;
    try {
      await deleteAnnouncement(confirmDelete.id, confirmDelete.title, {
        email: user.email,
        name: user.displayName || user.email,
        role: 'admin',
        uid: user.uid,
      });
      toast('Announcement removed.', 'info');
      setConfirmDelete(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete announcement.', 'error');
    }
  };

  const severityStyles: Record<AnnouncementSeverity, { icon: React.ReactNode; badge: string }> = {
    info: {
      icon: <Info className="w-4 h-4 text-light-primary dark:text-dark-primary" />,
      badge: 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container',
    },
    warning: {
      icon: <AlertTriangle className="w-4 h-4 text-light-warning dark:text-dark-warning" />,
      badge: 'bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container',
    },
    urgent: {
      icon: <AlertTriangle className="w-4 h-4 text-light-danger dark:text-dark-danger" />,
      badge: 'bg-light-danger-container dark:bg-dark-danger-container text-light-on-danger-container dark:text-dark-on-danger-container',
    },
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Main Event Brief Card */}
      <section className="pems-card p-6 lg:p-7 flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-[12px] font-medium text-light-secondary-text dark:text-dark-secondary-text">
              {eventConfig.collegeName} · {eventConfig.department}
            </p>
            <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight mt-1">
              {eventConfig.title}
            </h1>
            <p className="text-[14px] text-light-secondary-text dark:text-dark-secondary-text leading-relaxed mt-2">
              {eventConfig.description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('event-config')}
            className="h-10 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-hover dark:hover:bg-dark-primary-hover text-[13px] font-semibold inline-flex items-center gap-2 shrink-0 self-start"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Edit Configuration
          </button>
        </div>

        {/* Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-[12px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border">
            <div className="flex items-center gap-2 text-light-secondary-text dark:text-dark-secondary-text text-[12px]">
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Presentation Date</span>
            </div>
            <p className="font-mono text-[13px] font-semibold mt-1.5">
              {eventConfig.presentationDate || 'TBD'}
            </p>
          </div>
          <div className="p-4 rounded-[12px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border">
            <div className="flex items-center gap-2 text-light-secondary-text dark:text-dark-secondary-text text-[12px]">
              <MapPin className="w-3.5 h-3.5" />
              <span>Venue</span>
            </div>
            <p className="text-[13px] font-semibold mt-1.5 truncate" title={eventConfig.venue}>
              {eventConfig.venue || 'TBD'}
            </p>
          </div>
          <div className="p-4 rounded-[12px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border">
            <div className="flex items-center gap-2 text-light-secondary-text dark:text-dark-secondary-text text-[12px]">
              <Users className="w-3.5 h-3.5" />
              <span>Participating Cohorts</span>
            </div>
            <p className="text-[13px] font-semibold mt-1.5">
              {eventConfig.batchesSummary || 'II M.Sc. DS · III B.Sc. DS'}
            </p>
          </div>
          <div className="p-4 rounded-[12px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border">
            <div className="flex items-center gap-2 text-light-secondary-text dark:text-dark-secondary-text text-[12px]">
              <UserCheck className="w-3.5 h-3.5" />
              <span>Event Coordinator</span>
            </div>
            <p className="text-[13px] font-semibold mt-1.5">
              {eventConfig.coordinatorName || 'Department Coordinator'}
            </p>
          </div>
        </div>

        {/* Live Evaluation Progress Bar */}
        <div className="pt-4 border-t border-light-border dark:border-dark-border flex flex-col gap-2">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-medium">Overall Evaluation Completion</span>
            <span className="font-mono font-semibold tabular-nums">
              {stats.submitted} / {stats.total} submitted ({stats.pct}%)
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-light-surface-secondary dark:bg-dark-surface-secondary overflow-hidden">
            <div
              className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-300"
              style={{ width: `${stats.pct}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-light-secondary-text dark:text-dark-secondary-text font-mono tabular-nums mt-1">
            <span>{projects.length} projects</span>
            <span>{students.length} students</span>
            <span>{judges.filter((j) => j.active).length} active judges</span>
            <span>{activeCriteria.length} criteria ({activeMaxMarks} max marks)</span>
          </div>
        </div>
      </section>

      {/* Bottom 12-Col Grid: Announcements + Administrative Information */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Important Announcements (8 cols) */}
        <section className="lg:col-span-8 pems-card p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Megaphone className="w-4 h-4 text-light-primary dark:text-dark-primary" />
              <h2 className="font-display text-[17px] font-semibold">Important Announcements</h2>
            </div>
            <button
              type="button"
              onClick={openNew}
              className="h-9 px-3 rounded-[9px] border border-light-border dark:border-dark-border bg-light-surface-secondary/70 dark:bg-dark-surface-secondary hover:bg-light-surface-hover dark:hover:bg-dark-surface-hover text-[12px] font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              New Notice
            </button>
          </div>

          {announcements.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-light-secondary-text dark:text-dark-secondary-text">
              No announcements posted yet. Notices posted for judges appear live on their portal dashboard.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {announcements.map((a) => {
                const st = severityStyles[a.severity] || severityStyles.info;
                return (
                  <article
                    key={a.id}
                    className={`p-4 rounded-[12px] border border-light-border dark:border-dark-border bg-light-surface-secondary/50 dark:bg-dark-surface-secondary/70 flex flex-col gap-2 ${
                      !a.active ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        {st.icon}
                        <h3 className="font-display text-[14px] font-semibold">{a.title}</h3>
                        <span className={`px-2 py-0.5 rounded-[5px] text-[10px] font-semibold uppercase ${st.badge}`}>
                          {a.severity}
                        </span>
                        <span className="px-2 py-0.5 rounded-[5px] text-[10px] font-mono bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-light-secondary-text dark:text-dark-secondary-text">
                          {a.audience}
                        </span>
                        {!a.active && (
                          <span className="text-[10px] font-mono text-light-muted-text">Archived</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(a)}
                          aria-label={`Edit ${a.title}`}
                          className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-light-secondary-text dark:text-dark-secondary-text hover:bg-light-surface dark:hover:bg-dark-surface"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(a)}
                          aria-label={`Delete ${a.title}`}
                          className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-light-danger dark:text-dark-danger hover:bg-light-danger-container dark:hover:bg-dark-danger-container"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text leading-relaxed">
                      {a.body}
                    </p>
                    <p className="text-[11px] font-mono text-light-muted-text dark:text-dark-muted-text">
                      Posted by {a.postedBy || 'Administrator'} · {formatTimestamp(a.createdAt)}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Administrative Policies Summary (4 cols) */}
        <section className="lg:col-span-4 pems-card p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-[17px] font-semibold">Administrative Rules</h2>
            <dl className="flex flex-col divide-y divide-light-border dark:divide-dark-border text-[13px]">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-light-secondary-text dark:text-dark-secondary-text">Academic Year</dt>
                <dd className="font-mono font-medium">{eventConfig.academicYear}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-light-secondary-text dark:text-dark-secondary-text">Submission Cutoff</dt>
                <dd className="font-mono font-medium">{eventConfig.lockDeadline}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-light-secondary-text dark:text-dark-secondary-text">Aggregation Rule</dt>
                <dd className="font-medium">{getAggregationLabel(eventConfig.aggregationRule)}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-light-secondary-text dark:text-dark-secondary-text">Judges / Project</dt>
                <dd className="font-mono font-medium">
                  {eventConfig.minJudgesPerProject} – {eventConfig.maxJudgesPerProject}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-light-secondary-text dark:text-dark-secondary-text">Variance Alert</dt>
                <dd className="font-mono font-medium">&ge; {eventConfig.varianceThreshold} marks</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-light-secondary-text dark:text-dark-secondary-text">Blind Scoring</dt>
                <dd className="inline-flex items-center gap-1 font-medium text-light-success dark:text-dark-success">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {eventConfig.blindScoring ? 'Enabled' : 'Disabled'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-light-secondary-text dark:text-dark-secondary-text">Mask Student Names</dt>
                <dd className="font-medium">{eventConfig.hideStudentIdentity ? 'Yes' : 'No'}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-light-secondary-text dark:text-dark-secondary-text">Feedback Required</dt>
                <dd className="font-medium">
                  {eventConfig.requireFeedbackOnSubmit ? 'Mandatory' : 'Optional'}
                </dd>
              </div>
            </dl>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('criteria')}
            className="w-full h-10 rounded-[9px] border border-light-border dark:border-dark-border hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary text-[13px] font-medium transition-colors"
          >
            Inspect Rubric Criteria ({activeMaxMarks} marks)
          </button>
        </section>
      </div>

      {/* Add/Edit Announcement Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Announcement' : 'Post New Announcement'}
        description="Published notices sync in real time with the selected portal audience."
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium">Title</span>
            <input
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Submission Deadline for Panel B"
              className={INPUT_CLS}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium">Message</span>
            <textarea
              required
              rows={4}
              maxLength={1200}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share clear scheduling, rubric, or moderation guidance..."
              className={TEXTAREA_CLS}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium">Severity</span>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as AnnouncementSeverity)}
                className={SELECT_CLS}
              >
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium">Audience</span>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as AnnouncementAudience)}
                className={SELECT_CLS}
              >
                <option value="all">All Users</option>
                <option value="judges">Judges Only</option>
                <option value="admins">Admins Only</option>
              </select>
            </label>
          </div>
          <label className="inline-flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="rounded border-light-border dark:border-dark-border"
            />
            <span>Active (visible on portal dashboards)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-10 px-4 rounded-[9px] border border-light-border dark:border-dark-border text-[13px] font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Post Announcement'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete Announcement"
        description="This notice will be permanently removed from all dashboards."
        maxWidth="max-w-sm"
      >
        <p className="text-[13px] font-medium mb-4">{confirmDelete?.title}</p>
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
