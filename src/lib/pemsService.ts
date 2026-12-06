import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  assignmentDocId,
  db,
  handleFirestoreError,
  OperationType,
  sanitizeId,
} from './firebase';
import { getInitials, round2 } from './scoring';
import type {
  Announcement,
  Assignment,
  AuditEntityType,
  Criterion,
  Evaluation,
  EvaluationStatus,
  EventConfig,
  Judge,
  PortalRole,
  Project,
  ProjectStatus,
  Recommendation,
  Student,
  TeamMemberSummary,
} from '../types/pems';
import { VALIDATION_LIMITS } from '../types/pems';

interface ActorInfo {
  email: string;
  name: string;
  role: 'admin' | 'judge';
  uid?: string;
}

function makeLogId(): string {
  return `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function appendAuditLog(
  actor: ActorInfo,
  action: string,
  entityType: AuditEntityType,
  entityId: string,
  entityLabel: string,
  details: string,
): Promise<void> {
  const id = makeLogId();
  const path = `auditLogs/${id}`;
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      action: action.slice(0, 80),
      entityType,
      entityId: entityId.slice(0, 128),
      entityLabel: entityLabel.slice(0, 180),
      actorEmail: actor.email.toLowerCase().slice(0, 160),
      actorName: (actor.name || actor.email).slice(0, 120),
      actorRole: actor.role,
      details: details.slice(0, 1000),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ─── Event Configuration ───────────────────────────────────────────────

export async function saveEventConfig(
  config: Omit<EventConfig, 'id' | 'updatedAt'>,
  actor: ActorInfo,
): Promise<void> {
  const path = 'eventConfig/default';
  try {
    await setDoc(doc(db, 'eventConfig', 'default'), {
      title: config.title.trim().slice(0, 180),
      description: config.description.trim().slice(0, 1000),
      collegeName: config.collegeName.trim().slice(0, 160),
      department: config.department.trim().slice(0, 160),
      academicYear: config.academicYear.trim().slice(0, 32),
      presentationDate: config.presentationDate.trim().slice(0, 80),
      venue: config.venue.trim().slice(0, 160),
      batchesSummary: config.batchesSummary.trim().slice(0, 160),
      status: config.status,
      coordinatorName: config.coordinatorName.trim().slice(0, 120),
      lockDeadline: config.lockDeadline.trim().slice(0, 64),
      blindScoring: Boolean(config.blindScoring),
      hideStudentIdentity: Boolean(config.hideStudentIdentity),
      requireFeedbackOnSubmit: Boolean(config.requireFeedbackOnSubmit),
      aggregationRule: config.aggregationRule,
      minJudgesPerProject: Math.max(1, Math.min(15, Number(config.minJudgesPerProject) || 2)),
      maxJudgesPerProject: Math.max(1, Math.min(15, Number(config.maxJudgesPerProject) || 3)),
      targetMaxMarks: Math.max(1, Math.min(1000, Number(config.targetMaxMarks) || 100)),
      benchmarkScore: Math.max(0, Math.min(1000, Number(config.benchmarkScore) || 75)),
      varianceThreshold: Math.max(1, Math.min(100, Number(config.varianceThreshold) || 12)),
      seeded: Boolean(config.seeded),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog(
      actor,
      'EVENT_CONFIG_UPDATED',
      'event',
      'default',
      config.title,
      `Updated event configuration (${config.status}, aggregation: ${config.aggregationRule}, blind scoring: ${config.blindScoring ? 'on' : 'off'}).`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ─── Announcements ─────────────────────────────────────────────────────

export async function saveAnnouncement(
  data: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'>,
  actor: ActorInfo,
  existingId?: string,
): Promise<void> {
  const id = existingId || `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `announcements/${id}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, 'announcements', id), {
        title: data.title.trim().slice(0, VALIDATION_LIMITS.ANNOUNCEMENT_TITLE_MAX),
        body: data.body.trim().slice(0, VALIDATION_LIMITS.ANNOUNCEMENT_BODY_MAX),
        severity: data.severity,
        audience: data.audience,
        active: Boolean(data.active),
        postedBy: data.postedBy.trim().slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'announcements', id), {
        title: data.title.trim().slice(0, VALIDATION_LIMITS.ANNOUNCEMENT_TITLE_MAX),
        body: data.body.trim().slice(0, VALIDATION_LIMITS.ANNOUNCEMENT_BODY_MAX),
        severity: data.severity,
        audience: data.audience,
        active: Boolean(data.active),
        postedBy: (data.postedBy || actor.name).trim().slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await appendAuditLog(
      actor,
      existingId ? 'ANNOUNCEMENT_UPDATED' : 'ANNOUNCEMENT_CREATED',
      'event',
      id,
      data.title,
      `${existingId ? 'Updated' : 'Posted'} ${data.severity} notice for ${data.audience}.`,
    );
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteAnnouncement(id: string, title: string, actor: ActorInfo): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
    await appendAuditLog(actor, 'ANNOUNCEMENT_DELETED', 'event', id, title, 'Removed announcement.');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ─── Evaluation Criteria ───────────────────────────────────────────────

export async function saveCriterion(
  data: Omit<Criterion, 'id' | 'createdAt' | 'updatedAt'>,
  actor: ActorInfo,
  existingId?: string,
): Promise<void> {
  const id = existingId || `crit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `criteria/${id}`;
  const maxMarks = Math.max(1, Math.min(500, Number(data.maxMarks) || 10));
  const order = Math.max(0, Math.min(100, Number(data.order) || 1));
  try {
    if (existingId) {
      await updateDoc(doc(db, 'criteria', id), {
        name: data.name.trim().slice(0, VALIDATION_LIMITS.CRITERION_NAME_MAX),
        description: data.description.trim().slice(0, VALIDATION_LIMITS.CRITERION_DESC_MAX),
        guidance: data.guidance.trim().slice(0, VALIDATION_LIMITS.CRITERION_GUIDANCE_MAX),
        category: (data.category || 'General').trim().slice(0, 64),
        maxMarks,
        order,
        active: Boolean(data.active),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'criteria', id), {
        name: data.name.trim().slice(0, VALIDATION_LIMITS.CRITERION_NAME_MAX),
        description: data.description.trim().slice(0, VALIDATION_LIMITS.CRITERION_DESC_MAX),
        guidance: data.guidance.trim().slice(0, VALIDATION_LIMITS.CRITERION_GUIDANCE_MAX),
        category: (data.category || 'General').trim().slice(0, 64),
        maxMarks,
        order,
        active: Boolean(data.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await appendAuditLog(
      actor,
      existingId ? 'CRITERION_UPDATED' : 'CRITERION_CREATED',
      'criteria',
      id,
      data.name,
      `${existingId ? 'Updated' : 'Created'} rubric criterion "${data.name}" (${maxMarks} max marks).`,
    );
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCriterion(id: string, name: string, actor: ActorInfo): Promise<void> {
  const path = `criteria/${id}`;
  try {
    await deleteDoc(doc(db, 'criteria', id));
    await appendAuditLog(actor, 'CRITERION_DELETED', 'criteria', id, name, `Deleted rubric criterion "${name}".`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ─── Students ──────────────────────────────────────────────────────────

export async function saveStudent(
  data: Omit<Student, 'id' | 'createdAt' | 'updatedAt'>,
  actor: ActorInfo,
  existingId?: string,
): Promise<string> {
  const regNo = sanitizeId(data.registerNo).slice(0, 32);
  const id = existingId || `stu_${regNo.toLowerCase()}_${Math.random().toString(36).slice(2, 5)}`;
  const path = `students/${id}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, 'students', id), {
        registerNo: regNo,
        name: data.name.trim().slice(0, 120),
        department: data.department.trim().slice(0, 100),
        cohort: data.cohort.trim().slice(0, 64),
        academicYear: data.academicYear.trim().slice(0, 32),
        email: data.email.trim().toLowerCase().slice(0, 160),
        phone: data.phone.trim().slice(0, 32),
        projectId: data.projectId.trim().slice(0, 128),
        projectCode: data.projectCode.trim().slice(0, 32),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'students', id), {
        registerNo: regNo,
        name: data.name.trim().slice(0, 120),
        department: data.department.trim().slice(0, 100),
        cohort: data.cohort.trim().slice(0, 64),
        academicYear: data.academicYear.trim().slice(0, 32),
        email: data.email.trim().toLowerCase().slice(0, 160),
        phone: data.phone.trim().slice(0, 32),
        projectId: data.projectId.trim().slice(0, 128),
        projectCode: data.projectCode.trim().slice(0, 32),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await appendAuditLog(
      actor,
      existingId ? 'STUDENT_UPDATED' : 'STUDENT_CREATED',
      'student',
      id,
      `${regNo} · ${data.name}`,
      `${existingId ? 'Updated' : 'Registered'} student record for ${data.cohort}.`,
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteStudent(student: Student, actor: ActorInfo): Promise<void> {
  const path = `students/${student.id}`;
  try {
    await deleteDoc(doc(db, 'students', student.id));
    await appendAuditLog(
      actor,
      'STUDENT_DELETED',
      'student',
      student.id,
      `${student.registerNo} · ${student.name}`,
      'Removed student record from central directory.',
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ─── Judges ────────────────────────────────────────────────────────────

export async function saveJudge(
  data: Omit<Judge, 'id' | 'createdAt' | 'updatedAt' | 'initials' | 'linkedUid'> & {
    initials?: string;
    linkedUid?: string;
  },
  actor: ActorInfo,
  existingId?: string,
): Promise<string> {
  const id = existingId || `judge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `judges/${id}`;
  const initials = (data.initials?.trim() || getInitials(data.name)).slice(0, 4).toUpperCase();
  const normalizedEmail = data.email.trim().toLowerCase().slice(0, 160);
  const targetLoad = Math.max(1, Math.min(100, Number(data.targetLoad) || 6));

  try {
    if (existingId) {
      await updateDoc(doc(db, 'judges', id), {
        name: data.name.trim().slice(0, 120),
        initials,
        email: normalizedEmail,
        affiliation: data.affiliation,
        department: data.department.trim().slice(0, 120),
        designation: data.designation.trim().slice(0, 120),
        specialization: data.specialization.trim().slice(0, 160),
        panel: data.panel.trim().slice(0, 40),
        phone: data.phone.trim().slice(0, 32),
        targetLoad,
        active: Boolean(data.active),
        linkedUid: (data.linkedUid || '').trim().slice(0, 128),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'judges', id), {
        name: data.name.trim().slice(0, 120),
        initials,
        email: normalizedEmail,
        affiliation: data.affiliation,
        department: data.department.trim().slice(0, 120),
        designation: data.designation.trim().slice(0, 120),
        specialization: data.specialization.trim().slice(0, 160),
        panel: data.panel.trim().slice(0, 40),
        phone: data.phone.trim().slice(0, 32),
        targetLoad,
        active: Boolean(data.active),
        linkedUid: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await appendAuditLog(
      actor,
      existingId ? 'JUDGE_UPDATED' : 'JUDGE_CREATED',
      'judge',
      id,
      data.name,
      `${existingId ? 'Updated' : 'Created'} judge account (${normalizedEmail}, ${data.affiliation}, ${data.panel}).`,
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateOwnJudgeProfile(
  judgeId: string,
  updates: { phone: string; specialization: string; linkedUid?: string },
): Promise<void> {
  const path = `judges/${judgeId}`;
  try {
    const payload: Record<string, unknown> = {
      phone: updates.phone.trim().slice(0, 32),
      specialization: updates.specialization.trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    };
    if (updates.linkedUid !== undefined) {
      payload.linkedUid = updates.linkedUid.slice(0, 128);
    }
    await updateDoc(doc(db, 'judges', judgeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleJudgeActive(judge: Judge, actor: ActorInfo): Promise<void> {
  const path = `judges/${judge.id}`;
  const nextActive = !judge.active;
  try {
    await updateDoc(doc(db, 'judges', judge.id), {
      active: nextActive,
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog(
      actor,
      nextActive ? 'JUDGE_ACTIVATED' : 'JUDGE_DEACTIVATED',
      'judge',
      judge.id,
      judge.name,
      `Set judge account status to ${nextActive ? 'Active' : 'Inactive'}.`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ─── Projects & Synchronized Allocations ───────────────────────────────

export interface SaveProjectInput {
  code: string;
  title: string;
  description: string;
  category: string;
  department: string;
  cohort: string;
  programme: 'B.Sc' | 'M.Sc';
  academicYear: string;
  projectType: 'individual' | 'team';
  facultyGuide: string;
  panel: string;
  panelSlot: string;
  room: string;
  repoUrl: string;
  deckUrl: string;
  status: ProjectStatus;
  teamMembers: TeamMemberSummary[];
  assignedJudgeIds: string[];
}

export async function saveProjectWithSync(
  input: SaveProjectInput,
  allJudges: Judge[],
  allStudents: Student[],
  existingAssignments: Assignment[],
  activeMaxMarks: number,
  actor: ActorInfo,
  existingProject?: Project,
): Promise<string> {
  const code = sanitizeId(input.code).slice(0, 32);
  const projectId =
    existingProject?.id || `proj_${code.toLowerCase()}_${Math.random().toString(36).slice(2, 5)}`;

  const uniqueJudgeIds = Array.from(new Set(input.assignedJudgeIds)).slice(
    0,
    VALIDATION_LIMITS.MAX_JUDGES_PER_PROJECT,
  );
  const judgeMap = new Map(allJudges.map((j) => [j.id, j]));
  const assignedJudgeEmails = uniqueJudgeIds
    .map((jid) => judgeMap.get(jid)?.email.toLowerCase())
    .filter((e): e is string => Boolean(e));

  const boundedTeam = input.teamMembers.slice(0, VALIDATION_LIMITS.MAX_TEAM_MEMBERS);
  const now = serverTimestamp();
  const batch = writeBatch(db);

  // 1. Project document
  const projectRef = doc(db, 'projects', projectId);
  if (existingProject) {
    batch.update(projectRef, {
      code,
      title: input.title.trim().slice(0, VALIDATION_LIMITS.PROJECT_TITLE_MAX),
      description: input.description.trim().slice(0, VALIDATION_LIMITS.PROJECT_DESC_MAX),
      category: input.category.trim().slice(0, 80),
      department: input.department.trim().slice(0, 100),
      cohort: input.cohort.trim().slice(0, 64),
      programme: input.programme,
      academicYear: input.academicYear.trim().slice(0, 32),
      projectType: input.projectType,
      facultyGuide: input.facultyGuide.trim().slice(0, 120),
      panel: input.panel.trim().slice(0, 40),
      panelSlot: input.panelSlot.trim().slice(0, 48),
      room: input.room.trim().slice(0, 64),
      repoUrl: input.repoUrl.trim().slice(0, 300),
      deckUrl: input.deckUrl.trim().slice(0, 300),
      status: input.status,
      teamMembers: boundedTeam,
      assignedJudgeIds: uniqueJudgeIds,
      assignedJudgeEmails,
      updatedAt: now,
    });
  } else {
    batch.set(projectRef, {
      code,
      title: input.title.trim().slice(0, VALIDATION_LIMITS.PROJECT_TITLE_MAX),
      description: input.description.trim().slice(0, VALIDATION_LIMITS.PROJECT_DESC_MAX),
      category: input.category.trim().slice(0, 80),
      department: input.department.trim().slice(0, 100),
      cohort: input.cohort.trim().slice(0, 64),
      programme: input.programme,
      academicYear: input.academicYear.trim().slice(0, 32),
      projectType: input.projectType,
      facultyGuide: input.facultyGuide.trim().slice(0, 120),
      panel: input.panel.trim().slice(0, 40),
      panelSlot: input.panelSlot.trim().slice(0, 48),
      room: input.room.trim().slice(0, 64),
      repoUrl: input.repoUrl.trim().slice(0, 300),
      deckUrl: input.deckUrl.trim().slice(0, 300),
      status: input.status,
      teamMembers: boundedTeam,
      assignedJudgeIds: uniqueJudgeIds,
      assignedJudgeEmails,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 2. Sync linked student records
  const prevStudentIds = new Set(existingProject?.teamMembers.map((m) => m.studentId) || []);
  const nextStudentIds = new Set(boundedTeam.map((m) => m.studentId));
  const studentExists = new Set(allStudents.map((s) => s.id));

  for (const sid of prevStudentIds) {
    if (!nextStudentIds.has(sid) && studentExists.has(sid)) {
      batch.update(doc(db, 'students', sid), {
        projectId: '',
        projectCode: '',
        updatedAt: now,
      });
    }
  }
  for (const sid of nextStudentIds) {
    if (studentExists.has(sid)) {
      batch.update(doc(db, 'students', sid), {
        projectId,
        projectCode: code,
        updatedAt: now,
      });
    }
  }

  // 3. Sync assignments & independent evaluation records (preserving existing evaluation history!)
  const existingForProj = existingAssignments.filter((a) => a.projectId === projectId);
  const existingJudgeSet = new Set(existingForProj.map((a) => a.judgeId));

  // Add new judge assignments
  for (const jid of uniqueJudgeIds) {
    const j = judgeMap.get(jid);
    if (!j) continue;
    const aid = assignmentDocId(projectId, jid);
    if (!existingJudgeSet.has(jid)) {
      batch.set(doc(db, 'assignments', aid), {
        projectId,
        projectCode: code,
        projectTitle: input.title.trim().slice(0, 180),
        programme: input.programme,
        judgeId: jid,
        judgeName: j.name.slice(0, 120),
        judgeEmail: j.email.toLowerCase(),
        panel: input.panel.trim().slice(0, 40),
        status: 'pending',
        assignedBy: actor.email.toLowerCase(),
        assignedAt: now,
        updatedAt: now,
      });
      // Check if a preserved historical evaluation exists before creating a fresh one
      const prevEvalSnap = await getDoc(doc(db, 'evaluations', aid));
      if (!prevEvalSnap.exists()) {
        batch.set(doc(db, 'evaluations', aid), {
          assignmentId: aid,
          projectId,
          projectCode: code,
          projectTitle: input.title.trim().slice(0, 180),
          judgeId: jid,
          judgeName: j.name.slice(0, 120),
          judgeEmail: j.email.toLowerCase(),
          judgeUid: j.linkedUid || '',
          status: 'pending',
          scores: {},
          totalScore: 0,
          maxScore: activeMaxMarks || 100,
          feedback: '',
          strengths: '',
          improvements: '',
          recommendation: '',
          submittedAt: null,
          reopenedAt: null,
          reopenedBy: '',
          reopenedReason: '',
          revisionCount: 0,
          createdAt: now,
          updatedAt: now,
        });
      }
    } else if (existingProject && (existingProject.title !== input.title || existingProject.code !== code)) {
      batch.update(doc(db, 'assignments', aid), {
        projectCode: code,
        projectTitle: input.title.trim().slice(0, 180),
        programme: input.programme,
        panel: input.panel.trim().slice(0, 40),
        updatedAt: now,
      });
    }
  }

  // Remove unassigned judge links (NOTE: preserves submitted evaluations in /evaluations for audit history!)
  const nextJudgeSet = new Set(uniqueJudgeIds);
  for (const a of existingForProj) {
    if (!nextJudgeSet.has(a.judgeId)) {
      batch.delete(doc(db, 'assignments', a.id));
    }
  }

  // 4. Audit entry
  const logId = makeLogId();
  batch.set(doc(db, 'auditLogs', logId), {
    action: existingProject ? 'PROJECT_UPDATED' : 'PROJECT_CREATED',
    entityType: 'project',
    entityId: projectId,
    entityLabel: `${code} · ${input.title.trim().slice(0, 140)}`,
    actorEmail: actor.email.toLowerCase(),
    actorName: actor.name.slice(0, 120),
    actorRole: actor.role,
    details: `${existingProject ? 'Updated' : 'Registered'} ${input.projectType} project (${input.programme}, ${boundedTeam.length} student(s), ${uniqueJudgeIds.length} judge(s) assigned).`,
    timestamp: now,
  });

  try {
    await batch.commit();
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}`);
  }
}

export async function deleteProjectWithCleanup(
  project: Project,
  projectAssignments: Assignment[],
  allStudents: Student[],
  actor: ActorInfo,
): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();
  batch.delete(doc(db, 'projects', project.id));

  for (const a of projectAssignments) {
    batch.delete(doc(db, 'assignments', a.id));
  }
  const studentExists = new Set(allStudents.map((s) => s.id));
  for (const m of project.teamMembers) {
    if (studentExists.has(m.studentId)) {
      batch.update(doc(db, 'students', m.studentId), {
        projectId: '',
        projectCode: '',
        updatedAt: now,
      });
    }
  }
  batch.set(doc(db, 'auditLogs', makeLogId()), {
    action: 'PROJECT_DELETED',
    entityType: 'project',
    entityId: project.id,
    entityLabel: `${project.code} · ${project.title}`,
    actorEmail: actor.email.toLowerCase(),
    actorName: actor.name.slice(0, 120),
    actorRole: 'admin',
    details: 'Deleted project and detached active assignments (submitted evaluation history preserved).',
    timestamp: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projects/${project.id}`);
  }
}

// ─── Judge Allocation Workspace ────────────────────────────────────────

export async function assignJudgeToProject(
  project: Project,
  judge: Judge,
  activeMaxMarks: number,
  actor: ActorInfo,
): Promise<void> {
  if (project.assignedJudgeIds.includes(judge.id)) return;
  if (project.assignedJudgeIds.length >= VALIDATION_LIMITS.MAX_JUDGES_PER_PROJECT) {
    throw new Error(`Maximum ${VALIDATION_LIMITS.MAX_JUDGES_PER_PROJECT} judges per project.`);
  }

  const aid = assignmentDocId(project.id, judge.id);
  const now = serverTimestamp();
  const nextIds = [...project.assignedJudgeIds, judge.id];
  const nextEmails = Array.from(
    new Set([...project.assignedJudgeEmails, judge.email.toLowerCase()]),
  );

  const prevEvalSnap = await getDoc(doc(db, 'evaluations', aid));
  const preservedStatus: EvaluationStatus = prevEvalSnap.exists()
    ? ((prevEvalSnap.data().status as EvaluationStatus) || 'pending')
    : 'pending';

  const batch = writeBatch(db);
  batch.update(doc(db, 'projects', project.id), {
    assignedJudgeIds: nextIds,
    assignedJudgeEmails: nextEmails,
    status: project.status === 'scheduled' ? 'in_progress' : project.status,
    updatedAt: now,
  });
  batch.set(doc(db, 'assignments', aid), {
    projectId: project.id,
    projectCode: project.code,
    projectTitle: project.title,
    programme: project.programme,
    judgeId: judge.id,
    judgeName: judge.name,
    judgeEmail: judge.email.toLowerCase(),
    panel: project.panel || judge.panel,
    status: preservedStatus,
    assignedBy: actor.email.toLowerCase(),
    assignedAt: now,
    updatedAt: now,
  });

  if (!prevEvalSnap.exists()) {
    batch.set(doc(db, 'evaluations', aid), {
      assignmentId: aid,
      projectId: project.id,
      projectCode: project.code,
      projectTitle: project.title,
      judgeId: judge.id,
      judgeName: judge.name,
      judgeEmail: judge.email.toLowerCase(),
      judgeUid: judge.linkedUid || '',
      status: 'pending',
      scores: {},
      totalScore: 0,
      maxScore: activeMaxMarks || 100,
      feedback: '',
      strengths: '',
      improvements: '',
      recommendation: '',
      submittedAt: null,
      reopenedAt: null,
      reopenedBy: '',
      reopenedReason: '',
      revisionCount: 0,
      createdAt: now,
      updatedAt: now,
    });
  }

  batch.set(doc(db, 'auditLogs', makeLogId()), {
    action: 'JUDGE_ASSIGNED',
    entityType: 'assignment',
    entityId: aid,
    entityLabel: `${project.code} -> ${judge.name}`,
    actorEmail: actor.email.toLowerCase(),
    actorName: actor.name.slice(0, 120),
    actorRole: 'admin',
    details: prevEvalSnap.exists()
      ? `Re-assigned ${judge.name} to ${project.code} (preserved existing ${preservedStatus} evaluation record).`
      : `Assigned ${judge.name} (${judge.email}) to evaluate ${project.code}.`,
    timestamp: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `assignments/${aid}`);
  }
}

export async function unassignJudgeFromProject(
  project: Project,
  judgeId: string,
  judgeName: string,
  judgeEmail: string,
  actor: ActorInfo,
): Promise<void> {
  const aid = assignmentDocId(project.id, judgeId);
  const now = serverTimestamp();
  const nextIds = project.assignedJudgeIds.filter((id) => id !== judgeId);
  const nextEmails = project.assignedJudgeEmails.filter(
    (e) => e.toLowerCase() !== judgeEmail.toLowerCase(),
  );

  const batch = writeBatch(db);
  batch.update(doc(db, 'projects', project.id), {
    assignedJudgeIds: nextIds,
    assignedJudgeEmails: nextEmails,
    status: nextIds.length === 0 ? 'scheduled' : project.status,
    updatedAt: now,
  });
  batch.delete(doc(db, 'assignments', aid));
  // Preserve /evaluations/{aid} history intact so submitted/draft records are never silently destroyed
  batch.set(doc(db, 'auditLogs', makeLogId()), {
    action: 'JUDGE_UNASSIGNED',
    entityType: 'assignment',
    entityId: aid,
    entityLabel: `${project.code} <- ${judgeName}`,
    actorEmail: actor.email.toLowerCase(),
    actorName: actor.name.slice(0, 120),
    actorRole: 'admin',
    details: `Removed ${judgeName} from ${project.code}. Any prior evaluation record remains preserved for audit history.`,
    timestamp: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `assignments/${aid}`);
  }
}

// ─── Judge Evaluation Save Draft / Lock Submit / Admin Reopen ──────────

export interface SubmitEvaluationPayload {
  evaluation: Evaluation;
  scores: Record<string, number>;
  maxScore: number;
  feedback: string;
  strengths: string;
  improvements: string;
  recommendation: Recommendation;
  mode: 'draft' | 'submitted';
  allProjectAssignments?: Assignment[];
  isAdminPreview?: boolean;
}

export async function saveOrSubmitEvaluation(
  payload: SubmitEvaluationPayload,
  actor: ActorInfo,
): Promise<void> {
  const { evaluation, scores, maxScore, mode } = payload;
  const sanitizedScores: Record<string, number> = {};
  let total = 0;
  for (const [k, v] of Object.entries(scores)) {
    const num = Number(v);
    if (Number.isFinite(num) && num >= 0) {
      const r = round2(num);
      sanitizedScores[k] = r;
      total += r;
    }
  }
  total = round2(Math.min(total, maxScore));

  const now = serverTimestamp();
  const batch = writeBatch(db);
  const evalRef = doc(db, 'evaluations', evaluation.id);
  const assignRef = doc(db, 'assignments', evaluation.assignmentId);

  const nextRevision =
    mode === 'submitted' ? (evaluation.revisionCount || 0) + 1 : evaluation.revisionCount || 0;

  batch.update(evalRef, {
    scores: sanitizedScores,
    totalScore: total,
    maxScore,
    feedback: payload.feedback.trim().slice(0, VALIDATION_LIMITS.FEEDBACK_MAX),
    strengths: payload.strengths.trim().slice(0, VALIDATION_LIMITS.STRENGTHS_MAX),
    improvements: payload.improvements.trim().slice(0, VALIDATION_LIMITS.IMPROVEMENTS_MAX),
    recommendation: payload.recommendation,
    status: mode,
    submittedAt: mode === 'submitted' ? now : evaluation.submittedAt || null,
    judgeUid: actor.uid || evaluation.judgeUid || '',
    revisionCount: nextRevision,
    updatedAt: now,
  });

  batch.update(assignRef, {
    status: mode,
    updatedAt: now,
  });

  // If admin is acting and all project assignments are now submitted, update project status
  if (actor.role === 'admin' && payload.allProjectAssignments) {
    const others = payload.allProjectAssignments.filter((a) => a.id !== evaluation.assignmentId);
    const allSubmitted =
      mode === 'submitted' && others.every((a) => a.status === 'submitted');
    const anySubmitted =
      mode === 'submitted' || others.some((a) => a.status === 'submitted');
    const nextProjStatus: ProjectStatus = allSubmitted
      ? 'finalized'
      : anySubmitted
        ? 'evaluating'
        : 'in_progress';
    batch.update(doc(db, 'projects', evaluation.projectId), {
      status: nextProjStatus,
      updatedAt: now,
    });
  }

  batch.set(doc(db, 'auditLogs', makeLogId()), {
    action: mode === 'submitted' ? 'EVALUATION_SUBMITTED' : 'EVALUATION_DRAFT_SAVED',
    entityType: 'evaluation',
    entityId: evaluation.id,
    entityLabel: `${evaluation.projectCode} · ${evaluation.projectTitle}`,
    actorEmail: actor.email.toLowerCase(),
    actorName: (payload.isAdminPreview ? `${actor.name} (as ${evaluation.judgeName})` : actor.name).slice(0, 120),
    actorRole: actor.role,
    details:
      mode === 'submitted'
        ? `Submitted & locked independent evaluation for ${evaluation.judgeName}: ${total}/${maxScore} (Rev #${nextRevision}).`
        : `Saved draft evaluation for ${evaluation.judgeName}: ${total}/${maxScore}.`,
    timestamp: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `evaluations/${evaluation.id}`);
  }
}

export async function reopenEvaluation(
  evaluation: Evaluation,
  reason: string,
  actor: ActorInfo,
): Promise<void> {
  const cleanReason = reason.trim().slice(0, VALIDATION_LIMITS.REOPEN_REASON_MAX);
  if (cleanReason.length < 3) {
    throw new Error('Please provide a clear administrative reason to reopen this evaluation.');
  }
  const now = serverTimestamp();
  const batch = writeBatch(db);

  batch.update(doc(db, 'evaluations', evaluation.id), {
    status: 'reopened',
    reopenedAt: now,
    reopenedBy: actor.email.toLowerCase(),
    reopenedReason: cleanReason,
    updatedAt: now,
  });
  batch.update(doc(db, 'assignments', evaluation.assignmentId), {
    status: 'reopened',
    updatedAt: now,
  });
  batch.update(doc(db, 'projects', evaluation.projectId), {
    status: 'evaluating',
    updatedAt: now,
  });
  batch.set(doc(db, 'auditLogs', makeLogId()), {
    action: 'EVALUATION_REOPENED',
    entityType: 'evaluation',
    entityId: evaluation.id,
    entityLabel: `${evaluation.projectCode} · ${evaluation.judgeName}`,
    actorEmail: actor.email.toLowerCase(),
    actorName: actor.name.slice(0, 120),
    actorRole: 'admin',
    details: `Authorized reopen of locked evaluation (${evaluation.totalScore}/${evaluation.maxScore}). Reason: ${cleanReason}`,
    timestamp: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `evaluations/${evaluation.id}`);
  }
}

export async function syncProjectStatus(
  projectId: string,
  status: ProjectStatus,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}`);
  }
}

// ─── Access Management (Admins & Users) ────────────────────────────────

export async function addAdminUser(
  uid: string,
  email: string,
  name: string,
  actor: ActorInfo,
): Promise<void> {
  const cleanUid = sanitizeId(uid);
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: email.trim().toLowerCase().slice(0, 160),
      name: name.trim().slice(0, 120),
      addedBy: actor.email.toLowerCase(),
      createdAt: serverTimestamp(),
    });
    await appendAuditLog(
      actor,
      'ADMIN_GRANTED',
      'access',
      cleanUid,
      `${name} (${email})`,
      'Granted administrator privileges in /admins registry.',
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminUser(
  uid: string,
  email: string,
  actor: ActorInfo,
): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
    await appendAuditLog(
      actor,
      'ADMIN_REVOKED',
      'access',
      uid,
      email,
      'Revoked administrator privileges from /admins registry.',
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateUserRole(
  uid: string,
  role: PortalRole,
  active: boolean,
  actor: ActorInfo,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      active,
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog(
      actor,
      'USER_ACCESS_UPDATED',
      'access',
      uid,
      uid,
      `Set user role to "${role}" (${active ? 'active' : 'suspended'}).`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertSignedInUser(
  uid: string,
  email: string,
  displayName: string,
  isAdminUser: boolean,
): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    const cleanName = (displayName || email.split('@')[0] || 'User').slice(0, 120);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        email: email.toLowerCase(),
        displayName: cleanName,
        role: isAdminUser ? 'admin' : 'viewer',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: cleanName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking audit sync on sign-in
  }
}

// Helper export for convenience
export { collection };
