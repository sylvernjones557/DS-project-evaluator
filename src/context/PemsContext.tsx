import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isQuotaError,
  OperationType,
  testFirestoreConnection,
  toDate,
} from '../lib/firebase';
import { upsertSignedInUser, updateOwnJudgeProfile } from '../lib/pemsService';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_EVENT_CONFIG,
  type ActivePortal,
  type AdminUser,
  type Announcement,
  type Assignment,
  type AuditLog,
  type Criterion,
  type Evaluation,
  type EventConfig,
  type Judge,
  type PortalRole,
  type Project,
  type Student,
  type ThemeMode,
  type UserAccount,
} from '../types/pems';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface PemsContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  dataLoading: boolean;
  connectionOk: boolean;
  quotaExceeded: boolean;
  role: PortalRole;
  isAdmin: boolean;
  activePortal: ActivePortal;
  setActivePortal: (portal: ActivePortal) => void;
  previewJudgeId: string | null;
  setPreviewJudgeId: (judgeId: string | null) => void;
  activeJudge: Judge | null;
  ownJudge: Judge | null;
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  toast: (text: string, type?: 'success' | 'error' | 'info') => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;

  // Live Firestore collections (strictly scoped by RBAC)
  eventConfig: EventConfig;
  announcements: Announcement[];
  criteria: Criterion[];
  activeCriteria: Criterion[];
  activeMaxMarks: number;
  students: Student[];
  judges: Judge[];
  projects: Project[];
  assignments: Assignment[];
  evaluations: Evaluation[];
  auditLogs: AuditLog[];
  admins: AdminUser[];
  users: UserAccount[];
  refreshError: string | null;
}

const PemsContext = createContext<PemsContextValue | null>(null);

const FALLBACK_CONFIG: EventConfig = {
  id: 'default',
  ...DEFAULT_EVENT_CONFIG,
  updatedAt: null,
};

