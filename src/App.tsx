import { useCallback, useEffect, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { CommandPalette } from './components/CommandPalette';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AdminShell } from './components/admin/AdminShell';
import { AllocationWorkspace } from './components/admin/AllocationWorkspace';
import {
  AccessManagementView,
  CriteriaBuilderView,
  EventConfigView,
  GeneralSettingsView,
} from './components/admin/ConfigAndAccessModule';
import { EventOverviewView } from './components/admin/EventOverviewView';
import { MonitoringModule } from './components/admin/MonitoringModule';
import {
  JudgeDirectoryView,
  StudentDirectoryView,
} from './components/admin/PeopleModules';
import {
  ProjectDetailsView,
  ProjectDirectoryView,
  ProjectFormView,
} from './components/admin/ProjectsModule';
import {
  AnalyticsView,
  ReportsExportsView,
  ResultsDashboardView,
} from './components/admin/ResultsAndReportsModule';
import {
  JudgeDashboardView,
  JudgeEvaluationWorkspace,
  JudgeHistoryView,
  JudgeProfileView,
  JudgeProjectDetailsView,
  JudgeProjectsView,
  JudgeSubmittedView,
} from './components/judge/JudgePortalViews';
import { JudgeShell } from './components/judge/JudgeShell';
import { ToastContainer } from './components/ui/Primitives';
import { PemsProvider, usePems } from './context/PemsContext';
import type { AdminRoute, JudgeRoute } from './types/pems';

