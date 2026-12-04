import { Routes, Route, Navigate, useLocation, Link } from 'react-router-dom';
import { lazy, Suspense, useState, useEffect, useRef, type ReactNode } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ThemeToggle from './components/ThemeToggle';
import Login from './pages/Login';
import SignUp from './pages/SignUp';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import DiscoverClassmates from './pages/DiscoverClassmates';
import Courses from './pages/Courses';
import CourseDetail from './pages/CourseDetail';
import AdminAcademic from './pages/AdminAcademic';
import AdminAiProvider from './pages/AdminAiProvider';
import ReportQueue from './pages/ReportQueue';
import AdminUsers from './pages/AdminUsers';
import AuditLog from './pages/AuditLog';
import StudyGroups from './pages/StudyGroups';
import Schools from './pages/Schools';
import Sessions from './pages/Sessions';
import Profile from './pages/Profile';
import GroupDetail from './pages/GroupDetail';
import GroupChat from './pages/GroupChat';
import DirectMessages from './pages/DirectMessages';
import GroupAdminDashboard from './pages/GroupAdminDashboard';
import Resources from './pages/Resources';
import Library from './pages/Library';
import LearningHub from './pages/LearningHub';
import ResourceDetail from './pages/ResourceDetail';
import About from './pages/About';
import Contact from './pages/Contact';
import InstallApp from './pages/InstallApp';
import StudyLinkAI from './pages/StudyLinkAI';
import NotificationCenter from './pages/NotificationCenter';
import ErrorBoundary from './components/ErrorBoundary';
import './App.css';
import './workspace.css';
import { getStoredUser } from './lib/session';

const CardGallery = import.meta.env.DEV
  ? lazy(() => import('./pages/CardGallery'))
  : null;

type ProtectedRouteProps = {
  children: ReactNode;
  allowedRoles?: string[];
};

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

declare global {
  interface Window {
    studylinkInstallPrompt?: InstallPromptEvent;
  }
}

