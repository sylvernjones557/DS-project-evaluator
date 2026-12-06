export type ThemeMode = 'dark' | 'light';
export type PortalRole = 'admin' | 'judge' | 'viewer';
export type ActivePortal = 'admin' | 'judge';

export type EventStatus = 'draft' | 'scheduled' | 'evaluating' | 'completed';
export type AggregationRule = 'average' | 'median' | 'trimmed_mean' | 'highest';
export type AnnouncementSeverity = 'info' | 'warning' | 'urgent';
export type AnnouncementAudience = 'all' | 'judges' | 'admins';
export type JudgeAffiliation = 'Faculty' | 'External' | 'Industry';
export type Programme = 'B.Sc' | 'M.Sc';
export type ProjectType = 'individual' | 'team';
export type ProjectStatus = 'scheduled' | 'in_progress' | 'evaluating' | 'finalized';
export type EvaluationStatus = 'pending' | 'draft' | 'submitted' | 'reopened';
export type Recommendation = '' | 'distinction' | 'merit' | 'pass' | 'revise';
export type AuditEntityType =
  | 'project'
  | 'student'
  | 'judge'
  | 'assignment'
  | 'evaluation'
  | 'criteria'
  | 'event'
  | 'access';

export interface AdminUser {
  id: string;
  uid: string;
  email: string;
  name: string;
  addedBy?: string;
  createdAt: Date | null;
}

export interface UserAccount {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: PortalRole;
  active: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface EventConfig {
  id: string;
  title: string;
  description: string;
  collegeName: string;
  department: string;
  academicYear: string;
  presentationDate: string;
  venue: string;
  batchesSummary: string;
  status: EventStatus;
  coordinatorName: string;
  lockDeadline: string;
  blindScoring: boolean;
  hideStudentIdentity: boolean;
  requireFeedbackOnSubmit: boolean;
  aggregationRule: AggregationRule;
  minJudgesPerProject: number;
  maxJudgesPerProject: number;
  targetMaxMarks: number;
  benchmarkScore: number;
  varianceThreshold: number;
  seeded?: boolean;
  updatedAt: Date | null;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  severity: AnnouncementSeverity;
  audience: AnnouncementAudience;
  active: boolean;
  postedBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Criterion {
  id: string;
  name: string;
  description: string;
  guidance: string;
  category: string;
  maxMarks: number;
  order: number;
  active: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Student {
  id: string;
  registerNo: string;
  name: string;
  department: string;
  cohort: string;
  academicYear: string;
  email: string;
  phone: string;
  projectId: string;
  projectCode: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Judge {
  id: string;
  name: string;
  initials: string;
  email: string;
  affiliation: JudgeAffiliation;
  department: string;
  designation: string;
  specialization: string;
  panel: string;
  phone: string;
  targetLoad: number;
  active: boolean;
  linkedUid: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface TeamMemberSummary {
  studentId: string;
  registerNo: string;
  name: string;
  role: string;
}

export interface Project {
  id: string;
  code: string;
  title: string;
  description: string;
  category: string;
  department: string;
  cohort: string;
  programme: Programme;
  academicYear: string;
  projectType: ProjectType;
  facultyGuide: string;
  panel: string;
  panelSlot: string;
  room: string;
  repoUrl: string;
  deckUrl: string;
  status: ProjectStatus;
  teamMembers: TeamMemberSummary[];
  assignedJudgeIds: string[];
  assignedJudgeEmails: string[];
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Assignment {
  id: string;
  projectId: string;
  projectCode: string;
  projectTitle: string;
  programme: Programme;
  judgeId: string;
  judgeName: string;
  judgeEmail: string;
  panel: string;
  status: EvaluationStatus;
  assignedBy: string;
  assignedAt: Date | null;
  updatedAt: Date | null;
}

export interface Evaluation {
  id: string;
  assignmentId: string;
  projectId: string;
  projectCode: string;
  projectTitle: string;
  judgeId: string;
  judgeName: string;
  judgeEmail: string;
  judgeUid: string;
  status: EvaluationStatus;
  scores: Record<string, number>;
  totalScore: number;
  maxScore: number;
  feedback: string;
  strengths: string;
  improvements: string;
  recommendation: Recommendation;
  submittedAt: Date | null;
  reopenedAt: Date | null;
  reopenedBy: string;
  reopenedReason: string;
  revisionCount: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: AuditEntityType;
  entityId: string;
  entityLabel: string;
  actorEmail: string;
  actorName: string;
  actorRole: 'admin' | 'judge';
  details: string;
  timestamp: Date | null;
}

export type AdminRoute =
  | 'dashboard'
  | 'event-overview'
  | 'projects'
  | 'project-details'
  | 'project-form'
  | 'students'
  | 'judges'
  | 'allocation'
  | 'monitoring'
  | 'results'
  | 'analytics'
  | 'reports'
  | 'criteria'
  | 'event-config'
  | 'access'
  | 'settings';

export type JudgeRoute =
  | 'judge-dashboard'
  | 'judge-projects'
  | 'judge-project-details'
  | 'judge-evaluate'
  | 'judge-submitted'
  | 'judge-history'
  | 'judge-profile';

/** Validation bounds synchronized verbatim with firebase-blueprint.json & firestore.rules */
export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  CODE_PATTERN: /^[a-zA-Z0-9_-]+$/,
  EMAIL_PATTERN: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  MAX_TEAM_MEMBERS: 6,
  MAX_JUDGES_PER_PROJECT: 15,
  PROJECT_TITLE_MAX: 180,
  PROJECT_DESC_MAX: 2500,
  FEEDBACK_MAX: 3000,
  STRENGTHS_MAX: 1500,
  IMPROVEMENTS_MAX: 1500,
  REOPEN_REASON_MAX: 500,
  CRITERION_NAME_MAX: 100,
  CRITERION_DESC_MAX: 400,
  CRITERION_GUIDANCE_MAX: 600,
  ANNOUNCEMENT_TITLE_MAX: 160,
  ANNOUNCEMENT_BODY_MAX: 1200,
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'sylvesterjones557@gmail.com';

export const DEFAULT_EVENT_CONFIG: Omit<EventConfig, 'id' | 'updatedAt'> = {
  title: 'M.Sc. & B.Sc. Data Science Capstone Evaluation 2026',
  description:
    'Annual final-year academic project presentation and viva-voce conducted by the Department of Data Science, Loyola College, Chennai, evaluated independently by internal faculty and external industry examiners.',
  collegeName: 'Loyola College, Chennai',
  department: 'Department of Data Science',
  academicYear: '2025 – 2026',
  presentationDate: '12 Dec 2026 · 09:30 – 16:30 IST',
  venue: 'Data Science Auditorium & Analytics Lab 2',
  batchesSummary: 'II M.Sc. DS · III B.Sc. DS',
  status: 'evaluating',
  coordinatorName: 'Dr. M. Selvam',
  lockDeadline: '16:00 IST',
  blindScoring: true,
  hideStudentIdentity: false,
  requireFeedbackOnSubmit: true,
  aggregationRule: 'average',
  minJudgesPerProject: 2,
  maxJudgesPerProject: 3,
  targetMaxMarks: 100,
  benchmarkScore: 75,
  varianceThreshold: 12,
  seeded: false,
};