export function PemsProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [connectionOk, setConnectionOk] = useState(true);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const [isAdmin, setIsAdmin] = useState(false);
  const [ownJudge, setOwnJudge] = useState<Judge | null>(null);
  const [roleResolved, setRoleResolved] = useState(false);

  const [activePortal, setActivePortalState] = useState<ActivePortal>('admin');
  const [previewJudgeId, setPreviewJudgeId] = useState<string | null>(null);

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('pems-theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore storage errors
    }
    return 'dark';
  });

  const [eventConfig, setEventConfig] = useState<EventConfig>(FALLBACK_CONFIG);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [judges, setJudges] = useState<Judge[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Keep <html class="dark"> synced with theme state
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('pems-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const setTheme = useCallback((mode: ThemeMode) => setThemeState(mode), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark')),
    [],
  );

  // Startup Firestore connectivity probe
  useEffect(() => {
    testFirestoreConnection().then(setConnectionOk);
  }, []);

  // Auth state listener + role detection
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setRefreshError(null);
      setQuotaExceeded(false);

      if (!nextUser || !nextUser.email) {
        setIsAdmin(false);
        setOwnJudge(null);
        setRoleResolved(true);
        setAuthReady(true);
        setProjects([]);
        setStudents([]);
        setJudges([]);
        setAssignments([]);
        setEvaluations([]);
        setCriteria([]);
        setAnnouncements([]);
        setAuditLogs([]);
        setAdmins([]);
        setUsers([]);
        setEventConfig(FALLBACK_CONFIG);
        return;
      }

      setRoleResolved(false);
      const emailLower = nextUser.email.toLowerCase();
      let adminFlag = emailLower === BOOTSTRAPPED_ADMIN_EMAIL && nextUser.emailVerified;

      if (!adminFlag && nextUser.emailVerified) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          if (adminSnap.exists()) adminFlag = true;
        } catch {
          // Not an admin
        }
      }

      setIsAdmin(adminFlag);
      await upsertSignedInUser(
        nextUser.uid,
        emailLower,
        nextUser.displayName || emailLower,
        adminFlag,
      );

      // Check if user also has a Judge record matching their verified email
      let matchedJudge: Judge | null = null;
      if (nextUser.emailVerified) {
        try {
          const jq = query(
            collection(db, 'judges'),
            where('email', '==', emailLower),
            limit(1),
          );
          const jsnap = await getDocs(jq);
          if (!jsnap.empty) {
            const d = jsnap.docs[0];
            const raw = d.data();
            matchedJudge = {
              id: d.id,
              name: String(raw.name || ''),
              initials: String(raw.initials || 'EX'),
              email: String(raw.email || ''),
              affiliation: raw.affiliation || 'Faculty',
              department: String(raw.department || ''),
              designation: String(raw.designation || ''),
              specialization: String(raw.specialization || ''),
              panel: String(raw.panel || 'Panel A'),
              phone: String(raw.phone || ''),
              targetLoad: Number(raw.targetLoad || 6),
              active: Boolean(raw.active),
              linkedUid: String(raw.linkedUid || ''),
              createdAt: toDate(raw.createdAt),
              updatedAt: toDate(raw.updatedAt),
            };
            // Bind Firebase UID to judge account on first login
            if (!matchedJudge.linkedUid) {
              updateOwnJudgeProfile(matchedJudge.id, {
                phone: matchedJudge.phone,
                specialization: matchedJudge.specialization,
                linkedUid: nextUser.uid,
              }).catch(() => {});
            }
          }
        } catch (err) {
          if (isQuotaError(err)) setQuotaExceeded(true);
        }
      }

      setOwnJudge(matchedJudge);
      setActivePortalState(adminFlag ? 'admin' : 'judge');
      setRoleResolved(true);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Scoped real-time Firestore listeners (only after auth & role resolve)
  useEffect(() => {
    if (!authReady || !roleResolved || !user || !user.email || !user.emailVerified) {
      return;
    }

    const emailLower = user.email.toLowerCase();
    const unsubs: Array<() => void> = [];
    setDataLoading(true);
    setRefreshError(null);

    const onErr = (op: OperationType, path: string) => (err: unknown) => {
      if (isQuotaError(err)) {
        setQuotaExceeded(true);
        setRefreshError('Daily Firestore quota exceeded. Quota resets at midnight Pacific time.');
        return;
      }
      try {
        handleFirestoreError(err, op, path);
      } catch (wrapped) {
        setRefreshError(wrapped instanceof Error ? wrapped.message : String(wrapped));
      }
    };

    // Event config (shared non-PII doc)
    unsubs.push(
      onSnapshot(
        doc(db, 'eventConfig', 'default'),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setEventConfig({
              id: snap.id,
              ...DEFAULT_EVENT_CONFIG,
              title: String(d.title || DEFAULT_EVENT_CONFIG.title),
              description: String(d.description || ''),
              collegeName: String(d.collegeName || DEFAULT_EVENT_CONFIG.collegeName),
              department: String(d.department || DEFAULT_EVENT_CONFIG.department),
              academicYear: String(d.academicYear || DEFAULT_EVENT_CONFIG.academicYear),
              presentationDate: String(d.presentationDate || ''),
              venue: String(d.venue || ''),
              batchesSummary: String(d.batchesSummary || ''),
              status: d.status || 'evaluating',
              coordinatorName: String(d.coordinatorName || ''),
              lockDeadline: String(d.lockDeadline || ''),
              blindScoring: Boolean(d.blindScoring),
              hideStudentIdentity: Boolean(d.hideStudentIdentity),
              requireFeedbackOnSubmit: d.requireFeedbackOnSubmit !== false,
              aggregationRule: d.aggregationRule || 'average',
              minJudgesPerProject: Number(d.minJudgesPerProject || 2),
              maxJudgesPerProject: Number(d.maxJudgesPerProject || 3),
              targetMaxMarks: Number(d.targetMaxMarks || 100),
              benchmarkScore: Number(d.benchmarkScore ?? 75),
              varianceThreshold: Number(d.varianceThreshold || 12),
              seeded: Boolean(d.seeded),
              updatedAt: toDate(d.updatedAt),
            });
          } else {
            setEventConfig(FALLBACK_CONFIG);
          }
          setDataLoading(false);
        },
        onErr(OperationType.GET, 'eventConfig/default'),
      ),
    );

    // Criteria
    const criteriaQuery = isAdmin
      ? query(collection(db, 'criteria'), limit(50))
      : query(collection(db, 'criteria'), where('active', '==', true), limit(50));
    unsubs.push(
      onSnapshot(
        criteriaQuery,
        (snap) => {
          const list: Criterion[] = snap.docs
            .map((d) => {
              const r = d.data();
              return {
                id: d.id,
                name: String(r.name || ''),
                description: String(r.description || ''),
                guidance: String(r.guidance || ''),
                category: String(r.category || 'General'),
                maxMarks: Number(r.maxMarks || 0),
                order: Number(r.order || 0),
                active: Boolean(r.active),
                createdAt: toDate(r.createdAt),
                updatedAt: toDate(r.updatedAt),
              };
            })
            .sort((a, b) => a.order - b.order);
          setCriteria(list);
        },
        onErr(OperationType.LIST, 'criteria'),
      ),
    );

    // Announcements
    const annQuery = isAdmin
      ? query(collection(db, 'announcements'), limit(40))
      : query(
          collection(db, 'announcements'),
          where('active', '==', true),
          where('audience', 'in', ['all', 'judges']),
          limit(20),
        );
    unsubs.push(
      onSnapshot(
        annQuery,
        (snap) => {
          const list: Announcement[] = snap.docs
            .map((d) => {
              const r = d.data();
              return {
                id: d.id,
                title: String(r.title || ''),
                body: String(r.body || ''),
                severity: r.severity || 'info',
                audience: r.audience || 'all',
                active: Boolean(r.active),
                postedBy: String(r.postedBy || ''),
                createdAt: toDate(r.createdAt),
                updatedAt: toDate(r.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
          setAnnouncements(list);
        },
        onErr(OperationType.LIST, 'announcements'),
      ),
    );

    if (isAdmin) {
      // Full Admin listeners (bounded with limit)
      unsubs.push(
        onSnapshot(
          query(collection(db, 'projects'), limit(200)),
          (snap) => {
            const list: Project[] = snap.docs
              .map((d) => mapProject(d.id, d.data()))
              .sort((a, b) => a.code.localeCompare(b.code));
            setProjects(list);
          },
          onErr(OperationType.LIST, 'projects'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'students'), limit(400)),
          (snap) => {
            const list: Student[] = snap.docs
              .map((d) => {
                const r = d.data();
                return {
                  id: d.id,
                  registerNo: String(r.registerNo || ''),
                  name: String(r.name || ''),
                  department: String(r.department || ''),
                  cohort: String(r.cohort || ''),
                  academicYear: String(r.academicYear || ''),
                  email: String(r.email || ''),
                  phone: String(r.phone || ''),
                  projectId: String(r.projectId || ''),
                  projectCode: String(r.projectCode || ''),
                  createdAt: toDate(r.createdAt),
                  updatedAt: toDate(r.updatedAt),
                };
              })
              .sort((a, b) => a.registerNo.localeCompare(b.registerNo));
            setStudents(list);
          },
          onErr(OperationType.LIST, 'students'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'judges'), limit(100)),
          (snap) => {
            const list: Judge[] = snap.docs
              .map((d) => mapJudge(d.id, d.data()))
              .sort((a, b) => a.name.localeCompare(b.name));
            setJudges(list);
            setPreviewJudgeId((prev) => {
              if (prev && list.some((j) => j.id === prev)) return prev;
              return list[0]?.id || null;
            });
          },
          onErr(OperationType.LIST, 'judges'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'assignments'), limit(600)),
          (snap) => {
            setAssignments(snap.docs.map((d) => mapAssignment(d.id, d.data())));
          },
          onErr(OperationType.LIST, 'assignments'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'evaluations'), limit(600)),
          (snap) => {
            setEvaluations(snap.docs.map((d) => mapEvaluation(d.id, d.data())));
          },
          onErr(OperationType.LIST, 'evaluations'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'), limit(150)),
          (snap) => {
            setAuditLogs(snap.docs.map((d) => mapAuditLog(d.id, d.data())));
          },
          onErr(OperationType.LIST, 'auditLogs'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'admins'), limit(50)),
          (snap) => {
            setAdmins(
              snap.docs.map((d) => {
                const r = d.data();
                return {
                  id: d.id,
                  uid: String(r.uid || d.id),
                  email: String(r.email || ''),
                  name: String(r.name || ''),
                  addedBy: String(r.addedBy || ''),
                  createdAt: toDate(r.createdAt),
                };
              }),
            );
          },
          onErr(OperationType.LIST, 'admins'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(200)),
          (snap) => {
            setUsers(
              snap.docs.map((d) => {
                const r = d.data();
                return {
                  id: d.id,
                  uid: String(r.uid || d.id),
                  email: String(r.email || ''),
                  displayName: String(r.displayName || ''),
                  role: r.role || 'viewer',
                  active: Boolean(r.active),
                  createdAt: toDate(r.createdAt),
                  updatedAt: toDate(r.updatedAt),
                };
              }),
            );
          },
          onErr(OperationType.LIST, 'users'),
        ),
      );
    } else if (ownJudge && ownJudge.active) {
      // Strictly scoped Judge listeners — enforced identically by firestore.rules
      setStudents([]);
      setAdmins([]);
      setUsers([]);

      unsubs.push(
        onSnapshot(
          query(collection(db, 'judges'), where('email', '==', emailLower), limit(1)),
          (snap) => {
            const list = snap.docs.map((d) => mapJudge(d.id, d.data()));
            setJudges(list);
            setOwnJudge(list[0] || null);
          },
          onErr(OperationType.LIST, 'judges'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'projects'),
            where('assignedJudgeEmails', 'array-contains', emailLower),
            limit(100),
          ),
          (snap) => {
            setProjects(
              snap.docs
                .map((d) => mapProject(d.id, d.data()))
                .sort((a, b) => a.code.localeCompare(b.code)),
            );
          },
          onErr(OperationType.LIST, 'projects'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'assignments'), where('judgeEmail', '==', emailLower), limit(150)),
          (snap) => {
            setAssignments(snap.docs.map((d) => mapAssignment(d.id, d.data())));
          },
          onErr(OperationType.LIST, 'assignments'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'evaluations'), where('judgeEmail', '==', emailLower), limit(150)),
          (snap) => {
            setEvaluations(snap.docs.map((d) => mapEvaluation(d.id, d.data())));
          },
          onErr(OperationType.LIST, 'evaluations'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'auditLogs'), where('actorEmail', '==', emailLower), limit(100)),
          (snap) => {
            setAuditLogs(
              snap.docs
                .map((d) => mapAuditLog(d.id, d.data()))
                .sort((a, b) => (b.timestamp?.getTime() || 0) - (a.timestamp?.getTime() || 0)),
            );
          },
          onErr(OperationType.LIST, 'auditLogs'),
        ),
      );
    } else {
      setDataLoading(false);
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, roleResolved, user?.uid, user?.email, user?.emailVerified, isAdmin, ownJudge?.id, ownJudge?.active]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        toast(msg, 'error');
      }
    } finally {
      setSigningIn(false);
    }
  }, [toast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setPreviewJudgeId(null);
    toast('Signed out of PEMS.', 'info');
  }, [toast]);

  const setActivePortal = useCallback(
    (portal: ActivePortal) => {
      if (!isAdmin && portal === 'admin') return;
      setActivePortalState(portal);
    },
    [isAdmin],
  );

  const activeJudge = useMemo(() => {
    if (!isAdmin) return ownJudge;
    if (previewJudgeId) {
      return judges.find((j) => j.id === previewJudgeId) || judges[0] || ownJudge;
    }
    return ownJudge || judges[0] || null;
  }, [isAdmin, ownJudge, previewJudgeId, judges]);

  const activeCriteria = useMemo(
    () => criteria.filter((c) => c.active).sort((a, b) => a.order - b.order),
    [criteria],
  );

  const activeMaxMarks = useMemo(
    () => activeCriteria.reduce((sum, c) => sum + c.maxMarks, 0) || eventConfig.targetMaxMarks || 100,
    [activeCriteria, eventConfig.targetMaxMarks],
  );

  const role: PortalRole = isAdmin ? 'admin' : ownJudge && ownJudge.active ? 'judge' : 'viewer';

  const value = useMemo<PemsContextValue>(
    () => ({
      user,
      authReady: authReady && roleResolved,
      signingIn,
      dataLoading,
      connectionOk,
      quotaExceeded,
      role,
      isAdmin,
      activePortal,
      setActivePortal,
      previewJudgeId,
      setPreviewJudgeId,
      activeJudge,
      ownJudge,
      theme,
      toggleTheme,
      setTheme,
      signInWithGoogle,
      logout,
      toast,
      toasts,
      dismissToast,
      eventConfig,
      announcements,
      criteria,
      activeCriteria,
      activeMaxMarks,
      students,
      judges,
      projects,
      assignments,
      evaluations,
      auditLogs,
      admins,
      users,
      refreshError,
    }),
    [
      user,
      authReady,
      roleResolved,
      signingIn,
      dataLoading,
      connectionOk,
      quotaExceeded,
      role,
      isAdmin,
      activePortal,
      setActivePortal,
      previewJudgeId,
      activeJudge,
      ownJudge,
      theme,
      toggleTheme,
      setTheme,
      signInWithGoogle,
      logout,
      toast,
      toasts,
      dismissToast,
      eventConfig,
      announcements,
      criteria,
      activeCriteria,
      activeMaxMarks,
      students,
      judges,
      projects,
      assignments,
      evaluations,
      auditLogs,
      admins,
      users,
      refreshError,
    ],
  );

  return <PemsContext.Provider value={value}>{children}</PemsContext.Provider>;
}

