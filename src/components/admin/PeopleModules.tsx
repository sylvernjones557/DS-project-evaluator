import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Eye,
  Gavel,
  GraduationCap,
  Plus,
  Power,
  Search,
  Trash2,
} from 'lucide-react';
import { usePems } from '../../context/PemsContext';
import {
  deleteStudent,
  saveJudge,
  saveStudent,
  toggleJudgeActive,
} from '../../lib/pemsService';
import { downloadCsv } from '../../lib/scoring';
import type { Judge, JudgeAffiliation, Student } from '../../types/pems';
import { VALIDATION_LIMITS } from '../../types/pems';
import {
  EmptyState,
  EvalStatusBadge,
  INPUT_CLS,
  Modal,
  SELECT_CLS,
} from '../ui/Primitives';

// ─── Student Directory View ───────────────────────────────────────────

export function StudentDirectoryView({
  onOpenProject,
}: {
  onOpenProject: (projectId: string) => void;
}) {
  const { user, students, projects, eventConfig, toast } = usePems();
  const [search, setSearch] = useState('');
  const [cohortFilter, setCohortFilter] = useState('all');
  const [linkFilter, setLinkFilter] = useState<'all' | 'linked' | 'unassigned'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Student | null>(null);

  const [registerNo, setRegisterNo] = useState('');
  const [name, setName] = useState('');
  const [cohort, setCohort] = useState('II M.Sc. Data Science');
  const [academicYear, setAcademicYear] = useState(eventConfig.academicYear);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const cohorts = useMemo(
    () => Array.from(new Set(students.map((s) => s.cohort).filter(Boolean))).sort(),
    [students],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (cohortFilter !== 'all' && s.cohort !== cohortFilter) return false;
      if (linkFilter === 'linked' && !s.projectId) return false;
      if (linkFilter === 'unassigned' && s.projectId) return false;
      if (!q) return true;
      return (
        s.registerNo.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.projectCode.toLowerCase().includes(q)
      );
    });
  }, [students, search, cohortFilter, linkFilter]);

  const openNew = () => {
    setEditing(null);
    setRegisterNo('');
    setName('');
    setCohort('II M.Sc. Data Science');
    setAcademicYear(eventConfig.academicYear);
    setEmail('');
    setPhone('');
    setModalOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setRegisterNo(s.registerNo);
    setName(s.name);
    setCohort(s.cohort);
    setAcademicYear(s.academicYear);
    setEmail(s.email);
    setPhone(s.phone);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !registerNo.trim() || !name.trim()) return;
    if (!VALIDATION_LIMITS.EMAIL_PATTERN.test(email.trim())) {
      toast('Please enter a valid student email address.', 'error');
      return;
    }
    const dupReg = students.some(
      (s) => s.registerNo.toLowerCase() === registerNo.trim().toLowerCase() && s.id !== editing?.id,
    );
    if (dupReg) {
      toast(`Register number ${registerNo.trim()} already exists.`, 'error');
      return;
    }
    setSaving(true);
    try {
      await saveStudent(
        {
          registerNo: registerNo.trim().toUpperCase(),
          name: name.trim(),
          department: eventConfig.department,
          cohort: cohort.trim(),
          academicYear: academicYear.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          projectId: editing?.projectId || '',
          projectCode: editing?.projectCode || '',
        },
        { email: user.email, name: user.displayName || user.email, role: 'admin', uid: user.uid },
        editing?.id,
      );
      toast(editing ? 'Student record updated.' : 'Student added to directory.', 'success');
      setModalOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save student.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete || !user?.email) return;
    try {
      await deleteStudent(confirmDelete, {
        email: user.email,
        name: user.displayName || user.email,
        role: 'admin',
        uid: user.uid,
      });
      toast(`Removed ${confirmDelete.name}.`, 'info');
      setConfirmDelete(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete student.', 'error');
    }
  };

  const exportCsv = () => {
    downloadCsv(
      'pems-student-directory.csv',
      ['Register No', 'Name', 'Department', 'Cohort', 'Academic Year', 'Email', 'Phone', 'Project'],
      filtered.map((s) => [
        s.registerNo,
        s.name,
        s.department,
        s.cohort,
        s.academicYear,
        s.email,
        s.phone,
        s.projectCode || 'Unassigned',
      ]),
    );
    toast('Exported student directory CSV.', 'success');
  };

  const linkedCount = students.filter((s) => Boolean(s.projectId)).length;
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  return (
    <div className="flex flex-col gap-5">
      {/* Summary Header */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sm:col-span-2 pems-card p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-[24px] font-bold tracking-tight">
                Student Directory
              </h1>
              <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
                Central reusable student registry. Contact details are strictly administrator-only.
              </p>
            </div>
            <span className="font-mono text-[28px] font-bold tabular-nums">{students.length}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openNew}
              className="h-9 px-3.5 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add Student
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={filtered.length === 0}
              className="h-9 px-3.5 rounded-[9px] border border-light-border dark:border-dark-border text-[13px] font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>
        <div className="pems-card p-5 flex flex-col justify-between">
          <span className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
            Linked to Projects
          </span>
          <p className="font-mono text-[30px] font-bold tabular-nums text-light-success dark:text-dark-success">
            {linkedCount}
          </p>
          <span className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
            {students.length > 0 ? Math.round((linkedCount / students.length) * 100) : 0}% allocated
          </span>
        </div>
        <div className="pems-card p-5 flex flex-col justify-between">
          <span className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
            Unassigned Students
          </span>
          <p className="font-mono text-[30px] font-bold tabular-nums">
            {students.length - linkedCount}
          </p>
          <span className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
            Available for project roster
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="pems-card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-light-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search register number, student name, email, or project code..."
            className="w-full h-10 pl-9 pr-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px] focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by cohort"
          value={cohortFilter}
          onChange={(e) => setCohortFilter(e.target.value)}
          className="h-10 px-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
        >
          <option value="all">All Cohorts</option>
          {cohorts.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by assignment"
          value={linkFilter}
          onChange={(e) => setLinkFilter(e.target.value as typeof linkFilter)}
          className="h-10 px-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
        >
          <option value="all">All Students</option>
          <option value="linked">Linked to Project</option>
          <option value="unassigned">Unassigned Only</option>
        </select>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="w-5 h-5" />}
          title="No students found"
          description="Add students to reuse them across individual and team projects."
          action={
            <button
              type="button"
              onClick={openNew}
              className="h-9 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold"
            >
              Add Student
            </button>
          }
        />
      ) : (
        <section className="pems-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-border dark:border-dark-border text-[11px] font-semibold uppercase tracking-wide text-light-secondary-text dark:text-dark-secondary-text">
                  <th className="py-3 px-4">Register No</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Cohort</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Associated Project</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border dark:divide-dark-border text-[13px]">
                {filtered.map((s) => {
                  const linkedProj = s.projectId ? projectMap.get(s.projectId) : null;
                  return (
                    <tr
                      key={s.id}
                      className="hover:bg-light-surface-secondary/60 dark:hover:bg-dark-surface-secondary/60"
                    >
                      <td className="py-3 px-4 font-mono text-[12px] font-semibold whitespace-nowrap">
                        {s.registerNo}
                      </td>
                      <td className="py-3 px-4 font-medium whitespace-nowrap">{s.name}</td>
                      <td className="py-3 px-4 text-[12px] text-light-secondary-text dark:text-dark-secondary-text whitespace-nowrap">
                        {s.cohort}
                      </td>
                      <td className="py-3 px-4 text-[12px]">
                        <p className="font-mono text-[11px]">{s.email}</p>
                        {s.phone && (
                          <p className="font-mono text-[11px] text-light-muted-text">{s.phone}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {linkedProj ? (
                          <button
                            type="button"
                            onClick={() => onOpenProject(linkedProj.id)}
                            className="font-mono text-[12px] font-semibold text-light-primary dark:text-dark-primary hover:underline"
                          >
                            {linkedProj.code}
                          </button>
                        ) : s.projectCode ? (
                          <span className="font-mono text-[12px]">{s.projectCode}</span>
                        ) : (
                          <span className="text-[12px] text-light-muted-text">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            aria-label={`Edit ${s.name}`}
                            className="w-8 h-8 rounded-[7px] inline-flex items-center justify-center text-light-secondary-text hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(s)}
                            aria-label={`Delete ${s.name}`}
                            className="w-8 h-8 rounded-[7px] inline-flex items-center justify-center text-light-danger dark:text-dark-danger hover:bg-light-danger-container dark:hover:bg-dark-danger-container"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* Add/Edit Student Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.registerNo}` : 'Register New Student'}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium">Register Number *</span>
              <input
                type="text"
                required
                value={registerNo}
                onChange={(e) => setRegisterNo(e.target.value.toUpperCase())}
                placeholder="24PDS031"
                className={`${INPUT_CLS} font-mono`}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium">Academic Year</span>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className={INPUT_CLS}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Full Name *</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ananya Krishnan"
              className={INPUT_CLS}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Class / Cohort *</span>
            <select
              value={cohort}
              onChange={(e) => setCohort(e.target.value)}
              className={SELECT_CLS}
            >
              <option value="II M.Sc. Data Science">II M.Sc. Data Science</option>
              <option value="I M.Sc. Data Science">I M.Sc. Data Science</option>
              <option value="III B.Sc. Data Science">III B.Sc. Data Science</option>
              <option value="II B.Sc. Data Science">II B.Sc. Data Science</option>
            </select>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium">Email Address *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@loyolacollege.edu"
                className={INPUT_CLS}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium">Contact Number</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98400 00000"
                className={INPUT_CLS}
              />
            </label>
          </div>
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Student'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Remove Student?"
        description="This removes the student from the central directory."
        maxWidth="max-w-sm"
      >
        <p className="text-[13px] font-medium mb-4">
          {confirmDelete?.registerNo} · {confirmDelete?.name}
        </p>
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

// ─── Judge Directory View (Scalable — Unlimited Judges) ───────────────

export function JudgeDirectoryView({
  onPreviewJudge,
  onOpenProject,
}: {
  onPreviewJudge: (judgeId: string) => void;
  onOpenProject: (projectId: string) => void;
}) {
  const { user, judges, assignments, evaluations, eventConfig, toast } = usePems();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Judge | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [affiliation, setAffiliation] = useState<JudgeAffiliation>('Faculty');
  const [department, setDepartment] = useState(eventConfig.department);
  const [designation, setDesignation] = useState('Assistant Professor');
  const [specialization, setSpecialization] = useState('');
  const [panel, setPanel] = useState('Panel A');
  const [phone, setPhone] = useState('');
  const [targetLoad, setTargetLoad] = useState(6);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return judges.filter((j) => {
      if (statusFilter === 'active' && !j.active) return false;
      if (statusFilter === 'inactive' && j.active) return false;
      if (!q) return true;
      return (
        j.name.toLowerCase().includes(q) ||
        j.email.toLowerCase().includes(q) ||
        j.panel.toLowerCase().includes(q) ||
        j.specialization.toLowerCase().includes(q)
      );
    });
  }, [judges, search, statusFilter]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setEmail('');
    setAffiliation('Faculty');
    setDepartment(eventConfig.department);
    setDesignation('Assistant Professor');
    setSpecialization('');
    setPanel('Panel A');
    setPhone('');
    setTargetLoad(6);
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (j: Judge) => {
    setEditing(j);
    setName(j.name);
    setEmail(j.email);
    setAffiliation(j.affiliation);
    setDepartment(j.department);
    setDesignation(j.designation);
    setSpecialization(j.specialization);
    setPanel(j.panel);
    setPhone(j.phone);
    setTargetLoad(j.targetLoad);
    setActive(j.active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !name.trim()) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!VALIDATION_LIMITS.EMAIL_PATTERN.test(cleanEmail)) {
      toast('Enter a valid Google email address for examiner sign-in.', 'error');
      return;
    }
    const dupEmail = judges.some(
      (j) => j.email.toLowerCase() === cleanEmail && j.id !== editing?.id,
    );
    if (dupEmail) {
      toast(`A judge with email ${cleanEmail} already exists.`, 'error');
      return;
    }
    setSaving(true);
    try {
      await saveJudge(
        {
          name: name.trim(),
          email: cleanEmail,
          affiliation,
          department: department.trim(),
          designation: designation.trim(),
          specialization: specialization.trim(),
          panel: panel.trim(),
          phone: phone.trim(),
          targetLoad: Number(targetLoad) || 6,
          active,
          linkedUid: editing?.linkedUid || '',
        },
        { email: user.email, name: user.displayName || user.email, role: 'admin', uid: user.uid },
        editing?.id,
      );
      toast(
        editing
          ? `Updated judge ${name.trim()}.`
          : `Added judge ${name.trim()}. They can sign in with Google using ${cleanEmail}.`,
        'success',
      );
      setModalOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save judge.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (j: Judge) => {
    if (!user?.email) return;
    try {
      await toggleJudgeActive(j, {
        email: user.email,
        name: user.displayName || user.email,
        role: 'admin',
        uid: user.uid,
      });
      toast(`${j.name} is now ${j.active ? 'deactivated' : 'active'}.`, 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  const activeCount = judges.filter((j) => j.active).length;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="pems-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-bold tracking-tight">Judge Directory</h1>
          <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text mt-0.5">
            {activeCount} active of {judges.length} registered examiner(s). Add unlimited internal,
            external, or industry judges — each authenticates via their registered Google email.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="h-10 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 self-start"
        >
          <Plus className="w-4 h-4" />
          Add Judge Account
        </button>
      </div>

      {/* Filters */}
      <div className="pems-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-light-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search judge name, email, panel, or specialization..."
            className="w-full h-10 pl-9 pr-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
          />
        </div>
        <select
          aria-label="Filter judge status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="h-10 px-3 rounded-[9px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
        >
          <option value="all">All Accounts</option>
          <option value="active">Active Only</option>
          <option value="inactive">Deactivated</option>
        </select>
      </div>

      {/* Judge Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Gavel className="w-5 h-5" />}
          title="No judges found"
          description="Register an examiner account with their verified Google email to begin allocating projects."
          action={
            <button
              type="button"
              onClick={openNew}
              className="h-9 px-4 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[13px] font-semibold"
            >
              Add Judge Account
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((j) => {
            const jAssigns = assignments.filter((a) => a.judgeId === j.id);
            const jSub = jAssigns.filter((a) => a.status === 'submitted').length;
            const jDraft = jAssigns.filter(
              (a) => a.status === 'draft' || a.status === 'reopened',
            ).length;
            const pct = jAssigns.length > 0 ? Math.round((jSub / jAssigns.length) * 100) : 0;
            const expanded = expandedId === j.id;

            return (
              <article
                key={j.id}
                className={`pems-card p-5 flex flex-col gap-4 ${!j.active ? 'opacity-65' : ''}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-[10px] bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-mono text-[13px] font-bold flex items-center justify-center shrink-0">
                      {j.initials}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-display text-[15px] font-semibold truncate">
                          {j.name}
                        </h2>
                        <span
                          className={`px-2 py-0.5 rounded-[5px] text-[10px] font-semibold ${
                            j.active
                              ? 'bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container'
                              : 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-muted-text'
                          }`}
                        >
                          {j.active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text truncate">
                        {j.designation} · {j.affiliation} · {j.panel}
                      </p>
                      <p className="font-mono text-[11px] text-light-muted-text truncate mt-0.5">
                        {j.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(j)}
                      title="Edit judge"
                      className="w-8 h-8 rounded-[7px] inline-flex items-center justify-center text-light-secondary-text hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggle(j)}
                      title={j.active ? 'Deactivate account' : 'Activate account'}
                      className={`w-8 h-8 rounded-[7px] inline-flex items-center justify-center ${
                        j.active
                          ? 'text-light-warning dark:text-dark-warning hover:bg-light-warning-container dark:hover:bg-dark-warning-container'
                          : 'text-light-success dark:text-dark-success hover:bg-light-success-container dark:hover:bg-dark-success-container'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {j.specialization && (
                  <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
                    Specialization: {j.specialization}
                  </p>
                )}

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-light-secondary-text dark:text-dark-secondary-text">
                      Evaluation Progress
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {jSub}/{jAssigns.length} submitted (target {j.targetLoad})
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-light-surface-secondary dark:bg-dark-surface-secondary overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct === 100 && jAssigns.length > 0
                          ? 'bg-light-success dark:bg-dark-success'
                          : 'bg-light-primary dark:bg-dark-primary'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-light-muted-text tabular-nums">
                    <span>{jDraft} draft/reopened</span>
                    <span>{j.linkedUid ? 'UID Linked' : 'Awaiting 1st sign-in'}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-light-border dark:border-dark-border">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : j.id)}
                    className="text-[12px] font-medium text-light-secondary-text dark:text-dark-secondary-text hover:text-light-main-text dark:hover:text-dark-main-text inline-flex items-center gap-1"
                  >
                    {expanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    Assigned Projects ({jAssigns.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => onPreviewJudge(j.id)}
                    className="h-8 px-3 rounded-[7px] border border-light-border dark:border-dark-border hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary text-[12px] font-medium inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Preview Portal
                  </button>
                </div>

                {expanded && (
                  <div className="pt-2 border-t border-light-border dark:border-dark-border flex flex-col gap-1.5">
                    {jAssigns.length === 0 ? (
                      <p className="text-[12px] text-light-muted-text py-2">
                        No projects assigned yet.
                      </p>
                    ) : (
                      jAssigns.map((a) => {
                        const ev = evaluations.find((e) => e.id === a.id);
                        return (
                          <div
                            key={a.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary text-[12px]"
                          >
                            <button
                              type="button"
                              onClick={() => onOpenProject(a.projectId)}
                              className="min-w-0 text-left hover:text-light-primary dark:hover:text-dark-primary truncate"
                            >
                              <span className="font-mono font-semibold mr-1.5">
                                {a.projectCode}
                              </span>
                              {a.projectTitle}
                            </button>
                            <div className="flex items-center gap-2 shrink-0">
                              {ev && ev.status !== 'pending' && (
                                <span className="font-mono text-[11px] font-semibold tabular-nums">
                                  {ev.totalScore}/{ev.maxScore}
                                </span>
                              )}
                              <EvalStatusBadge status={a.status} />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Add/Edit Judge Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Create Judge Account'}
        description="Judges authenticate via Google Sign-In using the exact email address below."
      >
        <form onSubmit={handleSave} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Full Name *</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Dr. Priya Sundaram"
              className={INPUT_CLS}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Google Login Email *</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="examiner@gmail.com"
              className={`${INPUT_CLS} font-mono`}
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium">Affiliation</span>
              <select
                value={affiliation}
                onChange={(e) => setAffiliation(e.target.value as JudgeAffiliation)}
                className={SELECT_CLS}
              >
                <option value="Faculty">Internal Faculty</option>
                <option value="External">External Academic</option>
                <option value="Industry">Industry Expert</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium">Designation</span>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="Associate Professor / Principal DS"
                className={INPUT_CLS}
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium">Panel</span>
              <input
                type="text"
                value={panel}
                onChange={(e) => setPanel(e.target.value)}
                placeholder="Panel A"
                className={INPUT_CLS}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium">Target Load</span>
              <input
                type="number"
                min={1}
                max={100}
                value={targetLoad}
                onChange={(e) => setTargetLoad(Number(e.target.value))}
                className={`${INPUT_CLS} font-mono`}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium">Phone</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 ..."
                className={INPUT_CLS}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Department / Organization</span>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className={INPUT_CLS}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium">Domain Specialization</span>
            <input
              type="text"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              placeholder="NLP, Graph Neural Networks, MLOps..."
              className={INPUT_CLS}
            />
          </label>
          <label className="inline-flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            <span>Active judge account (can sign in and submit evaluations)</span>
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
              {saving ? 'Saving...' : editing ? 'Save Judge' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