function PemsRouter() {
  const {
    user,
    authReady,
    role,
    isAdmin,
    activePortal,
    setActivePortal,
    setPreviewJudgeId,
    projects,
    toasts,
    dismissToast,
  } = usePems();

  const [adminRoute, setAdminRoute] = useState<AdminRoute>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);

  const [judgeRoute, setJudgeRoute] = useState<JudgeRoute>('judge-dashboard');
  const [judgeProjectId, setJudgeProjectId] = useState<string | null>(null);

  const [commandOpen, setCommandOpen] = useState(false);

  // Global Ctrl+K / Cmd+K Command Palette & Escape shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      } else if (e.key === 'Escape' && commandOpen) {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandOpen]);

  const handleOpenProject = useCallback((projectId: string) => {
    setSelectedProjectId(projectId);
    setAdminRoute('project-details');
  }, []);

  const handleNewProject = useCallback(() => {
    setEditingProjectId(null);
    setAdminRoute('project-form');
  }, []);

  const handleEditProject = useCallback((projectId: string) => {
    setEditingProjectId(projectId);
    setAdminRoute('project-form');
  }, []);

  const handlePreviewJudge = useCallback(
    (judgeId?: string) => {
      if (judgeId) setPreviewJudgeId(judgeId);
      setJudgeRoute('judge-dashboard');
      setActivePortal('judge');
    },
    [setActivePortal, setPreviewJudgeId],
  );

  const handleOpenJudgeProject = useCallback((projectId: string, evaluate = false) => {
    setJudgeProjectId(projectId);
    setJudgeRoute(evaluate ? 'judge-evaluate' : 'judge-project-details');
  }, []);

  if (!authReady || !user || role === 'viewer') {
    return (
      <>
        <AuthGate />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const activeAdminProjectCode =
    adminRoute === 'project-details'
      ? projects.find((p) => p.id === selectedProjectId)?.code
      : adminRoute === 'project-form'
        ? editingProjectId
          ? projects.find((p) => p.id === editingProjectId)?.code
          : 'New'
        : undefined;

  const activeJudgeProjectCode =
    judgeRoute === 'judge-project-details' || judgeRoute === 'judge-evaluate'
      ? projects.find((p) => p.id === judgeProjectId)?.code
      : undefined;

  return (
    <>
      {isAdmin && activePortal === 'admin' ? (
        <AdminShell
          route={adminRoute}
          onNavigate={setAdminRoute}
          onNewProject={handleNewProject}
          onOpenCommand={() => setCommandOpen(true)}
          onPreviewJudge={handlePreviewJudge}
          breadcrumbExtra={activeAdminProjectCode}
        >
          {adminRoute === 'dashboard' && (
            <AdminDashboard
              onNavigate={setAdminRoute}
              onNewProject={handleNewProject}
              onOpenProject={handleOpenProject}
              onPreviewJudge={(jid) => handlePreviewJudge(jid)}
            />
          )}
          {adminRoute === 'event-overview' && (
            <EventOverviewView onNavigate={setAdminRoute} />
          )}
          {adminRoute === 'projects' && (
            <ProjectDirectoryView
              onOpenProject={handleOpenProject}
              onNewProject={handleNewProject}
              onEditProject={handleEditProject}
              onNavigate={setAdminRoute}
            />
          )}
          {adminRoute === 'project-details' && (
            <ProjectDetailsView
              projectId={selectedProjectId}
              onBack={() => setAdminRoute('projects')}
              onEdit={handleEditProject}
              onNavigate={setAdminRoute}
            />
          )}
          {adminRoute === 'project-form' && (
            <ProjectFormView
              projectId={editingProjectId}
              onCancel={() =>
                setAdminRoute(editingProjectId ? 'project-details' : 'projects')
              }
              onSaved={(savedId) => {
                setSelectedProjectId(savedId);
                setAdminRoute('project-details');
              }}
            />
          )}
          {adminRoute === 'students' && (
            <StudentDirectoryView onOpenProject={handleOpenProject} />
          )}
          {adminRoute === 'judges' && (
            <JudgeDirectoryView
              onPreviewJudge={(jid) => handlePreviewJudge(jid)}
              onOpenProject={handleOpenProject}
            />
          )}
          {adminRoute === 'allocation' && (
            <AllocationWorkspace onOpenProject={handleOpenProject} />
          )}
          {adminRoute === 'monitoring' && (
            <MonitoringModule onOpenProject={handleOpenProject} />
          )}
          {adminRoute === 'results' && (
            <ResultsDashboardView onOpenProject={handleOpenProject} />
          )}
          {adminRoute === 'analytics' && (
            <AnalyticsView onOpenProject={handleOpenProject} />
          )}
          {adminRoute === 'reports' && <ReportsExportsView />}
          {adminRoute === 'criteria' && <CriteriaBuilderView />}
          {adminRoute === 'event-config' && <EventConfigView />}
          {adminRoute === 'access' && <AccessManagementView />}
          {adminRoute === 'settings' && <GeneralSettingsView />}
        </AdminShell>
      ) : (
        <JudgeShell
          route={judgeRoute}
          onNavigate={setJudgeRoute}
          onOpenCommand={() => setCommandOpen(true)}
          onReturnAdmin={() => setActivePortal('admin')}
          breadcrumbExtra={activeJudgeProjectCode}
        >
          {judgeRoute === 'judge-dashboard' && (
            <JudgeDashboardView
              onNavigate={setJudgeRoute}
              onOpenProject={handleOpenJudgeProject}
            />
          )}
          {judgeRoute === 'judge-projects' && (
            <JudgeProjectsView onOpenProject={handleOpenJudgeProject} />
          )}
          {judgeRoute === 'judge-project-details' && (
            <JudgeProjectDetailsView
              projectId={judgeProjectId}
              onBack={() => setJudgeRoute('judge-projects')}
              onEvaluate={(pid) => handleOpenJudgeProject(pid, true)}
            />
          )}
          {judgeRoute === 'judge-evaluate' && (
            <JudgeEvaluationWorkspace
              projectId={judgeProjectId}
              onBack={() => setJudgeRoute('judge-project-details')}
              onSubmitted={() => setJudgeRoute('judge-submitted')}
            />
          )}
          {judgeRoute === 'judge-submitted' && (
            <JudgeSubmittedView onOpenProject={handleOpenJudgeProject} />
          )}
          {judgeRoute === 'judge-history' && <JudgeHistoryView />}
          {judgeRoute === 'judge-profile' && <JudgeProfileView />}
        </JudgeShell>
      )}

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onAdminNavigate={setAdminRoute}
        onJudgeNavigate={setJudgeRoute}
        onOpenProject={handleOpenProject}
        onOpenJudgeProject={handleOpenJudgeProject}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PemsProvider>
        <PemsRouter />
      </PemsProvider>
    </ErrorBoundary>
  );
}
