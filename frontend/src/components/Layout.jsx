import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
    LayoutDashboard, 
    ClipboardList, 
    CheckSquare, 
    Users, 
    BarChart3, 
    LogOut, 
    Menu, 
    X,
    Building2
} from 'lucide-react';
import { Button } from './ui/button';

const navItems = [
    { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { path: '/tasks/new', icon: ClipboardList, label: 'Task Manager' },
    { path: '/tasks/status', icon: CheckSquare, label: 'Task Status' },
    { path: '/staff', icon: Users, label: 'Staff Management' },
    { path: '/reports', icon: BarChart3, label: 'Reports' },
];

export const Layout = ({ children }) => {
    const { admin, logout } = useAuth();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-slate-50 flex" data-testid="main-layout">
            {/* Mobile sidebar overlay */}
            {sidebarOpen && (
                <div 
                    className="fixed inset-0 bg-black/50 z-30 lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside 
                className={`fixed lg:static inset-y-0 left-0 z-40 w-64 sidebar transform transition-transform duration-300 lg:translate-x-0 ${
                    sidebarOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
                data-testid="sidebar"
            >
                {/* Noise texture overlay */}
                <div className="absolute inset-0 sidebar-texture pointer-events-none" />
                
                <div className="relative h-full flex flex-col">
                    {/* Logo */}
                    <div className="p-6 border-b border-white/10">
                        <div className="flex items-center gap-3">
                            <img 
                                src="https://customer-assets.emergentagent.com/job_pmrda-compliance/artifacts/uwee05hg_PMRDA%20Logo%20transperant%20bg.png" 
                                alt="PMRDA Logo" 
                                className="w-10 h-10 object-contain"
                            />
                            <div>
                                <h1 className="text-lg font-bold text-white tracking-tight">PMRDA</h1>
                                <p className="text-xs text-slate-400">Task Reference System</p>
                            </div>
                        </div>
                    </div>

                    {/* Navigation */}
                    <nav className="flex-1 p-4 space-y-1">
                        {navItems.map((item) => (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                onClick={() => setSidebarOpen(false)}
                                className={({ isActive }) => 
                                    `sidebar-item ${isActive ? 'active' : ''}`
                                }
                                data-testid={`nav-${item.label.toLowerCase().replace(' ', '-')}`}
                            >
                                <item.icon className="w-5 h-5" />
                                <span className="font-medium">{item.label}</span>
                            </NavLink>
                        ))}
                    </nav>

                    {/* Admin info & logout */}
                    <div className="p-4 border-t border-white/10">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center">
                                    <span className="text-sm font-medium text-white">
                                        {admin?.name?.charAt(0) || 'A'}
                                    </span>
                                </div>
                                <div>
                                    <p className="text-sm font-medium text-white">{admin?.name || 'Admin'}</p>
                                    <p className="text-xs text-slate-400">Administrator</p>
                                </div>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={handleLogout}
                                className="text-slate-400 hover:text-white hover:bg-white/10"
                                data-testid="logout-btn"
                            >
                                <LogOut className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main content */}
            <div className="flex-1 flex flex-col min-h-screen">
                {/* Top header */}
                <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 px-4 lg:px-6 py-4 sticky top-0 z-20">
                    <div className="flex items-center justify-between">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setSidebarOpen(true)}
                            className="lg:hidden"
                            data-testid="mobile-menu-btn"
                        >
                            <Menu className="w-5 h-5" />
                        </Button>
                        
                        <div className="hidden lg:flex items-center gap-2 text-sm text-slate-500">
                            <span>Pune Metropolitan Region Development Authority</span>
                        </div>
                        
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-400 font-mono">
                                {new Date().toLocaleDateString('en-IN', { 
                                    weekday: 'short', 
                                    year: 'numeric', 
                                    month: 'short', 
                                    day: 'numeric' 
                                })}
                            </span>
                        </div>
                    </div>
                </header>

                {/* Page content */}
                <main className="flex-1 p-4 lg:p-6">
                    {children}
                </main>
            </div>
        </div>
    );
};