export function usePems(): PemsContextValue {
  const ctx = useContext(PemsContext);
  if (!ctx) throw new Error('usePems must be used inside PemsProvider');
  return ctx;
}

// ─── Document Mappers ──────────────────────────────────────────────────

function mapProject(id: string, r: Record<string, unknown>): Project {
  return {
    id,
    code: String(r.code || ''),
    title: String(r.title || ''),
    description: String(r.description || ''),
    category: String(r.category || ''),
    department: String(r.department || 'Department of Data Science'),
    cohort: String(r.cohort || ''),
    programme: r.programme === 'B.Sc' ? 'B.Sc' : 'M.Sc',
    academicYear: String(r.academicYear || '2025 – 2026'),
    projectType: r.projectType === 'individual' ? 'individual' : 'team',
    facultyGuide: String(r.facultyGuide || ''),
    panel: String(r.panel || 'Panel A'),
    panelSlot: String(r.panelSlot || ''),
    room: String(r.room || ''),
    repoUrl: String(r.repoUrl || ''),
    deckUrl: String(r.deckUrl || ''),
    status: (r.status as Project['status']) || 'scheduled',
    teamMembers: Array.isArray(r.teamMembers)
      ? r.teamMembers.map((m) => {
          const mm = (m || {}) as Record<string, unknown>;
          return {
            studentId: String(mm.studentId || ''),
            registerNo: String(mm.registerNo || ''),
            name: String(mm.name || ''),
            role: String(mm.role || 'Member'),
          };
        })
      : [],
    assignedJudgeIds: Array.isArray(r.assignedJudgeIds)
      ? r.assignedJudgeIds.map(String)
      : [],
    assignedJudgeEmails: Array.isArray(r.assignedJudgeEmails)
      ? r.assignedJudgeEmails.map((e) => String(e).toLowerCase())
      : [],
    createdAt: toDate(r.createdAt),
    updatedAt: toDate(r.updatedAt),
  };
}

