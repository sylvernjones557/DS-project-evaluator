import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  LayoutGrid,
  Lock,
  Search,
  Sparkles,
  Table2,
  UserCheck,
} from 'lucide-react';
import { usePems } from '../../context/PemsContext';
import {
  assignJudgeToProject,
  unassignJudgeFromProject,
} from '../../lib/pemsService';
import { assignmentDocId } from '../../lib/firebase';
import { round1 } from '../../lib/scoring';
import type { Judge, Project } from '../../types/pems';
import { EmptyState, Modal } from '../ui/Primitives';

export function AllocationWorkspace({
  onOpenProject,
}: {
  onOpenProject: (id: string) => void;
}) {
  const {
    user,
    projects,
    judges,
    assignments,
    evaluations,
    eventConfig,
    activeMaxMarks,
    toast,
  } = usePems();

  const [viewMode, setViewMode] = useState<'matrix' | 'cards'>('matrix');
  const [filter, setFilter] = useState<'all' | 'unassigned' | 'under' | 'Panel A' | 'Panel B'>('all');
  const [search, setSearch] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [autoBalancing, setAutoBalancing] = useState(false);
  const [confirmUnassign, setConfirmUnassign] = useState<{
    project: Project;
    judge: Judge;
    hasSubmitted: boolean;
  } | null>(null);

  const activeJudges = useMemo(() => judges.filter((j) => j.active), [judges]);

  const assignmentMap = useMemo(
    () => new Map(assignments.map((a) => [a.id, a])),
    [assignments],
  );
  const evalMap = useMemo(
    () => new Map(evaluations.map((e) => [e.id, e])),
    [evaluations],
  );

  const judgeLoadMap = useMemo(() => {
    const map = new Map<string, { assigned: number; submitted: number }>();
    for (const j of activeJudges) map.set(j.id, { assigned: 0, submitted: 0 });
    for (const a of assignments) {
      const curr = map.get(a.judgeId) || { assigned: 0, submitted: 0 };
      curr.assigned += 1;
      if (a.status === 'submitted') curr.submitted += 1;
      map.set(a.judgeId, curr);
    }
    return map;
  }, [activeJudges, assignments]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (filter === 'unassigned' && p.assignedJudgeIds.length > 0) return false;
      if (filter === 'under' && p.assignedJudgeIds.length >= eventConfig.minJudgesPerProject)
        return false;
      if ((filter === 'Panel A' || filter === 'Panel B') && p.panel !== filter) return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [projects, filter, search, eventConfig.minJudgesPerProject]);

  const stats = useMemo(() => {
    const unassigned = projects.filter((p) => p.assignedJudgeIds.length === 0).length;
    const meetingMin = projects.filter(
      (p) => p.assignedJudgeIds.length >= eventConfig.minJudgesPerProject,
    ).length;
    const avgLoad =
      activeJudges.length > 0 ? round1(assignments.length / activeJudges.length) : 0;
    const completionPct =
      projects.length > 0 ? Math.round((meetingMin / projects.length) * 100) : 0;
    return {
      totalAllocations: assignments.length,
      unassigned,
      meetingMin,
      avgLoad,
      completionPct,
    };
  }, [projects, assignments, activeJudges.length, eventConfig.minJudgesPerProject]);

  const isGuideConflict = (p: Project, j: Judge) =>
    p.facultyGuide.trim().length > 2 &&
    j.name.toLowerCase().includes(p.facultyGuide.trim().toLowerCase());

  const handleToggle = async (project: Project, judge: Judge) => {
    if (!user?.email) return;
    const key = assignmentDocId(project.id, judge.id);
    const assigned = project.assignedJudgeIds.includes(judge.id);

    if (assigned) {
      const ev = evalMap.get(key);
      if (ev && (ev.status === 'submitted' || ev.status === 'draft')) {
        setConfirmUnassign({
          project,
          judge,
          hasSubmitted: ev.status === 'submitted',
        });
        return;
      }
      await performUnassign(project, judge);
      return;
    }

    setBusyKey(key);
    try {
      await assignJudgeToProject(project, judge, activeMaxMarks, {
        email: user.email,
        name: user.displayName || user.email,
        role: 'admin',
        uid: user.uid,
      });
      toast(`Assigned ${judge.name} to ${project.code}.`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Allocation failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const performUnassign = async (project: Project, judge: Judge) => {
    if (!user?.email) return;
    const key = assignmentDocId(project.id, judge.id);
    setBusyKey(key);
    try {
      await unassignJudgeFromProject(project, judge.id, judge.name, judge.email, {
        email: user.email,
        name: user.displayName || user.email,
        role: 'admin',
        uid: user.uid,
      });
      toast(`Removed ${judge.name} from ${project.code} (history preserved).`, 'info');
      setConfirmUnassign(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to unassign judge.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleAutoBalance = async () => {
    if (!user?.email || activeJudges.length === 0) return;
    const minReq = Math.min(eventConfig.minJudgesPerProject, activeJudges.length);
    const needProjects = projects.filter((p) => p.assignedJudgeIds.length < minReq);
    if (needProjects.length === 0) {
      toast(`All projects already have at least ${minReq} judge(s) assigned.`, 'info');
      return;
    }
    setAutoBalancing(true);
    let added = 0;
    const localLoad = new Map<string, number>();
    activeJudges.forEach((j) => localLoad.set(j.id, judgeLoadMap.get(j.id)?.assigned || 0));

    try {
      for (const p of needProjects) {
        const currentIds = new Set(p.assignedJudgeIds);
        let workingProject = p;
        while (currentIds.size < minReq) {
          const candidates = activeJudges
            .filter((j) => !currentIds.has(j.id) && !isGuideConflict(p, j))
            .sort((a, b) => {
              const panelBonusA = a.panel === p.panel ? -0.5 : 0;
              const panelBonusB = b.panel === p.panel ? -0.5 : 0;
              return (
                (localLoad.get(a.id) || 0) +
                panelBonusA -
                ((localLoad.get(b.id) || 0) + panelBonusB)
              );
            });
          const pick =
            candidates[0] ||
            activeJudges
              .filter((j) => !currentIds.has(j.id))
              .sort((a, b) => (localLoad.get(a.id) || 0) - (localLoad.get(b.id) || 0))[0];
          if (!pick) break;

          await assignJudgeToProject(workingProject, pick, activeMaxMarks, {
            email: user.email,
            name: user.displayName || user.email,
            role: 'admin',
            uid: user.uid,
          });
          currentIds.add(pick.id);
          workingProject = {
            ...workingProject,
            assignedJudgeIds: [...workingProject.assignedJudgeIds, pick.id],
            assignedJudgeEmails: [
              ...workingProject.assignedJudgeEmails,
              pick.email.toLowerCase(),
            ],
          };
          localLoad.set(pick.id, (localLoad.get(pick.id) || 0) + 1);
          added += 1;
        }
      }
      toast(`Auto-balanced ${added} new judge allocation(s) respecting guide conflicts.`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Auto-balance encountered an error.', 'error');
    } finally {
      setAutoBalancing(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="pems-card p-5">
          <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
            Total Allocations
          </p>
          <p className="font-mono text-[28px] font-bold tabular-nums mt-1">
            {stats.totalAllocations}
          </p>
          <p className="text-[11px] text-light-muted-text mt-0.5">
            Unique project × judge links
          </p>
        </div>
        <div className="pems-card p-5">
          <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
            Unassigned Projects
          </p>
          <p
            className={`font-mono text-[28px] font-bold tabular-nums mt-1 ${
              stats.unassigned > 0
                ? 'text-light-danger dark:text-dark-danger'
                : 'text-light-success dark:text-dark-success'
            }`}
          >
            {stats.unassigned}
          </p>
          <p className="text-[11px] text-light-muted-text mt-0.5">Require at least 1 examiner</p>
        </div>
        <div className="pems-card p-5">
          <p className="text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
            Avg Load / Judge
          </p>
          <p className="font-mono text-[28px] font-bold tabular-nums mt-1">{stats.avgLoad}</p>
          <p className="text-[11px] text-light-muted-text mt-0.5">
            Across {activeJudges.length} active judges
          </p>
        </div>
        <div className="rounded-[18px] p-5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex flex-col justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
            Allocation Complete
          </p>
          <p className="font-mono text-[28px] font-bold tabular-nums mt-1">
            {stats.completionPct}%
          </p>
          <p className="text-[11px] opacity-85">
            {stats.meetingMin}/{projects.length} have &ge; {eventConfig.minJudgesPerProject} judges
          </p>
        </div>
      </div>

      {/* Judge Workload Strip */}
      {activeJudges.length > 0 && (
        <section className="pems-card p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[15px] font-semibold">Live Judge Workload</h2>
            <button
              type="button"
              onClick={handleAutoBalance}
              disabled={autoBalancing || projects.length === 0}
              className="h-9 px-3.5 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {autoBalancing ? 'Balancing...' : 'Auto-Balance Under-Allocated'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {activeJudges.map((j) => {
              const info = judgeLoadMap.get(j.id) || { assigned: 0, submitted: 0 };
              const loadPct = Math.min(100, Math.round((info.assigned / (j.targetLoad || 6)) * 100));
              const overloaded = info.assigned > j.targetLoad;
              return (
                <div
                  key={j.id}
                  className="p-3 rounded-[10px] bg-light-surface-secondary/70 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold truncate">{j.name}</span>
                    <span
                      className={`font-mono text-[11px] font-bold tabular-nums ${
                        overloaded ? 'text-light-warning dark:text-dark-warning' : ''
                      }`}
                    >
                      {info.assigned}/{j.targetLoad}
                    </span>
                  </div>
                  <p className="text-[10px] text-light-muted-text mt-0.5">
                    {j.panel} · {info.submitted} locked
                  </p>
                  <div className="h-1.5 rounded-full bg-light-surface dark:bg-dark-surface overflow-hidden mt-2">
                    <div
                      className={`h-full rounded-full ${
                        overloaded
                          ? 'bg-light-warning dark:bg-dark-warning'
                          : 'bg-light-primary dark:bg-dark-primary'
                      }`}
                      style={{ width: `${loadPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Toolbar */}
      <div className="pems-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col sm:flex-row gap-2.5 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-light-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter projects..."
              className="w-full h-9 pl-9 pr-3 rounded-[8px] bg-light-canvas dark:bg-dark-canvas border border-light-border dark:border-dark-border text-[13px]"
            />
          </div>
          <div className="inline-flex rounded-[8px] bg-light-surface-secondary dark:bg-dark-surface-secondary p-0.5 text-[12px] font-medium overflow-x-auto">
            {(
              [
                ['all', 'All'],
                ['unassigned', 'Unassigned'],
                ['under', `Under ${eventConfig.minJudgesPerProject}`],
                ['Panel A', 'Panel A'],
                ['Panel B', 'Panel B'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`px-2.5 py-1 rounded-[6px] whitespace-nowrap ${
                  filter === id
                    ? 'bg-light-surface dark:bg-dark-surface text-light-main-text dark:text-dark-main-text shadow-2xs'
                    : 'text-light-secondary-text dark:text-dark-secondary-text'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="inline-flex rounded-[8px] bg-light-surface-secondary dark:bg-dark-surface-secondary p-0.5 text-[12px] self-start">
          <button
            type="button"
            onClick={() => setViewMode('matrix')}
            className={`px-2.5 py-1 rounded-[6px] inline-flex items-center gap-1.5 ${
              viewMode === 'matrix'
                ? 'bg-light-surface dark:bg-dark-surface font-semibold shadow-2xs'
                : 'text-light-secondary-text dark:text-dark-secondary-text'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            Matrix
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`px-2.5 py-1 rounded-[6px] inline-flex items-center gap-1.5 ${
              viewMode === 'cards'
                ? 'bg-light-surface dark:bg-dark-surface font-semibold shadow-2xs'
                : 'text-light-secondary-text dark:text-dark-secondary-text'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Cards
          </button>
        </div>
      </div>

      {/* Allocation Matrix or Card Grid */}
      {projects.length === 0 || activeJudges.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="w-5 h-5" />}
          title="Projects and active judges required"
          description="Register at least one project and one active judge to configure allocations."
        />
      ) : viewMode === 'matrix' ? (
        <section className="pems-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-border dark:border-dark-border text-[11px] font-semibold text-light-secondary-text dark:text-dark-secondary-text">
                  <th className="py-3 px-4 min-w-[240px]">Project</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Count</th>
                  {activeJudges.map((j) => (
                    <th key={j.id} className="py-3 px-2 text-center min-w-[100px]">
                      <p className="font-mono text-[11px] font-bold text-light-main-text dark:text-dark-main-text">
                        {j.initials}
                      </p>
                      <p className="text-[10px] font-normal truncate max-w-[96px] mx-auto" title={j.name}>
                        {j.name.replace(/^(Dr\.|Prof\.|Mr\.|Ms\.)\s*/i, '')}
                      </p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border dark:divide-dark-border text-[13px]">
                {filteredProjects.map((p) => {
                  const meets = p.assignedJudgeIds.length >= eventConfig.minJudgesPerProject;
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-light-surface-secondary/40 dark:hover:bg-dark-surface-secondary/40"
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenProject(p.id)}
                          className="text-left hover:text-light-primary dark:hover:text-dark-primary"
                        >
                          <span className="font-mono text-[11px] font-semibold text-light-primary dark:text-dark-primary">
                            {p.code}
                          </span>
                          <span className="text-[11px] text-light-muted-text ml-2">{p.panel}</span>
                          <p className="text-[12px] font-medium truncate max-w-[260px]">
                            {p.title}
                          </p>
                        </button>
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-[12px] font-semibold tabular-nums">
                        <span
                          className={
                            p.assignedJudgeIds.length === 0
                              ? 'text-light-danger dark:text-dark-danger'
                              : meets
                                ? 'text-light-success dark:text-dark-success'
                                : 'text-light-warning dark:text-dark-warning'
                          }
                        >
                          {p.assignedJudgeIds.length}
                        </span>
                      </td>
                      {activeJudges.map((j) => {
                        const aid = assignmentDocId(p.id, j.id);
                        const assigned = p.assignedJudgeIds.includes(j.id);
                        const aDoc = assignmentMap.get(aid);
                        const ev = evalMap.get(aid);
                        const locked = aDoc?.status === 'submitted';
                        const conflict = isGuideConflict(p, j);
                        const busy = busyKey === aid;
                        return (
                          <td key={j.id} className="py-2.5 px-2 text-center">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggle(p, j)}
                              title={
                                conflict
                                  ? `Conflict note: ${j.name} matches faculty guide (${p.facultyGuide})`
                                  : assigned
                                    ? `${j.name}: ${aDoc?.status || 'assigned'}${ev?.totalScore ? ` (${ev.totalScore}/${ev.maxScore})` : ''}`
                                    : `Assign ${j.name} to ${p.code}`
                              }
                              className={`w-9 h-9 rounded-[8px] border inline-flex items-center justify-center transition-colors disabled:opacity-40 ${
                                assigned
                                  ? locked
                                    ? 'bg-light-success-container dark:bg-dark-success-container border-light-success dark:border-dark-success text-light-success dark:text-dark-success'
                                    : 'bg-light-primary dark:bg-dark-primary border-light-primary dark:border-dark-primary text-light-on-primary dark:text-dark-on-primary'
                                  : conflict
                                    ? 'border-dashed border-light-warning dark:border-dark-warning text-light-warning dark:text-dark-warning hover:bg-light-warning-container/40 dark:hover:bg-dark-warning-container/40'
                                    : 'border-light-border dark:border-dark-border hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary text-light-muted-text'
                              }`}
                            >
                              {locked ? (
                                <Lock className="w-3.5 h-3.5" />
                              ) : assigned ? (
                                <Check className="w-4 h-4" />
                              ) : conflict ? (
                                <AlertTriangle className="w-3.5 h-3.5" />
                              ) : null}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 border-t border-light-border dark:border-dark-border flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-light-secondary-text dark:text-dark-secondary-text">
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary" /> Assigned
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-light-success dark:text-dark-success" /> Submitted
              &amp; Locked
            </span>
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-light-warning dark:text-dark-warning" />{' '}
              Matches Faculty Guide
            </span>
            <span className="ml-auto">
              Duplicate assignments blocked automatically · Reassignments preserve evaluation history
            </span>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProjects.map((p) => (
            <article key={p.id} className="pems-card p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-mono text-[11px] font-semibold text-light-primary dark:text-dark-primary">
                    {p.code} · {p.panel}
                  </span>
                  <h3 className="font-display text-[15px] font-semibold truncate">{p.title}</h3>
                  {p.facultyGuide && (
                    <p className="text-[11px] text-light-muted-text">Guide: {p.facultyGuide}</p>
                  )}
                </div>
                <span className="font-mono text-[12px] font-semibold shrink-0">
                  {p.assignedJudgeIds.length} assigned
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeJudges.map((j) => {
                  const aid = assignmentDocId(p.id, j.id);
                  const assigned = p.assignedJudgeIds.includes(j.id);
                  const locked = assignmentMap.get(aid)?.status === 'submitted';
                  const conflict = isGuideConflict(p, j);
                  return (
                    <button
                      key={j.id}
                      type="button"
                      disabled={busyKey === aid}
                      onClick={() => handleToggle(p, j)}
                      className={`h-8 px-2.5 rounded-[7px] border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                        assigned
                          ? locked
                            ? 'bg-light-success-container dark:bg-dark-success-container border-light-success dark:border-dark-success text-light-on-success-container dark:text-dark-on-success-container'
                            : 'bg-light-primary dark:bg-dark-primary border-light-primary dark:border-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'border-light-border dark:border-dark-border hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary'
                      }`}
                    >
                      {locked ? (
                        <Lock className="w-3 h-3" />
                      ) : assigned ? (
                        <Check className="w-3 h-3" />
                      ) : conflict ? (
                        <AlertTriangle className="w-3 h-3 text-light-warning dark:text-dark-warning" />
                      ) : null}
                      <span>{j.initials} · {j.name.split(' ').slice(-1)[0]}</span>
                    </button>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Reassignment History Preservation Confirmation Modal */}
      <Modal
        open={Boolean(confirmUnassign)}
        onClose={() => setConfirmUnassign(null)}
        title="Unassign Judge with Existing Evaluation?"
        description="Removing this allocation revokes the judge's active access to the project, while strictly preserving their submitted or draft evaluation document in Firestore for audit compliance. If re-assigned later, their record is restored."
        maxWidth="max-w-md"
      >
        {confirmUnassign && (
          <div className="flex flex-col gap-4">
            <div className="p-3 rounded-[9px] bg-light-warning-container/60 dark:bg-dark-warning-container/60 text-light-on-warning-container dark:text-dark-on-warning-container text-[13px]">
              <strong>{confirmUnassign.judge.name}</strong> has a{' '}
              <strong>{confirmUnassign.hasSubmitted ? 'submitted & locked' : 'saved draft'}</strong>{' '}
              evaluation for <strong>{confirmUnassign.project.code}</strong>.
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmUnassign(null)}
                className="h-9 px-3.5 rounded-[8px] border border-light-border dark:border-dark-border text-[13px]"
              >
                Keep Assigned
              </button>
              <button
                type="button"
                onClick={() =>
                  performUnassign(confirmUnassign.project, confirmUnassign.judge)
                }
                className="h-9 px-3.5 rounded-[8px] bg-light-warning dark:bg-dark-warning text-light-on-warning dark:text-dark-on-warning text-[13px] font-semibold"
              >
                Unassign &amp; Preserve Record
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
