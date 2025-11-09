import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect, createContext, Suspense, lazy } from 'react'
import './App.css'
import './theme-root.css' // Import root theme CSS
import { getCurrentDomain } from './config/urls'
import ErrorBoundary from './components/ErrorBoundary'
import { useAuth } from './hooks/useAuth'
import { UserProvider } from './context/UserContext'
import Dashboard from './components/Dashboard'

// Lazy load components with proper error handling
const Login = lazy(() => import('./components/Login'))
const Register = lazy(() => import('./components/Register'))
const Welcome = lazy(() => import('./components/Welcome'))
const UserProfile = lazy(() => import('./components/UserProfile'))
const AuthDebugger = lazy(() => import('./components/AuthDebugger'))

export const AuthContext = createContext(null)

function App() {
  // Use our custom auth hook for better state management
  const { isAuthenticated, userRole, authUser, userData, login, logout } = useAuth()

  // Apply saved theme on app load
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    document.body.setAttribute('data-theme', savedTheme);
  }, []);

  const isLocalhost = window.location.hostname === 'localhost'
  
  // Subdomain redirections are now handled by the useAuth hook
  
  const isRootDomain = () => {
    const host = window.location.hostname
    return host === 'localhost' || (!host.startsWith('sa.') && !host.startsWith('admin.') && !host.startsWith('staff.'))
  }

  // Login and logout are now handled by the useAuth hook

  const getDashboardComponent = () => {
    if (isAuthenticated && userRole) {
      return <Dashboard />
    }
    return <Navigate to="/login" replace />
  }

  // Loading component for Suspense fallback
  const LoadingComponent = () => (
    <div style={{ 
      display: 'flex', 
      justifyContent: 'center', 
      alignItems: 'center', 
      height: '100vh' 
    }}>
      <div style={{ textAlign: 'center' }}>
        <h2>Loading...</h2>
        <p>Please wait while we set up your experience.</p>
      </div>
    </div>
  );

  // User data, auth state, and auth user object are now handled by the useAuth hook
  
  // Remove detailed user role logging for security
  console.log('App - Authentication state:', isAuthenticated ? 'Authenticated' : 'Not authenticated');

  return (
    <AuthContext.Provider value={{ 
      isAuthenticated, 
      login, 
      logout, 
      userRole, 
      authUser,
      userData
    }}>
      <UserProvider>
        <ErrorBoundary>
          <Router future={{ 
            v7_startTransition: true,
            v7_relativeSplatPath: true
          }}>
            <Suspense fallback={<LoadingComponent />}>
            <Routes>
              <Route 
                path="/login" 
                element={
                  !isAuthenticated ? (
                    <Login allowedRole={getCurrentDomain()} />
                  ) : (
                    <Navigate to="/dashboard" replace />
                  )
                } 
              />
              <Route 
                path="/register" 
                element={
                  !isAuthenticated ? (
                    getCurrentDomain() === 'super_admin' ? (
                      <Navigate to="/login" replace />
                    ) : (
                      <Register allowedRole={getCurrentDomain()} />
                    )
                  ) : (
                    <Navigate to="/dashboard" replace />
                  )
                } 
              />
              <Route 
                path="/dashboard" 
                element={
                  isAuthenticated ? (
                    getDashboardComponent()
                  ) : (
                    <Navigate to="/login" replace />
                  )
                } 
              />
              <Route 
                path="/dashboard/:route/*" 
                element={
                  isAuthenticated ? (
                    getDashboardComponent()
                  ) : (
                    <Navigate to="/login" replace />
                  )
                } 
              />
              <Route 
                path="/profile" 
                element={
                  isAuthenticated ? (
                    <UserProfile />
                  ) : (
                    <Navigate to="/login" replace />
                  )
                } 
              />
              <Route 
                path="/debug" 
                element={<AuthDebugger />} 
              />
              <Route 
                path="/" 
                element={
                  isLocalhost ? <Welcome /> : (
                    <Navigate to={isAuthenticated ? "/dashboard" : "/login"} replace />
                  )
                } 
              />
              <Route 
                path="*" 
                element={
                  <Navigate to={isAuthenticated ? "/dashboard" : "/login"} replace />
                } 
              />
            </Routes>
          </Suspense>
          </Router>
        </ErrorBoundary>
      </UserProvider>
    </AuthContext.Provider>
  )
}

export default App