function ProtectedRoute({ children, allowedRoles = ['student', 'moderator'] }: ProtectedRouteProps) {
  const user = getStoredUser();
  const location = useLocation();
  if (!user) return <Navigate to={location.pathname.startsWith('/admin/') ? '/admin/login' : '/login'} replace />;
  if (!allowedRoles.includes(user.role || 'student')) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function getMobilePageTitle(pathname: string) {
  if (pathname.startsWith('/courses/')) return 'Course Hub';
  if (pathname.startsWith('/groups/')) return 'Study Groups';
  if (pathname.startsWith('/group-admin')) return 'Group administration';
  if (pathname.startsWith('/dashboard')) return 'Dashboard';
  if (pathname.startsWith('/discover-classmates')) return 'Discover classmates';
  if (pathname.startsWith('/activity')) return 'Activity Stream';
  if (pathname.startsWith('/messages')) return 'Messages';
  if (pathname.startsWith('/schools')) return 'Schools';
  if (pathname.startsWith('/courses')) return 'Courses';
  if (pathname.startsWith('/sessions')) return 'Sessions';
  if (pathname.startsWith('/learning')) return 'Learning Hub';
  if (pathname.startsWith('/resources')) return 'Learning Hub';
  if (pathname.startsWith('/library')) return 'Learning Hub';
  if (pathname.startsWith('/profile')) return 'Profile';
  if (pathname.startsWith('/ask-ai')) return 'StudyLink AI';
  if (pathname.startsWith('/admin/reports')) return 'Report Queue';
  if (pathname.startsWith('/admin/ai-provider')) return 'AI Service';
  if (pathname.startsWith('/admin/academic')) return 'Academic Setup';
  if (pathname.startsWith('/admin/users')) return 'User Administration';
  if (pathname.startsWith('/admin/audit')) return 'Audit Log';
  return 'StudyLink';
}

function App() {
  const location = useLocation();
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!getStoredUser());
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' ? window.innerWidth <= 1080 : false);
  const [isDesktopSidebarVisible, setIsDesktopSidebarVisible] = useState(true);
  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const mobileNavDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const captureInstallPrompt = (event: Event) => {
      event.preventDefault();
      window.studylinkInstallPrompt = event as InstallPromptEvent;
      window.dispatchEvent(new Event('studylink-install-available'));
    };
    const clearInstallPrompt = () => {
      window.studylinkInstallPrompt = undefined;
    };
    window.addEventListener('beforeinstallprompt', captureInstallPrompt);
    window.addEventListener('appinstalled', clearInstallPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', captureInstallPrompt);
      window.removeEventListener('appinstalled', clearInstallPrompt);
    };
  }, []);

  useEffect(() => {
    setIsAuthenticated(!!getStoredUser());
  }, [location.pathname]);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 1080);
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (isMobile) {
      setIsDesktopSidebarVisible(true);
      setIsDesktopSidebarCollapsed(false);
    }
  }, [isMobile]);

  useEffect(() => {
    const dialog = mobileNavDialogRef.current;
    if (!dialog) return;
    if (isAuthenticated && isMobile && isMobileNavOpen && !dialog.open) {
      dialog.showModal();
    } else if (dialog.open && (!isAuthenticated || !isMobile || !isMobileNavOpen)) {
      dialog.close();
    }
  }, [isAuthenticated, isMobile, isMobileNavOpen]);

  const currentUser = getStoredUser();
  const mobileNavLinks = currentUser?.role === 'admin'
    ? [
      { label: 'Overview', path: '/dashboard', icon: '\u2302' },
      { label: 'Setup', path: '/admin/academic', icon: '\u2699' },
      { label: 'Users', path: '/admin/users', icon: '\u{1F465}' },
      { label: 'Reports', path: '/admin/reports', icon: '\u2691' },
    ]
    : currentUser?.role === 'moderator'
      ? [
        { label: 'Home', path: '/dashboard', icon: '\u2302' },
        { label: 'Groups', path: '/groups', icon: '\u{1F465}' },
        { label: 'Sessions', path: '/sessions', icon: '\u{1F5D3}' },
        { label: 'Reports', path: '/admin/reports', icon: '\u2691' },
      ]
      : [
        { label: 'Home', path: '/dashboard', icon: '\u2302' },
        { label: 'Groups', path: '/groups', icon: '\u{1F465}' },
        { label: 'Sessions', path: '/sessions', icon: '\u{1F5D3}' },
        { label: 'Learn', path: '/learning?view=library', icon: '\u{1F4DA}' },
      ];
  const authenticatedHome = '/dashboard';
  const showDesktopSidebar = isAuthenticated && !isMobile && isDesktopSidebarVisible;
  const showDesktopTopbar = isAuthenticated && !isMobile && (!isDesktopSidebarVisible || isDesktopSidebarCollapsed);

  return (
    <div className={`app-shell ${isAuthenticated ? 'authenticated-shell' : 'public-shell'}`}>
      {!isAuthenticated ? <Header /> : null}
      {showDesktopSidebar ? (
        <Sidebar
          collapsed={isDesktopSidebarCollapsed}
          onCollapseChange={setIsDesktopSidebarCollapsed}
          onNavigate={() => setIsDesktopSidebarVisible(false)}
        />
      ) : null}
      {isAuthenticated && isMobile ? (
        <>
          <header className="mobile-auth-header">
            <button
              type="button"
              className="app-topbar-menu"
              aria-label={isMobileNavOpen ? 'Close navigation' : 'Open navigation'}
              aria-controls="mobile-navigation-dialog"
              aria-expanded={isMobileNavOpen}
              onClick={() => setIsMobileNavOpen((open) => !open)}
            >
              <span aria-hidden="true">{isMobileNavOpen ? '\u2715' : '\u2630'}</span>
            </button>
            <div className="mobile-auth-header-copy">
              <p className="mobile-auth-kicker">StudyLink Workspace</p>
              <strong>{getMobilePageTitle(location.pathname)}</strong>
            </div>
            <ThemeToggle />
            <Link to="/profile" className="mobile-auth-profile-link">
              {currentUser?.name ? currentUser.name.split(' ')[0] : 'Profile'}
            </Link>
          </header>
          <nav className="mobile-auth-nav" aria-label="Primary navigation">
            <div className="mobile-auth-nav-links">
              {mobileNavLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={location.pathname === '/learning' && link.path.startsWith('/learning')
                    ? 'mobile-auth-nav-link active'
                    : location.pathname === link.path || `${location.pathname}${location.search}` === link.path
                      ? 'mobile-auth-nav-link active'
                      : 'mobile-auth-nav-link'}
                >
                  <span aria-hidden="true" className="mobile-auth-nav-icon">{link.icon}</span>
                  <span className="mobile-auth-nav-label">{link.label}</span>
                </Link>
              ))}
            </div>
          </nav>
        </>
      ) : null}
      {isAuthenticated && isMobile ? (
        <dialog
          ref={mobileNavDialogRef}
          id="mobile-navigation-dialog"
          className="mobile-navigation-dialog"
          onClose={() => setIsMobileNavOpen(false)}
          onCancel={(event) => {
            event.preventDefault();
            setIsMobileNavOpen(false);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              setIsMobileNavOpen(false);
            }
          }}
        >
          <button
            type="button"
            className="mobile-navigation-dialog-backdrop"
            aria-label="Close navigation"
            onClick={() => setIsMobileNavOpen(false)}
          />
          <div className="mobile-navigation-dialog-panel">
            <div className="mobile-navigation-dialog-header">
              <span>StudyLink navigation</span>
              <button type="button" onClick={() => setIsMobileNavOpen(false)}>Close</button>
            </div>
            <Sidebar onNavigate={() => setIsMobileNavOpen(false)} />
          </div>
        </dialog>
      ) : null}
      {showDesktopTopbar ? (
        <header className="app-topbar">
          <button
            type="button"
            className="app-topbar-menu"
            aria-label="Open sidebar"
            aria-controls="app-navigation"
            onClick={() => {
              setIsDesktopSidebarVisible(true);
              setIsDesktopSidebarCollapsed(false);
            }}
          >
            <span aria-hidden="true">{'\u2630'}</span>
          </button>
          <div className="app-topbar-title">
            <p>StudyLink Workspace</p>
            <strong>{getMobilePageTitle(location.pathname)}</strong>
          </div>
          <ThemeToggle />
        </header>
      ) : null}
      <main className={isAuthenticated ? `app-content ${showDesktopSidebar ? '' : 'app-content-wide'} ${showDesktopTopbar ? 'app-content-toolbar' : ''}`.trim() : 'app-content public-content'}>
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={isAuthenticated ? <Navigate to={authenticatedHome} replace /> : <Home />} />

            <Route path="/login" element={isAuthenticated ? <Navigate to={authenticatedHome} replace /> : <Login onAuthSuccess={() => setIsAuthenticated(true)} />} />
            <Route path="/admin/login" element={isAuthenticated ? <Navigate to={authenticatedHome} replace /> : <Login portal="admin" onAuthSuccess={() => setIsAuthenticated(true)} />} />
            <Route path="/signup" element={isAuthenticated ? <Navigate to={authenticatedHome} replace /> : <SignUp onAuthSuccess={() => setIsAuthenticated(true)} />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/install" element={<InstallApp />} />
            <Route
              path="/dev/cards"
              element={CardGallery
                ? <Suspense fallback={null}><CardGallery /></Suspense>
                : <Navigate to="/" replace />}
            />

            <Route path="/dashboard" element={<ProtectedRoute allowedRoles={['admin', 'moderator', 'student']}><Dashboard /></ProtectedRoute>} />
            <Route path="/messages" element={<ProtectedRoute><NotificationCenter /></ProtectedRoute>} />
            <Route path="/messages/direct/:studentId" element={<ProtectedRoute><DirectMessages /></ProtectedRoute>} />
            <Route
              path="/activity"
              element={<ProtectedRoute><Navigate to={currentUser?.role === 'admin' ? '/admin/audit' : '/messages'} replace /></ProtectedRoute>}
            />
            <Route path="/schools" element={<ProtectedRoute><Schools /></ProtectedRoute>} />
            <Route path="/courses" element={<ProtectedRoute><Courses /></ProtectedRoute>} />
            <Route path="/courses/:id" element={<ProtectedRoute><CourseDetail /></ProtectedRoute>} />
            <Route path="/discover-classmates" element={<ProtectedRoute><DiscoverClassmates /></ProtectedRoute>} />
            <Route path="/ask-ai" element={<ProtectedRoute><StudyLinkAI /></ProtectedRoute>} />
            <Route path="/admin/academic" element={<ProtectedRoute allowedRoles={['admin']}><AdminAcademic /></ProtectedRoute>} />
            <Route path="/admin/ai-provider" element={<ProtectedRoute allowedRoles={['admin']}><AdminAiProvider /></ProtectedRoute>} />
            <Route path="/admin/users" element={<ProtectedRoute allowedRoles={['admin']}><AdminUsers /></ProtectedRoute>} />
            <Route path="/admin/audit" element={<ProtectedRoute allowedRoles={['admin']}><AuditLog /></ProtectedRoute>} />
            <Route path="/admin/reports" element={<ProtectedRoute allowedRoles={['admin', 'moderator']}><ReportQueue /></ProtectedRoute>} />
            <Route path="/groups" element={<ProtectedRoute><StudyGroups /></ProtectedRoute>} />
            <Route path="/groups/new" element={<ProtectedRoute><StudyGroups initialShowForm /></ProtectedRoute>} />
            <Route path="/groups/:id/chat" element={<ProtectedRoute><GroupChat /></ProtectedRoute>} />
            <Route path="/groups/:id" element={<ProtectedRoute><GroupDetail /></ProtectedRoute>} />
            <Route path="/group-admin" element={<ProtectedRoute><GroupAdminDashboard /></ProtectedRoute>} />
            <Route path="/sessions" element={<ProtectedRoute><Sessions /></ProtectedRoute>} />
            <Route path="/learning" element={<ProtectedRoute><LearningHub /></ProtectedRoute>} />
            <Route path="/resources" element={<ProtectedRoute><Resources /></ProtectedRoute>} />
            <Route path="/library" element={<ProtectedRoute><Library /></ProtectedRoute>} />
            <Route path="/resources/:id" element={<ProtectedRoute><ResourceDetail /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute allowedRoles={['student', 'moderator', 'admin']}><Profile /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to={isAuthenticated ? authenticatedHome : '/'} replace />} />
          </Routes>
        </ErrorBoundary>
      </main>
    </div>
  );
}

export default App;
