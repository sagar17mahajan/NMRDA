import React, { useState, useEffect } from 'react';
import { reportsAPI, employeeAPI } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Badge } from '../components/ui/badge';
import { format, subDays } from 'date-fns';
import { 
    BarChart3, 
    Calendar as CalendarIcon, 
    Download,
    FileText,
    TrendingUp,
    Building,
    Clock,
    CheckCircle2,
    PieChart as PieChartIcon,
    Loader2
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
    Cell,
    Legend,
    LineChart,
    Line
} from 'recharts';
import { cn } from '../lib/utils';
import { toast } from 'sonner';

export const Reports = () => {
    const [activeTab, setActiveTab] = useState('summary');
    const [loading, setLoading] = useState(false);
    const [summary, setSummary] = useState(null);
    const [departmentReport, setDepartmentReport] = useState([]);
    const [dateWiseReport, setDateWiseReport] = useState([]);
    const [analytics, setAnalytics] = useState(null);
    const [departments, setDepartments] = useState([]);
    
    // Filters
    const [fromDate, setFromDate] = useState(subDays(new Date(), 30));
    const [toDate, setToDate] = useState(new Date());
    const [selectedDept, setSelectedDept] = useState('all');

    useEffect(() => {
        fetchSummary();
        fetchDepartments();
        fetchAnalytics();
    }, []);

    useEffect(() => {
        if (activeTab === 'department') {
            fetchDepartmentReport();
        } else if (activeTab === 'datewise') {
            fetchDateWiseReport();
        }
    }, [activeTab, fromDate, toDate]);

    const fetchSummary = async () => {
        try {
            const response = await reportsAPI.getSummary();
            setSummary(response.data);
        } catch (error) {
            console.error('Error fetching summary:', error);
        }
    };

    const fetchDepartments = async () => {
        try {
            const response = await employeeAPI.getDepartments();
            setDepartments(response.data.departments || []);
        } catch (error) {
            console.error('Error fetching departments:', error);
        }
    };

    const fetchAnalytics = async () => {
        try {
            const response = await reportsAPI.getAnalytics();
            setAnalytics(response.data);
        } catch (error) {
            console.error('Error fetching analytics:', error);
        }
    };

    const fetchDepartmentReport = async () => {
        setLoading(true);
        try {
            const response = await reportsAPI.getDepartmentWise();
            setDepartmentReport(response.data);
        } catch (error) {
            toast.error('Failed to load department report');
        } finally {
            setLoading(false);
        }
    };

    const fetchDateWiseReport = async () => {
        setLoading(true);
        try {
            const response = await reportsAPI.getDateWise(
                format(fromDate, 'yyyy-MM-dd'),
                format(toDate, 'yyyy-MM-dd')
            );
            setDateWiseReport(response.data);
        } catch (error) {
            toast.error('Failed to load date-wise report');
        } finally {
            setLoading(false);
        }
    };

    const COLORS = ['#F59E0B', '#10B981', '#6366F1', '#EF4444', '#8B5CF6'];

    const summaryCards = [
        { title: 'Total Tasks', value: summary?.total_tasks || 0, icon: FileText, color: 'text-slate-900', bg: 'bg-slate-100' },
        { title: 'Pending', value: summary?.pending_tasks || 0, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-100' },
        { title: 'Completed', value: summary?.completed_tasks || 0, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-100' },
        { title: 'Closed', value: summary?.closed_tasks || 0, icon: CheckCircle2, color: 'text-indigo-600', bg: 'bg-indigo-100' },
    ];

    const exportReport = (type) => {
        let data = [];
        let filename = '';
        
        if (type === 'department') {
            data = departmentReport;
            filename = 'department_report.csv';
        } else if (type === 'datewise') {
            data = dateWiseReport;
            filename = 'datewise_report.csv';
        }
        
        if (data.length === 0) {
            toast.error('No data to export');
            return;
        }
        
        const headers = Object.keys(data[0]).join(',');
        const rows = data.map(row => Object.values(row).join(',')).join('\n');
        const csv = `${headers}\n${rows}`;
        
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        
        toast.success('Report exported');
    };

    return (
        <div className="space-y-6 animate-fade-in" data-testid="reports-page">
            {/* Page header */}
            <div>
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                    <div className="w-10 h-10 bg-purple-500 rounded-lg flex items-center justify-center">
                        <BarChart3 className="w-5 h-5 text-white" />
                    </div>
                    Reports & Analytics
                </h1>
                <p className="text-slate-500 mt-2">Task analytics and performance reports</p>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {summaryCards.map((card, index) => (
                    <Card key={index} className="stat-card">
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 ${card.bg} rounded-lg flex items-center justify-center`}>
                                    <card.icon className={`w-5 h-5 ${card.color}`} />
                                </div>
                                <div>
                                    <p className="text-sm text-slate-500">{card.title}</p>
                                    <p className={`text-2xl font-bold ${card.color}`}>{card.value}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
                <TabsList className="bg-slate-100 p-1">
                    <TabsTrigger value="summary" className="data-[state=active]:bg-white">
                        <TrendingUp className="w-4 h-4 mr-2" />
                        Analytics
                    </TabsTrigger>
                    <TabsTrigger value="department" className="data-[state=active]:bg-white">
                        <Building className="w-4 h-4 mr-2" />
                        Department Wise
                    </TabsTrigger>
                    <TabsTrigger value="datewise" className="data-[state=active]:bg-white">
                        <CalendarIcon className="w-4 h-4 mr-2" />
                        Date Wise
                    </TabsTrigger>
                </TabsList>

                {/* Analytics Tab */}
                <TabsContent value="summary" className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Monthly Trend */}
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-lg flex items-center gap-2">
                                    <TrendingUp className="w-5 h-5 text-amber-500" />
                                    Monthly Task Trend
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="h-72">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={analytics?.monthly_trend || []}>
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
                                            <Line 
                                                type="monotone" 
                                                dataKey="tasks" 
                                                stroke="#0f172a" 
                                                strokeWidth={2}
                                                dot={{ fill: '#0f172a', strokeWidth: 2 }}
                                            />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Status Distribution */}
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-lg flex items-center gap-2">
                                    <PieChartIcon className="w-5 h-5 text-emerald-500" />
                                    Status Distribution
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="h-72">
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
                                                >
                                                    {analytics.status_distribution.map((entry, index) => (
                                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                                    ))}
                                                </Pie>
                                                <Tooltip />
                                                <Legend />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    ) : (
                                        <div className="h-full flex items-center justify-center text-slate-400">
                                            No data available
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* Department Wise Tab */}
                <TabsContent value="department" className="space-y-6">
                    <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between">
                            <CardTitle className="text-lg">Department Performance</CardTitle>
                            <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => exportReport('department')}
                                data-testid="export-dept-btn"
                            >
                                <Download className="w-4 h-4 mr-2" />
                                Export
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {loading ? (
                                <div className="flex items-center justify-center py-12">
                                    <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
                                </div>
                            ) : departmentReport.length > 0 ? (
                                <>
                                    <div className="h-72 mb-6">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart data={departmentReport}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                                <XAxis dataKey="department" tick={{ fontSize: 11 }} stroke="#64748b" />
                                                <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                                                <Tooltip />
                                                <Legend />
                                                <Bar dataKey="pending" fill="#F59E0B" name="Pending" radius={[4, 4, 0, 0]} />
                                                <Bar dataKey="completed" fill="#10B981" name="Completed" radius={[4, 4, 0, 0]} />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="data-table">
                                            <thead>
                                                <tr>
                                                    <th>Department</th>
                                                    <th>Total</th>
                                                    <th>Pending</th>
                                                    <th>Completed</th>
                                                    <th>Completion Rate</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {departmentReport.map((dept, index) => (
                                                    <tr key={index}>
                                                        <td className="font-medium">{dept.department}</td>
                                                        <td>{dept.total}</td>
                                                        <td>
                                                            <Badge className="status-pending">{dept.pending}</Badge>
                                                        </td>
                                                        <td>
                                                            <Badge className="status-completed">{dept.completed}</Badge>
                                                        </td>
                                                        <td>
                                                            <div className="flex items-center gap-2">
                                                                <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                                                                    <div 
                                                                        className="h-full bg-emerald-500 rounded-full"
                                                                        style={{ width: `${dept.total > 0 ? (dept.completed / dept.total * 100) : 0}%` }}
                                                                    />
                                                                </div>
                                                                <span className="text-sm text-slate-600">
                                                                    {dept.total > 0 ? Math.round(dept.completed / dept.total * 100) : 0}%
                                                                </span>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </>
                            ) : (
                                <div className="empty-state py-12">
                                    <Building className="empty-state-icon" />
                                    <p className="text-slate-500">No department data available</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Date Wise Tab */}
                <TabsContent value="datewise" className="space-y-6">
                    {/* Date Filters */}
                    <Card>
                        <CardContent className="py-4">
                            <div className="flex flex-col sm:flex-row gap-4 items-end">
                                <div className="flex-1 space-y-2">
                                    <Label>From Date</Label>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                className={cn(
                                                    "w-full justify-start text-left font-normal",
                                                    !fromDate && "text-muted-foreground"
                                                )}
                                            >
                                                <CalendarIcon className="mr-2 h-4 w-4" />
                                                {fromDate ? format(fromDate, "PPP") : "Select date"}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <Calendar
                                                mode="single"
                                                selected={fromDate}
                                                onSelect={setFromDate}
                                                initialFocus
                                            />
                                        </PopoverContent>
                                    </Popover>
                                </div>
                                <div className="flex-1 space-y-2">
                                    <Label>To Date</Label>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                className={cn(
                                                    "w-full justify-start text-left font-normal",
                                                    !toDate && "text-muted-foreground"
                                                )}
                                            >
                                                <CalendarIcon className="mr-2 h-4 w-4" />
                                                {toDate ? format(toDate, "PPP") : "Select date"}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <Calendar
                                                mode="single"
                                                selected={toDate}
                                                onSelect={setToDate}
                                                initialFocus
                                            />
                                        </PopoverContent>
                                    </Popover>
                                </div>
                                <Button onClick={fetchDateWiseReport} data-testid="apply-date-filter">
                                    Apply Filter
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between">
                            <CardTitle className="text-lg">Date Wise Report</CardTitle>
                            <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => exportReport('datewise')}
                                data-testid="export-date-btn"
                            >
                                <Download className="w-4 h-4 mr-2" />
                                Export
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {loading ? (
                                <div className="flex items-center justify-center py-12">
                                    <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
                                </div>
                            ) : dateWiseReport.length > 0 ? (
                                <>
                                    <div className="h-72 mb-6">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart data={dateWiseReport}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                                <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="#64748b" />
                                                <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                                                <Tooltip />
                                                <Legend />
                                                <Bar dataKey="pending" fill="#F59E0B" name="Pending" radius={[4, 4, 0, 0]} />
                                                <Bar dataKey="completed" fill="#10B981" name="Completed" radius={[4, 4, 0, 0]} />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="data-table">
                                            <thead>
                                                <tr>
                                                    <th>Date</th>
                                                    <th>Total</th>
                                                    <th>Pending</th>
                                                    <th>Completed</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {dateWiseReport.map((row, index) => (
                                                    <tr key={index}>
                                                        <td className="font-mono">{row.date}</td>
                                                        <td>{row.total}</td>
                                                        <td>
                                                            <Badge className="status-pending">{row.pending}</Badge>
                                                        </td>
                                                        <td>
                                                            <Badge className="status-completed">{row.completed}</Badge>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </>
                            ) : (
                                <div className="empty-state py-12">
                                    <CalendarIcon className="empty-state-icon" />
                                    <p className="text-slate-500">No data for selected date range</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
};