function mapJudge(id: string, r: Record<string, unknown>): Judge {
  return {
    id,
    name: String(r.name || ''),
    initials: String(r.initials || 'EX'),
    email: String(r.email || '').toLowerCase(),
    affiliation:
      r.affiliation === 'External' || r.affiliation === 'Industry'
        ? r.affiliation
        : 'Faculty',
    department: String(r.department || ''),
    designation: String(r.designation || ''),
    specialization: String(r.specialization || ''),
    panel: String(r.panel || 'Panel A'),
    phone: String(r.phone || ''),
    targetLoad: Number(r.targetLoad || 6),
    active: Boolean(r.active),
    linkedUid: String(r.linkedUid || ''),
    createdAt: toDate(r.createdAt),
    updatedAt: toDate(r.updatedAt),
  };
}

function mapAssignment(id: string, r: Record<string, unknown>): Assignment {
  return {
    id,
    projectId: String(r.projectId || ''),
    projectCode: String(r.projectCode || ''),
    projectTitle: String(r.projectTitle || ''),
    programme: r.programme === 'B.Sc' ? 'B.Sc' : 'M.Sc',
    judgeId: String(r.judgeId || ''),
    judgeName: String(r.judgeName || ''),
    judgeEmail: String(r.judgeEmail || '').toLowerCase(),
    panel: String(r.panel || 'Panel A'),
    status: (r.status as Assignment['status']) || 'pending',
    assignedBy: String(r.assignedBy || ''),
    assignedAt: toDate(r.assignedAt),
    updatedAt: toDate(r.updatedAt),
  };
}

