import {
  ArrowRight,
  Gavel,
  Lock,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { usePems } from '../context/PemsContext';

export function AuthGate() {
  const {
    user,
    authReady,
    signingIn,
    signInWithGoogle,
    logout,
    role,
    ownJudge,
    theme,
    toggleTheme,
  } = usePems();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-light-canvas dark:bg-dark-canvas flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 rounded-[6px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center font-display text-[13px] font-bold">
            LC
          </div>
          <p className="font-mono text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
            Verifying session...
          </p>
        </div>
      </div>
    );
  }

  // Signed in, but email not registered as Admin or active Judge yet
  if (user && role === 'viewer') {
    const isDeactivated = ownJudge && !ownJudge.active;
    return (
      <div className="min-h-screen bg-light-canvas dark:bg-dark-canvas text-light-main-text dark:text-dark-main-text relative flex items-center justify-center p-6">
        <AmbientBackdrop />
        <div className="pems-card relative z-10 max-w-lg w-full p-7 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[6px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center font-display text-[12px] font-bold">
                LC
              </div>
              <span className="font-display text-[14px] font-bold tracking-tight uppercase">
                PEMS · Loyola
              </span>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="w-8 h-8 rounded-[9px] border border-light-border dark:border-dark-border flex items-center justify-center text-light-secondary-text dark:text-dark-secondary-text hover:text-light-main-text dark:hover:text-dark-main-text"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <div className="w-10 h-10 rounded-[9px] bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="font-display text-[22px] font-bold tracking-tight mt-1">
              {isDeactivated ? 'Judge Account Deactivated' : 'Portal Access Pending'}
            </h1>
            <p className="text-[14px] text-light-secondary-text dark:text-dark-secondary-text leading-relaxed">
              {isDeactivated
                ? 'Your examiner account has been temporarily deactivated by the Department Administrator. Please contact the Capstone Event Coordinator to restore evaluation access.'
                : 'Your Google account is signed in, but is not yet linked to an Administrator or Judge record in PEMS. Share the email and UID below with the Department Administrator.'}
            </p>
          </div>

          <div className="p-4 rounded-[9px] bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border space-y-2 text-[13px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-light-secondary-text dark:text-dark-secondary-text">Email</span>
              <span className="font-mono text-[12px] truncate">{user.email}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-light-secondary-text dark:text-dark-secondary-text">User UID</span>
              <span className="font-mono text-[12px] truncate">{user.uid}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="h-11 px-4 rounded-[9px] border border-light-border dark:border-dark-border text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out &amp; Switch Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-canvas dark:bg-dark-canvas text-light-main-text dark:text-dark-main-text relative flex flex-col">
      <AmbientBackdrop />

      {/* Minimal Header */}
      <header className="relative z-10 h-16 px-6 lg:px-10 flex items-center justify-between border-b border-light-border dark:border-dark-border bg-light-canvas/80 dark:bg-dark-canvas/80 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-[6px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center font-display text-[12px] font-bold">
            LC
          </div>
          <span className="font-display text-[14px] font-bold tracking-tight uppercase">
            PEMS · Loyola College
          </span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="h-9 px-3 rounded-[9px] border border-light-border dark:border-dark-border bg-light-surface/80 dark:bg-dark-surface text-[12px] font-medium inline-flex items-center gap-2 hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary transition-colors"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5" />
              <span>Frosted Light</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5" />
              <span>Obsidian Dark</span>
            </>
          )}
        </button>
      </header>

      {/* Main 12-Col Bento Sign-In Layout */}
      <main className="relative z-10 flex-1 max-w-[1200px] w-full mx-auto p-6 lg:p-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Institutional Brief (7 cols) */}
          <section className="lg:col-span-7 pems-card p-8 flex flex-col justify-between gap-8">
            <div className="flex flex-col gap-4">
              <p className="text-[13px] font-medium text-light-secondary-text dark:text-dark-secondary-text">
                Loyola College, Chennai · Department of Data Science
              </p>
              <h1 className="font-display text-[32px] sm:text-[38px] font-bold leading-[1.14] tracking-tight text-balance">
                Project Evaluation Management{' '}
                <span className="text-light-primary dark:text-dark-primary">System</span>
              </h1>
              <p className="text-[15px] text-light-secondary-text dark:text-dark-secondary-text leading-relaxed max-w-xl">
                Centralised platform for M.Sc. and B.Sc. Data Science academic project
                management, examiner allocation, independent rubric scoring, moderation,
                and audited result consolidation.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-6 border-t border-light-border dark:border-dark-border">
              <div className="p-4 rounded-[12px] bg-light-surface-secondary/75 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-light-primary dark:text-dark-primary">
                  <ShieldCheck className="w-4 h-4" />
                  <span className="font-display text-[14px] font-semibold text-light-main-text dark:text-dark-main-text">
                    Admin Command Center
                  </span>
                </div>
                <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text leading-snug">
                  Manage projects, student roster, judge allocation matrix, dynamic rubric
                  builder, live monitoring, analytics, and CSV reports.
                </p>
              </div>
              <div className="p-4 rounded-[12px] bg-light-surface-secondary/75 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-light-accent dark:text-dark-accent">
                  <Gavel className="w-4 h-4" />
                  <span className="font-display text-[14px] font-semibold text-light-main-text dark:text-dark-main-text">
                    Judge Evaluation Portal
                  </span>
                </div>
                <p className="text-[13px] text-light-secondary-text dark:text-dark-secondary-text leading-snug">
                  Strictly isolated examiner workspace for assigned projects, criterion
                  marks validation, draft saving, feedback, and locked submissions.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] font-mono text-light-secondary-text dark:text-dark-secondary-text">
              <span>Academic Year 2025 – 2026</span>
              <span>Independent Scoring Records</span>
              <span>Immutable Audit Trail</span>
            </div>
          </section>

          {/* Right Accent Sign-In Card (5 cols) */}
          <section className="lg:col-span-5 pems-card p-8 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-2">
              <span className="font-mono text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
                Role-Based Access Control
              </span>
              <h2 className="font-display text-[22px] font-bold tracking-tight">
                Sign in to PEMS
              </h2>
              <p className="text-[14px] text-light-secondary-text dark:text-dark-secondary-text">
                Authenticate with your verified Google account. You will be routed
                automatically to the Administrator or Judge portal.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <button
                type="button"
                onClick={signInWithGoogle}
                disabled={signingIn}
                className="w-full h-12 px-5 rounded-[9px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-hover dark:hover:bg-dark-primary-hover font-label text-[14px] font-semibold inline-flex items-center justify-between transition-colors disabled:opacity-60"
              >
                <span className="flex items-center gap-3">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.92 2.29-1.96 2.99v2.48h3.17c1.86-1.71 2.93-4.23 2.93-7.22 0-.64-.06-1.26-.17-1.85z"
                    />
                    <path
                      fill="currentColor"
                      d="M12.17 22c2.65 0 4.88-.88 6.51-2.38l-3.17-2.48c-.88.59-2 .94-3.34.94-2.57 0-4.74-1.73-5.52-4.06H3.38v2.56A9.83 9.83 0 0 0 12.17 22z"
                    />
                    <path
                      fill="currentColor"
                      d="M6.65 14.02a5.9 5.9 0 0 1 0-3.79V7.67H3.38a9.83 9.83 0 0 0 0 8.91l3.27-2.56z"
                    />
                    <path
                      fill="currentColor"
                      d="M12.17 6.17c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 3.22 14.82 2.25 12.17 2.25a9.83 9.83 0 0 0-8.79 5.42l3.27 2.56c.78-2.33 2.95-4.06 5.52-4.06z"
                    />
                  </svg>
                  <span>{signingIn ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="p-4 rounded-[12px] bg-light-surface-secondary/75 dark:bg-dark-surface-secondary border border-light-border dark:border-dark-border space-y-2.5 text-[12px] text-light-secondary-text dark:text-dark-secondary-text">
                <p className="font-semibold text-light-main-text dark:text-dark-main-text">
                  Security enforced at database layer
                </p>
                <p>
                  • Judges can only query projects explicitly assigned to their email.
                </p>
                <p>
                  • Independent evaluations are locked upon final submission and cannot
                  be viewed by other judges.
                </p>
                <p>
                  • Student contact details remain strictly restricted to Administrators.
                </p>
              </div>
            </div>

            <p className="text-[12px] text-light-muted-text dark:text-dark-muted-text">
              Examiners: sign in with the exact email registered by the Department
              Coordinator in the Judge Directory.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}

export function AmbientBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 dark:hidden" aria-hidden="true">
      <div className="absolute -top-32 left-1/4 w-[520px] h-[520px] rounded-full bg-light-primary/10 blur-[110px]" />
      <div className="absolute bottom-0 right-1/6 w-[460px] h-[460px] rounded-full bg-light-accent/10 blur-[110px]" />
    </div>
  );
}
