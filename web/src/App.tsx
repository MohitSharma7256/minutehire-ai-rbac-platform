import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './features/auth/LoginPage';
import { InvitationSignupPage, SignupPage } from './features/auth/SignupPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SwaggerPage } from './pages/SwaggerPage';
import { ChatWorkspace } from './features/chat/ChatWorkspace';
import { AdminDashboardPage } from './features/admin/AdminDashboardPage';
import { AdminLogsPage } from './features/admin/AdminLogsPage';
import { AdminLogDetailPage } from './features/admin/AdminLogDetailPage';
import { AdminPeoplePage } from './features/admin/AdminPeoplePage';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { useSession } from './providers/session';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function HomeRedirect() {
  const { user, isLoading } = useSession();
  if (isLoading) return null;
  if (!user) return <LandingPage />;
  return <Navigate to={user.role === 'ADMIN' ? '/admin' : user.role === 'TEACHER' ? '/teacher' : '/student'} replace />;
}

export function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/signup/invitation" element={<InvitationSignupPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />

        <Route
          path="/student"
          element={
            <ProtectedRoute role="STUDENT">
              <ChatWorkspace mode="STUDENT" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher"
          element={
            <ProtectedRoute role="TEACHER">
              <ChatWorkspace mode="TEACHER" />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <ProtectedRoute role="ADMIN">
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/assistant"
          element={
            <ProtectedRoute role="ADMIN">
              <ChatWorkspace mode="ADMIN" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/people"
          element={
            <ProtectedRoute role="ADMIN">
              <AdminPeoplePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/logs"
          element={
            <ProtectedRoute role="ADMIN">
              <AdminLogsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/logs/:id"
          element={
            <ProtectedRoute role="ADMIN">
              <AdminLogDetailPage />
            </ProtectedRoute>
          }
        />

        <Route path="/swagger" element={<SwaggerPage />} />
        <Route path="/forbidden" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