function mapEvaluation(id: string, r: Record<string, unknown>): Evaluation {
  const scoresRaw = (r.scores && typeof r.scores === 'object' ? r.scores : {}) as Record<
    string,
    unknown
  >;
  const scores: Record<string, number> = {};
  for (const [k, v] of Object.entries(scoresRaw)) {
    const n = Number(v);
    if (Number.isFinite(n)) scores[k] = n;
  }
  return {
    id,
    assignmentId: String(r.assignmentId || id),
    projectId: String(r.projectId || ''),
    projectCode: String(r.projectCode || ''),
    projectTitle: String(r.projectTitle || ''),
    judgeId: String(r.judgeId || ''),
    judgeName: String(r.judgeName || ''),
    judgeEmail: String(r.judgeEmail || '').toLowerCase(),
    judgeUid: String(r.judgeUid || ''),
    status: (r.status as Evaluation['status']) || 'pending',
    scores,
    totalScore: Number(r.totalScore || 0),
    maxScore: Number(r.maxScore || 100),
    feedback: String(r.feedback || ''),
    strengths: String(r.strengths || ''),
    improvements: String(r.improvements || ''),
    recommendation: (r.recommendation as Evaluation['recommendation']) || '',
    submittedAt: toDate(r.submittedAt),
    reopenedAt: toDate(r.reopenedAt),
    reopenedBy: String(r.reopenedBy || ''),
    reopenedReason: String(r.reopenedReason || ''),
    revisionCount: Number(r.revisionCount || 0),
    createdAt: toDate(r.createdAt),
    updatedAt: toDate(r.updatedAt),
  };
}

function mapAuditLog(id: string, r: Record<string, unknown>): AuditLog {
  return {
    id,
    action: String(r.action || ''),
    entityType: (r.entityType as AuditLog['entityType']) || 'event',
    entityId: String(r.entityId || ''),
    entityLabel: String(r.entityLabel || ''),
    actorEmail: String(r.actorEmail || ''),
    actorName: String(r.actorName || ''),
    actorRole: r.actorRole === 'judge' ? 'judge' : 'admin',
    details: String(r.details || ''),
    timestamp: toDate(r.timestamp),
  };
}
