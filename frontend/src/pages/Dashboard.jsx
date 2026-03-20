import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { reportsAPI, taskAPI } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { 
    ClipboardList, 
    Clock, 
    CheckCircle2, 
    Users, 
    TrendingUp,
    ArrowRight,
    Calendar,
    AlertCircle
} from 'lucide-react';
import { 
    BarChart, 
    Bar, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell
} from 'recharts';

export const Dashboard = () => {
    const [summary, setSummary] = useState(null);
    const [analytics, setAnalytics] = useState(null);
    const [recentTasks, setRecentTasks] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        try {
            const [summaryRes, analyticsRes, tasksRes] = await Promise.all([
                reportsAPI.getSummary(),
                reportsAPI.getAnalytics(),
                taskAPI.getAll({ status: 'Pending' })
            ]);
            setSummary(summaryRes.data);
            setAnalytics(analyticsRes.data);
            setRecentTasks(tasksRes.data.slice(0, 5));
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
        } finally {
            setLoading(false);
        }
    };

    const statCards = [
        { 
            title: 'Total Tasks', 
            value: summary?.total_tasks || 0, 
            icon: ClipboardList, 
            color: 'bg-slate-900',
            textColor: 'text-slate-900'
        },
        { 
            title: 'Pending Tasks', 
            value: summary?.pending_tasks || 0, 
            icon: Clock, 
            color: 'bg-amber-500',
            textColor: 'text-amber-600'
        },
        { 
            title: 'Completed', 
            value: (summary?.completed_tasks || 0) + (summary?.closed_tasks || 0), 
            icon: CheckCircle2, 
            color: 'bg-emerald-500',
            textColor: 'text-emerald-600'
        },
        { 
            title: 'Total Staff', 
            value: summary?.total_employees || 0, 
            icon: Users, 
            color: 'bg-indigo-500',
            textColor: 'text-indigo-600'
        },
    ];

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Pending':
                return <Badge className="status-pending">Pending</Badge>;
            case 'Completed':
                return <Badge className="status-completed">Completed</Badge>;
            case 'Closed':
                return <Badge className="status-closed">Closed</Badge>;
            default:
                return <Badge variant="outline">{status}</Badge>;
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="spinner w-8 h-8" />
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-fade-in" data-testid="dashboard-page">
            {/* Page header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
                    <p className="text-slate-500 mt-1">Overview of task management system</p>
                </div>
                <Link to="/tasks/new">
                    <Button className="bg-amber-500 hover:bg-amber-600 text-white btn-active" data-testid="create-task-btn">
                        <ClipboardList className="w-4 h-4 mr-2" />
                        Create New Task
                    </Button>
                </Link>
            </div>

            {/* Stat cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {statCards.map((stat, index) => (
                    <Card key={index} className="stat-card card-hover" data-testid={`stat-${stat.title.toLowerCase().replace(' ', '-')}`}>
                        <CardContent className="p-6">
                            <div className="flex items-start justify-between">
                                <div>
                                    <p className="text-sm font-medium text-slate-500">{stat.title}</p>
                                    <p className={`text-3xl font-bold mt-2 ${stat.textColor}`}>
                                        {stat.value}
                                    </p>
                                </div>
                                <div className={`stat-card-icon ${stat.color}`}>
                                    <stat.icon className="w-6 h-6 text-white" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Charts section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Monthly Trend */}
                <Card className="card-hover">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <TrendingUp className="w-5 h-5 text-amber-500" />
                            Monthly Task Trend
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={analytics?.monthly_trend || []}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#64748b" />
                                    <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                                    <Tooltip 
                                        contentStyle={{ 
                                            backgroundColor: '#fff', 
                                            border: '1px solid #e2e8f0',
                                            borderRadius: '8px'
                                        }} 
                                    />
                                    <Bar dataKey="tasks" fill="#0f172a" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>

                {/* Status Distribution */}
                <Card className="card-hover">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                            Status Distribution
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="h-64 flex items-center justify-center">
                            {analytics?.status_distribution?.some(s => s.value > 0) ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={analytics.status_distribution}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={60}
                                            outerRadius={100}
                                            paddingAngle={2}
                                            dataKey="value"
                                            label={({ name, value }) => `${name}: ${value}`}
                                        >
                                            {analytics.status_distribution.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="text-center text-slate-400">
                                    <AlertCircle className="w-12 h-12 mx-auto mb-2 opacity-50" />
                                    <p>No tasks created yet</p>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Recent pending tasks */}
            <Card className="card-hover">
                <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Clock className="w-5 h-5 text-amber-500" />
                            Recent Pending Tasks
                        </CardTitle>
                        <Link to="/tasks/status">
                            <Button variant="ghost" size="sm" className="text-slate-500 hover:text-slate-900">
                                View All <ArrowRight className="w-4 h-4 ml-1" />
                            </Button>
                        </Link>
                    </div>
                </CardHeader>
                <CardContent>
                    {recentTasks.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Task No.</th>
                                        <th>Subject</th>
                                        <th>HOD</th>
                                        <th>Deadline</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recentTasks.map((task) => (
                                        <tr key={task.id} className="table-row-hover">
                                            <td className="font-mono text-sm">{task.task_number}</td>
                                            <td className="max-w-xs truncate">{task.subject}</td>
                                            <td>{task.hod_name}</td>
                                            <td className="flex items-center gap-1">
                                                <Calendar className="w-3 h-3 text-slate-400" />
                                                {task.deadline_date}
                                            </td>
                                            <td>{getStatusBadge(task.status)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="empty-state py-8">
                            <CheckCircle2 className="empty-state-icon" />
                            <p className="text-slate-500">No pending tasks</p>
                            <Link to="/tasks/new" className="mt-3">
                                <Button variant="outline" size="sm">Create First Task</Button>
                            </Link>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
};
