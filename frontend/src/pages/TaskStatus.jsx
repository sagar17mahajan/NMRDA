import React, { useState, useEffect } from 'react';
import { taskAPI, employeeAPI, getFileUrl } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../components/ui/dialog';
import { format } from 'date-fns';
import { 
    CheckSquare, 
    Calendar as CalendarIcon, 
    Search,
    Edit,
    Eye,
    Send,
    X,
    Upload,
    Loader2,
    FileText,
    Download,
    CheckCircle2,
    Clock,
    Filter,
    Trash2
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '../lib/utils';

export const TaskStatus = () => {
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({
        status: '',
        search: ''
    });
    const [selectedTask, setSelectedTask] = useState(null);
    const [editMode, setEditMode] = useState(false);
    const [statusUpdateMode, setStatusUpdateMode] = useState(false);
    const [viewMode, setViewMode] = useState(false);
    const [hods, setHods] = useState([]);
    const [processing, setProcessing] = useState(false);
    
    // Edit form data
    const [editData, setEditData] = useState({});
    
    // Status update data
    const [statusData, setStatusData] = useState({
        status: '',
        completion_date: null,
        completion_attachment: null
    });

    useEffect(() => {
        fetchTasks();
        fetchHODs();
    }, [filters.status]);

    const fetchTasks = async () => {
        try {
            const params = {};
            if (filters.status) params.status = filters.status;
            const response = await taskAPI.getAll(params);
            setTasks(response.data);
        } catch (error) {
            toast.error('Failed to load tasks');
        } finally {
            setLoading(false);
        }
    };

    const fetchHODs = async () => {
        try {
            const response = await employeeAPI.getHODs();
            setHods(response.data);
        } catch (error) {
            console.error('Error fetching HODs:', error);
        }
    };

    const handleEdit = (task) => {
        setSelectedTask(task);
        setEditData({
            assign_date: task.assign_date,
            deadline_date: task.deadline_date,
            subject: task.subject,
            description: task.description,
            hod_id: task.hod_id,
            complaint_by: task.complaint_by
        });
        setEditMode(true);
    };

    const handleView = (task) => {
        setSelectedTask(task);
        setViewMode(true);
    };

    const handleStatusUpdate = (task) => {
        setSelectedTask(task);
        setStatusData({
            status: task.status,
            completion_date: task.completion_date ? new Date(task.completion_date) : new Date(),
            completion_attachment: null
        });
        setStatusUpdateMode(true);
    };

    const saveEdit = async () => {
        setProcessing(true);
        try {
            const formData = new FormData();
            Object.entries(editData).forEach(([key, value]) => {
                if (value) formData.append(key, value);
            });
            
            await taskAPI.update(selectedTask.id, formData);
            toast.success('Task updated successfully');
            setEditMode(false);
            fetchTasks();
        } catch (error) {
            toast.error('Failed to update task');
        } finally {
            setProcessing(false);
        }
    };

    const saveStatus = async () => {
        setProcessing(true);
        try {
            const formData = new FormData();
            formData.append('status', statusData.status);
            
            if (statusData.status === 'Completed') {
                if (statusData.completion_date) {
                    formData.append('completion_date', format(statusData.completion_date, 'yyyy-MM-dd'));
                }
                if (statusData.completion_attachment) {
                    formData.append('completion_attachment', statusData.completion_attachment);
                }
            }
            
            await taskAPI.updateStatus(selectedTask.id, formData);
            toast.success('Status updated successfully');
            setStatusUpdateMode(false);
            fetchTasks();
        } catch (error) {
            toast.error('Failed to update status');
        } finally {
            setProcessing(false);
        }
    };

    const handleCloseTask = async (task) => {
        if (task.status !== 'Completed') {
            toast.error('Task must be completed before closing');
            return;
        }
        
        setProcessing(true);
        try {
            await taskAPI.close(task.id);
            toast.success('Task closed successfully');
            fetchTasks();
        } catch (error) {
            toast.error('Failed to close task');
        } finally {
            setProcessing(false);
        }
    };

    const handleDeleteTask = async (task) => {
        if (!window.confirm(`Are you sure you want to delete task ${task.task_number}?\n\nThis action cannot be undone.`)) {
            return;
        }
        
        setProcessing(true);
        try {
            await taskAPI.delete(task.id);
            toast.success('Task deleted successfully');
            fetchTasks();
        } catch (error) {
            toast.error('Failed to delete task');
        } finally {
            setProcessing(false);
        }
    };

    const handleSendReminder = async (task) => {
        try {
            await taskAPI.sendReminder(task.id);
            toast.success('Reminder SMS sent (MOCKED)');
        } catch (error) {
            toast.error(error.response?.data?.detail || 'Failed to send reminder');
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'Pending':
                return <Badge className="status-pending"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
            case 'Completed':
                return <Badge className="status-completed"><CheckCircle2 className="w-3 h-3 mr-1" />Completed</Badge>;
            case 'Closed':
                return <Badge className="status-closed"><CheckCircle2 className="w-3 h-3 mr-1" />Closed</Badge>;
            default:
                return <Badge variant="outline">{status}</Badge>;
        }
    };

    const filteredTasks = tasks.filter(task => {
        if (filters.search) {
            const search = filters.search.toLowerCase();
            return task.task_number.toLowerCase().includes(search) ||
                   task.subject.toLowerCase().includes(search) ||
                   task.hod_name.toLowerCase().includes(search) ||
                   task.complaint_by?.toLowerCase().includes(search);
        }
        return true;
    });

    return (
        <div className="space-y-6 animate-fade-in" data-testid="task-status-page">
            {/* Page header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                        <div className="w-10 h-10 bg-emerald-500 rounded-lg flex items-center justify-center">
                            <CheckSquare className="w-5 h-5 text-white" />
                        </div>
                        Task Status
                    </h1>
                    <p className="text-slate-500 mt-2">View and manage assigned tasks</p>
                </div>
            </div>

            {/* Filters */}
            <Card>
                <CardContent className="py-4">
                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="flex-1 relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input
                                placeholder="Search by task no, subject, HOD..."
                                value={filters.search}
                                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                                className="pl-10"
                                data-testid="search-input"
                            />
                        </div>
                        <Select
                            value={filters.status}
                            onValueChange={(value) => setFilters({ ...filters, status: value === 'all' ? '' : value })}
                        >
                            <SelectTrigger className="w-full sm:w-48" data-testid="status-filter">
                                <Filter className="w-4 h-4 mr-2" />
                                <SelectValue placeholder="Filter by status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="Pending">Pending</SelectItem>
                                <SelectItem value="Completed">Completed</SelectItem>
                                <SelectItem value="Closed">Closed</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            {/* Tasks Table */}
            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg">
                        Assigned Tasks ({filteredTasks.length})
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <div className="spinner w-8 h-8" />
                        </div>
                    ) : filteredTasks.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Task No.</th>
                                        <th>Subject</th>
                                        <th>HOD</th>
                                        <th>Complainant</th>
                                        <th>Deadline</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredTasks.map((task) => (
                                        <tr key={task.id} className="table-row-hover">
                                            <td className="font-mono text-sm">{task.task_number}</td>
                                            <td className="max-w-xs truncate">{task.subject}</td>
                                            <td>{task.hod_name}</td>
                                            <td>{task.complaint_by || '-'}</td>
                                            <td>{task.deadline_date}</td>
                                            <td>{getStatusBadge(task.status)}</td>
                                            <td>
                                                <div className="flex items-center gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleView(task)}
                                                        className="h-8 w-8"
                                                        data-testid={`view-task-${task.id}`}
                                                    >
                                                        <Eye className="w-4 h-4" />
                                                    </Button>
                                                    {task.status !== 'Closed' && (
                                                        <>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() => handleEdit(task)}
                                                                className="h-8 w-8"
                                                                data-testid={`edit-task-${task.id}`}
                                                            >
                                                                <Edit className="w-4 h-4" />
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() => handleStatusUpdate(task)}
                                                                className="h-8 w-8 text-amber-600"
                                                                data-testid={`status-task-${task.id}`}
                                                            >
                                                                <CheckSquare className="w-4 h-4" />
                                                            </Button>
                                                        </>
                                                    )}
                                                    {task.status === 'Pending' && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleSendReminder(task)}
                                                            className="h-8 w-8 text-blue-600"
                                                            data-testid={`reminder-task-${task.id}`}
                                                        >
                                                            <Send className="w-4 h-4" />
                                                        </Button>
                                                    )}
                                                    {task.status === 'Completed' && (
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => handleCloseTask(task)}
                                                            className="text-indigo-600"
                                                            data-testid={`close-task-${task.id}`}
                                                        >
                                                            Close Task
                                                        </Button>
                                                    )}
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleDeleteTask(task)}
                                                        className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                                                        data-testid={`delete-task-${task.id}`}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="empty-state py-12">
                            <CheckSquare className="empty-state-icon" />
                            <p className="text-slate-500">No tasks found</p>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* View Task Dialog */}
            <Dialog open={viewMode} onOpenChange={setViewMode}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Task Details - {selectedTask?.task_number}</DialogTitle>
                    </DialogHeader>
                    {selectedTask && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <Label className="text-slate-500">Subject</Label>
                                    <p className="font-medium">{selectedTask.subject}</p>
                                </div>
                                <div>
                                    <Label className="text-slate-500">Status</Label>
                                    <div className="mt-1">{getStatusBadge(selectedTask.status)}</div>
                                </div>
                                <div>
                                    <Label className="text-slate-500">Assign Date</Label>
                                    <p>{selectedTask.assign_date}</p>
                                </div>
                                <div>
                                    <Label className="text-slate-500">Deadline</Label>
                                    <p>{selectedTask.deadline_date}</p>
                                </div>
                                <div>
                                    <Label className="text-slate-500">HOD</Label>
                                    <p>{selectedTask.hod_name}</p>
                                </div>
                                <div>
                                    <Label className="text-slate-500">Complainant</Label>
                                    <p>{selectedTask.complaint_by || '-'}</p>
                                </div>
                            </div>
                            <div>
                                <Label className="text-slate-500">Description</Label>
                                <p className="mt-1 text-sm bg-slate-50 p-3 rounded-lg">
                                    {selectedTask.description || 'No description provided'}
                                </p>
                            </div>
                            {selectedTask.attachment_path && (
                                <div>
                                    <Label className="text-slate-500">Attachment</Label>
                                    <a 
                                        href={getFileUrl(selectedTask.attachment_path)} 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-2 text-blue-600 hover:underline mt-1"
                                    >
                                        <Download className="w-4 h-4" />
                                        {selectedTask.attachment_filename || 'Download'}
                                    </a>
                                </div>
                            )}
                            {selectedTask.status === 'Completed' && selectedTask.completion_attachment_path && (
                                <div>
                                    <Label className="text-slate-500">Completion Document</Label>
                                    <a 
                                        href={getFileUrl(selectedTask.completion_attachment_path)} 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-2 text-emerald-600 hover:underline mt-1"
                                    >
                                        <Download className="w-4 h-4" />
                                        {selectedTask.completion_attachment_filename || 'Download'}
                                    </a>
                                </div>
                            )}
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Edit Task Dialog */}
            <Dialog open={editMode} onOpenChange={setEditMode}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Edit Task - {selectedTask?.task_number}</DialogTitle>
                        <DialogDescription>Update task details</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Assign Date</Label>
                                <Input
                                    type="date"
                                    value={editData.assign_date}
                                    onChange={(e) => setEditData({ ...editData, assign_date: e.target.value })}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Deadline Date</Label>
                                <Input
                                    type="date"
                                    value={editData.deadline_date}
                                    onChange={(e) => setEditData({ ...editData, deadline_date: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>Subject</Label>
                            <Input
                                value={editData.subject}
                                onChange={(e) => setEditData({ ...editData, subject: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Description</Label>
                            <Textarea
                                value={editData.description}
                                onChange={(e) => setEditData({ ...editData, description: e.target.value })}
                                rows={3}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>HOD</Label>
                            <Select
                                value={editData.hod_id}
                                onValueChange={(value) => setEditData({ ...editData, hod_id: value })}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {hods.map((hod) => (
                                        <SelectItem key={hod.id} value={hod.id}>
                                            {hod.name} - {hod.department}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Complaint By</Label>
                            <Input
                                value={editData.complaint_by}
                                onChange={(e) => setEditData({ ...editData, complaint_by: e.target.value })}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setEditMode(false)}>Cancel</Button>
                        <Button onClick={saveEdit} disabled={processing}>
                            {processing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                            Save Changes
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Status Update Dialog */}
            <Dialog open={statusUpdateMode} onOpenChange={setStatusUpdateMode}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Update Status - {selectedTask?.task_number}</DialogTitle>
                        <DialogDescription>Change task status and add completion details</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label>Status</Label>
                            <Select
                                value={statusData.status}
                                onValueChange={(value) => setStatusData({ ...statusData, status: value })}
                            >
                                <SelectTrigger data-testid="status-select">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Pending">Pending</SelectItem>
                                    <SelectItem value="Completed">Completed</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        
                        {statusData.status === 'Completed' && (
                            <>
                                <div className="space-y-2">
                                    <Label>Completion Date</Label>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                className={cn(
                                                    "w-full justify-start text-left font-normal",
                                                    !statusData.completion_date && "text-muted-foreground"
                                                )}
                                            >
                                                <CalendarIcon className="mr-2 h-4 w-4" />
                                                {statusData.completion_date ? format(statusData.completion_date, "PPP") : "Select date"}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <Calendar
                                                mode="single"
                                                selected={statusData.completion_date}
                                                onSelect={(date) => setStatusData({ ...statusData, completion_date: date })}
                                                initialFocus
                                            />
                                        </PopoverContent>
                                    </Popover>
                                </div>
                                <div className="space-y-2">
                                    <Label>Completion Document</Label>
                                    <div className="border-2 border-dashed rounded-lg p-4">
                                        <input
                                            type="file"
                                            id="completion_attachment"
                                            onChange={(e) => setStatusData({ ...statusData, completion_attachment: e.target.files[0] })}
                                            className="hidden"
                                        />
                                        <label htmlFor="completion_attachment" className="flex flex-col items-center cursor-pointer">
                                            <Upload className="w-6 h-6 text-slate-400 mb-2" />
                                            <span className="text-sm text-slate-600">
                                                {statusData.completion_attachment ? statusData.completion_attachment.name : 'Upload completion document'}
                                            </span>
                                        </label>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setStatusUpdateMode(false)}>Cancel</Button>
                        <Button onClick={saveStatus} disabled={processing} className="bg-emerald-500 hover:bg-emerald-600">
                            {processing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                            Update Status
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};
