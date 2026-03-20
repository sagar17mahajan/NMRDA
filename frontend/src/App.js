import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { TaskManager } from './pages/TaskManager';
import { TaskStatus } from './pages/TaskStatus';
import { StaffManagement } from './pages/StaffManagement';
import { Reports } from './pages/Reports';
import { Toaster } from './components/ui/sonner';
import './App.css';

// Protected Route wrapper
const ProtectedRoute = ({ children }) => {
    const { admin, loading } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="spinner w-10 h-10 border-4" />
            </div>
        );
    }

    if (!admin) {
        return <Navigate to="/login" replace />;
    }

    return <Layout>{children}</Layout>;
};

// Public Route wrapper (redirects to dashboard if logged in)
const PublicRoute = ({ children }) => {
    const { admin, loading } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="spinner w-10 h-10 border-4" />
            </div>
        );
    }

    if (admin) {
        return <Navigate to="/dashboard" replace />;
    }

    return children;
};

function AppRoutes() {
    return (
        <Routes>
            {/* Public routes */}
            <Route
                path="/login"
                element={
                    <PublicRoute>
                        <Login />
                    </PublicRoute>
                }
            />

            {/* Protected routes */}
            <Route
                path="/dashboard"
                element={
                    <ProtectedRoute>
                        <Dashboard />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/tasks/new"
                element={
                    <ProtectedRoute>
                        <TaskManager />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/tasks/status"
                element={
                    <ProtectedRoute>
                        <TaskStatus />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/staff"
                element={
                    <ProtectedRoute>
                        <StaffManagement />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/reports"
                element={
                    <ProtectedRoute>
                        <Reports />
                    </ProtectedRoute>
                }
            />

            {/* Default redirect */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
    );
}

function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <AppRoutes />
                <Toaster position="top-right" richColors />
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;
