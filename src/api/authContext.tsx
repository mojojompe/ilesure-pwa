import React, { createContext, useContext, useEffect } from 'react';
import { useAuthStore } from '../stores/authStore';
import { useNavigate, useLocation } from 'react-router-dom';
import { customAlert } from '../stores/alertStore';
import { takeReturnTo } from '../utils/returnTo';

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading, clearAuth, user } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const logout = () => {
    clearAuth();
    navigate('/auth/choice');
  };

  useEffect(() => {
    // SECURITY-FIX (P-H3): the previous exact-match allowlist missed real logged-out
    // routes (/onboarding, /auth/choice, /auth/role, /auth/school,
    // /auth/forgot-password, /auth/otp) and listed non-existent ones
    // (/verify-otp, /reset-password), bouncing legitimate onboarding/registration/OTP/
    // forgot-password users to /login. Use prefix matching aligned with App.tsx routes.
    const path = location.pathname;
    const isPublicRoute =
      path === '/' ||
      path === '/login' ||
      path === '/register' ||
      path === '/onboarding' ||
      path.startsWith('/auth');
    // Shared listing links open for signed-out visitors as a read-only preview. Not part of
    // isPublicRoute: a signed-in renter on these pages must stay on them, not go to /discover.
    const isSharedListing =
      path.startsWith('/listing/') || path.startsWith('/l/') ||
      path.startsWith('/agent/') || path.startsWith('/a/');
    // After a password change or reset (see utils/signOutToLogin): clear this device's
    // session only once /login is on screen. Clearing it on the settings page instead lets
    // ProtectedRoute see a signed-out user first and send them to /auth/choice.
    if (path === '/login' && (location.state as any)?.signOut) {
      // Drop the flag straight away: it stays on this history entry otherwise, and would sign
      // them out again the moment they sign back in on this same page.
      navigate('/login', { replace: true, state: null });
      if (isAuthenticated) clearAuth();
      return;
    }
    if (!isLoading) {
      if (!isAuthenticated && isSharedListing) return;
      if (!isAuthenticated && !isPublicRoute) {
        navigate('/auth/choice', { replace: true });
      } else if (isAuthenticated && isPublicRoute && user) {
        // DECISION (P-M2): the role read here comes from client-controlled storage and
        // is used ONLY to pick which UI shell to render (and to keep non-renter roles
        // out of the PWA). It is NOT an authorization boundary, the backend enforces
        // role/permission on every route and endpoint. A tampered local role can change
        // the UI but cannot grant access to protected data.
        // Only allow student and individual to access PWA routes
        if (user.role === 'student' || user.role === 'individual') {
          // Back to the shared listing they tapped Sign in / Sign up on, if any.
          navigate(takeReturnTo() || '/discover', { replace: true });
        } else {
          // If a company/agent logged in on the PWA somehow, boot them out
          logout();
          customAlert('Agents and Companies must use the Web Portal.', 'Access Denied', 'error');
        }
      }
    }
  }, [isAuthenticated, isLoading, location.pathname, navigate, user]);

  return (
    <AuthContext.Provider value={{ isAuthenticated, isLoading, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
