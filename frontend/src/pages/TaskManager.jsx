import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { taskAPI, employeeAPI } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { format } from 'date-fns';
import { 
    ClipboardList, 
    Calendar as CalendarIcon, 
    Upload, 
    Loader2, 
    CheckCircle2,
    User,
    FileText,
    Send
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '../lib/utils';

export const TaskManager = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [hods, setHods] = useState([]);
    const [formData, setFormData] = useState({
        assign_date: new Date(),
        deadline_date: null,
        subject: '',
        description: '',
        hod_id: '',
        complaint_by: '',
        attachment: null
    });

    useEffect(() => {
        fetchHODs();
    }, []);

    const fetchHODs = async () => {
        try {
            const response = await employeeAPI.getHODs();
            setHods(response.data);
        } catch (error) {
            console.error('Error fetching HODs:', error);
            toast.error('Failed to load HODs');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.subject || !formData.hod_id || !formData.deadline_date) {
            toast.error('Please fill all required fields');
            return;
        }

        setLoading(true);
        try {
            const submitData = new FormData();
            submitData.append('assign_date', format(formData.assign_date, 'yyyy-MM-dd'));
            submitData.append('deadline_date', format(formData.deadline_date, 'yyyy-MM-dd'));
            submitData.append('subject', formData.subject);
            submitData.append('description', formData.description);
            submitData.append('hod_id', formData.hod_id);
            submitData.append('complaint_by', formData.complaint_by);
            
            if (formData.attachment) {
                submitData.append('attachment', formData.attachment);
            }

            await taskAPI.create(submitData);
            toast.success('Task created and assigned successfully! SMS notification sent (MOCKED)');
            navigate('/tasks/status');
        } catch (error) {
            toast.error(error.response?.data?.detail || 'Failed to create task');
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setFormData({ ...formData, attachment: file });
        }
    };

    return (
        <div className="max-w-3xl mx-auto space-y-6 animate-fade-in" data-testid="task-manager-page">
            {/* Page header */}
            <div>
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                    <div className="w-10 h-10 bg-amber-500 rounded-lg flex items-center justify-center">
                        <ClipboardList className="w-5 h-5 text-white" />
                    </div>
                    Task Manager
                </h1>
                <p className="text-slate-500 mt-2">Assign new tasks to department heads</p>
            </div>

            <Card className="shadow-lg">
                <CardHeader>
                    <CardTitle>Create New Task</CardTitle>
                    <CardDescription>
                        Fill in the details below. SMS notification will be sent to the assigned HOD.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Date fields */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Assign Date */}
                            <div className="space-y-2">
                                <Label className="flex items-center gap-2">
                                    <CalendarIcon className="w-4 h-4 text-slate-400" />
                                    Task Assign Date
                                </Label>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button
                                            variant="outline"
                                            className={cn(
                                                "w-full justify-start text-left font-normal h-11",
                                                !formData.assign_date && "text-muted-foreground"
                                            )}
                                            data-testid="assign-date-btn"
                                        >
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {formData.assign_date ? format(formData.assign_date, "PPP") : "Select date"}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="start">
                                        <Calendar
                                            mode="single"
                                            selected={formData.assign_date}
                                            onSelect={(date) => setFormData({ ...formData, assign_date: date })}
                                            initialFocus
                                        />
                                    </PopoverContent>
                                </Popover>
                            </div>

                            {/* Deadline Date */}
                            <div className="space-y-2">
                                <Label className="flex items-center gap-2">
                                    <CalendarIcon className="w-4 h-4 text-amber-500" />
                                    Deadline Date <span className="text-destructive">*</span>
                                </Label>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button
                                            variant="outline"
                                            className={cn(
                                                "w-full justify-start text-left font-normal h-11",
                                                !formData.deadline_date && "text-muted-foreground"
                                            )}
                                            data-testid="deadline-date-btn"
                                        >
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {formData.deadline_date ? format(formData.deadline_date, "PPP") : "Select deadline"}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="start">
                                        <Calendar
                                            mode="single"
                                            selected={formData.deadline_date}
                                            onSelect={(date) => setFormData({ ...formData, deadline_date: date })}
                                            initialFocus
                                        />
                                    </PopoverContent>
                                </Popover>
                            </div>
                        </div>

                        {/* Subject */}
                        <div className="space-y-2">
                            <Label htmlFor="subject" className="flex items-center gap-2">
                                <FileText className="w-4 h-4 text-slate-400" />
                                Subject <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="subject"
                                placeholder="Enter task subject"
                                value={formData.subject}
                                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                                className="h-11 input-focus"
                                data-testid="subject-input"
                            />
                        </div>

                        {/* Description */}
                        <div className="space-y-2">
                            <Label htmlFor="description">Task Description</Label>
                            <Textarea
                                id="description"
                                placeholder="Enter detailed task description..."
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                rows={4}
                                className="resize-none input-focus"
                                data-testid="description-input"
                            />
                        </div>

                        {/* HOD Selection */}
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2">
                                <User className="w-4 h-4 text-slate-400" />
                                Select Head of Department <span className="text-destructive">*</span>
                            </Label>
                            <Select
                                value={formData.hod_id}
                                onValueChange={(value) => setFormData({ ...formData, hod_id: value })}
                            >
                                <SelectTrigger className="h-11" data-testid="hod-select">
                                    <SelectValue placeholder="Select HOD" />
                                </SelectTrigger>
                                <SelectContent>
                                    {hods.length > 0 ? (
                                        hods.map((hod) => (
                                            <SelectItem key={hod.id} value={hod.id}>
                                                {hod.name} - {hod.department}
                                            </SelectItem>
                                        ))
                                    ) : (
                                        <SelectItem value="none" disabled>
                                            No HODs available. Add staff first.
                                        </SelectItem>
                                    )}
                                </SelectContent>
                            </Select>
                            {hods.length === 0 && (
                                <p className="text-xs text-amber-600">
                                    Please add staff members with HOD designation first.
                                </p>
                            )}
                        </div>

                        {/* Complaint By */}
                        <div className="space-y-2">
                            <Label htmlFor="complaint_by" className="flex items-center gap-2">
                                <User className="w-4 h-4 text-slate-400" />
                                Complaint By
                            </Label>
                            <Input
                                id="complaint_by"
                                placeholder="Enter complainant name"
                                value={formData.complaint_by}
                                onChange={(e) => setFormData({ ...formData, complaint_by: e.target.value })}
                                className="h-11 input-focus"
                                data-testid="complaint-by-input"
                            />
                        </div>

                        {/* Attachment */}
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2">
                                <Upload className="w-4 h-4 text-slate-400" />
                                Attachment
                            </Label>
                            <div className="border-2 border-dashed border-slate-200 rounded-lg p-4 hover:border-slate-300 transition-colors">
                                <input
                                    type="file"
                                    id="attachment"
                                    onChange={handleFileChange}
                                    className="hidden"
                                    data-testid="attachment-input"
                                />
                                <label 
                                    htmlFor="attachment" 
                                    className="flex flex-col items-center cursor-pointer"
                                >
                                    <Upload className="w-8 h-8 text-slate-400 mb-2" />
                                    <span className="text-sm text-slate-600">
                                        {formData.attachment ? formData.attachment.name : 'Click to upload document'}
                                    </span>
                                    <span className="text-xs text-slate-400 mt-1">
                                        PDF, DOC, JPG up to 10MB
                                    </span>
                                </label>
                            </div>
                        </div>

                        {/* Submit button */}
                        <div className="flex justify-end gap-3 pt-4 border-t">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => navigate('/dashboard')}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                className="bg-amber-500 hover:bg-amber-600 text-white btn-active"
                                disabled={loading}
                                data-testid="submit-task-btn"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                        Creating...
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-4 h-4 mr-2" />
                                        Submit & Notify HOD
                                    </>
                                )}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>

            {/* SMS Info */}
            <Card className="bg-slate-50 border-slate-200">
                <CardContent className="py-4">
                    <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 text-amber-500 mt-0.5" />
                        <div className="text-sm">
                            <p className="font-medium text-slate-700">SMS Notification</p>
                            <p className="text-slate-500 mt-1">
                                Upon submission, an SMS will be sent to the assigned HOD with task details and attachment link.
                                Daily reminder SMS will be sent until task completion.
                            </p>
                            <p className="text-amber-600 mt-1 font-medium">
                                Note: SMS is currently MOCKED - will be integrated later.
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};
