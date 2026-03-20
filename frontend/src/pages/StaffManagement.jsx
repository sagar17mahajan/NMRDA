import React, { useState, useEffect, useRef } from 'react';
import { employeeAPI } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Checkbox } from '../components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { 
    Users, 
    Plus, 
    Edit, 
    Trash2, 
    Search,
    Upload,
    Loader2,
    Phone,
    Building,
    UserCheck,
    Download,
    FileSpreadsheet,
    FileUp,
    Table
} from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

export const StaffManagement = () => {
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [showAddDialog, setShowAddDialog] = useState(false);
    const [showEditDialog, setShowEditDialog] = useState(false);
    const [showBulkDialog, setShowBulkDialog] = useState(false);
    const [selectedEmployee, setSelectedEmployee] = useState(null);
    const [processing, setProcessing] = useState(false);
    
    const [formData, setFormData] = useState({
        name: '',
        designation: '',
        department: '',
        mobile_number: '',
        is_hod: false
    });

    const [bulkData, setBulkData] = useState('');
    const [uploadedFile, setUploadedFile] = useState(null);
    const [parsedEmployees, setParsedEmployees] = useState([]);
    const [importTab, setImportTab] = useState('file');
    const fileInputRef = useRef(null);

    useEffect(() => {
        fetchEmployees();
    }, []);

    const fetchEmployees = async () => {
        try {
            const response = await employeeAPI.getAll();
            setEmployees(response.data);
        } catch (error) {
            toast.error('Failed to load employees');
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            designation: '',
            department: '',
            mobile_number: '',
            is_hod: false
        });
    };

    const handleAdd = async () => {
        if (!formData.name || !formData.designation || !formData.department || !formData.mobile_number) {
            toast.error('Please fill all required fields');
            return;
        }

        setProcessing(true);
        try {
            await employeeAPI.create(formData);
            toast.success('Employee added successfully');
            setShowAddDialog(false);
            resetForm();
            fetchEmployees();
        } catch (error) {
            toast.error('Failed to add employee');
        } finally {
            setProcessing(false);
        }
    };

    const handleEdit = (employee) => {
        setSelectedEmployee(employee);
        setFormData({
            name: employee.name,
            designation: employee.designation,
            department: employee.department,
            mobile_number: employee.mobile_number,
            is_hod: employee.is_hod
        });
        setShowEditDialog(true);
    };

    const saveEdit = async () => {
        setProcessing(true);
        try {
            await employeeAPI.update(selectedEmployee.id, formData);
            toast.success('Employee updated successfully');
            setShowEditDialog(false);
            resetForm();
            fetchEmployees();
        } catch (error) {
            toast.error('Failed to update employee');
        } finally {
            setProcessing(false);
        }
    };

    const handleDelete = async (employee) => {
        if (!window.confirm(`Delete ${employee.name}?`)) return;
        
        try {
            await employeeAPI.delete(employee.id);
            toast.success('Employee deleted');
            fetchEmployees();
        } catch (error) {
            toast.error('Failed to delete employee');
        }
    };

    const handleBulkCreate = async () => {
        try {
            let employeesToCreate = [];
            
            if (importTab === 'file' && parsedEmployees.length > 0) {
                employeesToCreate = parsedEmployees;
            } else if (importTab === 'paste' && bulkData.trim()) {
                const lines = bulkData.trim().split('\n').filter(line => line.trim());
                employeesToCreate = lines.map(line => {
                    const parts = line.split(',').map(p => p.trim());
                    if (parts.length < 4) {
                        throw new Error('Invalid format');
                    }
                    return {
                        name: parts[0],
                        designation: parts[1],
                        department: parts[2],
                        mobile_number: parts[3],
                        is_hod: parts[4]?.toLowerCase() === 'yes' || parts[4]?.toLowerCase() === 'true'
                    };
                });
            }

            if (employeesToCreate.length === 0) {
                toast.error('No valid data provided');
                return;
            }

            setProcessing(true);
            const response = await employeeAPI.createBulk(employeesToCreate);
            toast.success(`${response.data.created} employees created successfully`);
            setShowBulkDialog(false);
            setBulkData('');
            setUploadedFile(null);
            setParsedEmployees([]);
            fetchEmployees();
        } catch (error) {
            toast.error('Invalid format. Please check your data.');
        } finally {
            setProcessing(false);
        }
    };

    const handleFileUpload = (event) => {
        const file = event.target.files[0];
        if (!file) return;

        const validTypes = [
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-excel',
            'text/csv'
        ];
        
        if (!validTypes.includes(file.type) && !file.name.match(/\.(xlsx|xls|csv)$/i)) {
            toast.error('Please upload an Excel (.xlsx, .xls) or CSV file');
            return;
        }

        setUploadedFile(file);
        parseExcelFile(file);
    };

    const parseExcelFile = (file) => {
        const reader = new FileReader();
        
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const sheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[sheetName];
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
                
                // Skip header row and parse data
                const employees = [];
                for (let i = 1; i < jsonData.length; i++) {
                    const row = jsonData[i];
                    if (row && row.length >= 4 && row[0]) {
                        employees.push({
                            name: String(row[0] || '').trim(),
                            designation: String(row[1] || '').trim(),
                            department: String(row[2] || '').trim(),
                            mobile_number: String(row[3] || '').trim(),
                            is_hod: String(row[4] || '').toLowerCase() === 'yes' || 
                                    String(row[4] || '').toLowerCase() === 'true'
                        });
                    }
                }
                
                if (employees.length === 0) {
                    toast.error('No valid employee data found in file');
                    return;
                }
                
                setParsedEmployees(employees);
                toast.success(`Found ${employees.length} employees in file`);
            } catch (error) {
                console.error('Error parsing file:', error);
                toast.error('Error parsing file. Please check the format.');
            }
        };
        
        reader.onerror = () => {
            toast.error('Error reading file');
        };
        
        reader.readAsArrayBuffer(file);
    };

    const downloadExcelTemplate = () => {
        const templateData = [
            ['Name', 'Designation', 'Department', 'Mobile Number', 'Is HOD (yes/no)'],
            ['John Doe', 'Chief Engineer', 'Engineering', '9876543210', 'yes'],
            ['Jane Smith', 'Assistant Engineer', 'Engineering', '9876543211', 'no'],
            ['Rahul Kumar', 'Town Planner', 'Planning', '9876543212', 'yes']
        ];
        
        const ws = XLSX.utils.aoa_to_sheet(templateData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Employees');
        
        // Set column widths
        ws['!cols'] = [
            { wch: 20 }, // Name
            { wch: 20 }, // Designation
            { wch: 15 }, // Department
            { wch: 15 }, // Mobile
            { wch: 15 }  // Is HOD
        ];
        
        XLSX.writeFile(wb, 'staff_template.xlsx');
        toast.success('Template downloaded');
    };

    const filteredEmployees = employees.filter(emp => {
        const searchLower = search.toLowerCase();
        return emp.name.toLowerCase().includes(searchLower) ||
               emp.department.toLowerCase().includes(searchLower) ||
               emp.designation.toLowerCase().includes(searchLower);
    });

    const departments = [...new Set(employees.map(e => e.department))];

    return (
        <div className="space-y-6 animate-fade-in" data-testid="staff-management-page">
            {/* Page header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                        <div className="w-10 h-10 bg-indigo-500 rounded-lg flex items-center justify-center">
                            <Users className="w-5 h-5 text-white" />
                        </div>
                        Staff Management
                    </h1>
                    <p className="text-slate-500 mt-2">Manage employees and department heads</p>
                </div>
                <div className="flex gap-2">
                    <Button
                        variant="outline"
                        onClick={() => setShowBulkDialog(true)}
                        data-testid="bulk-add-btn"
                    >
                        <Upload className="w-4 h-4 mr-2" />
                        Bulk Import
                    </Button>
                    <Button
                        onClick={() => { resetForm(); setShowAddDialog(true); }}
                        className="bg-indigo-500 hover:bg-indigo-600 text-white"
                        data-testid="add-employee-btn"
                    >
                        <Plus className="w-4 h-4 mr-2" />
                        Add Employee
                    </Button>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="stat-card">
                    <CardContent className="p-4 flex items-center gap-4">
                        <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                            <Users className="w-5 h-5 text-indigo-600" />
                        </div>
                        <div>
                            <p className="text-sm text-slate-500">Total Staff</p>
                            <p className="text-2xl font-bold text-slate-900">{employees.length}</p>
                        </div>
                    </CardContent>
                </Card>
                <Card className="stat-card">
                    <CardContent className="p-4 flex items-center gap-4">
                        <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                            <UserCheck className="w-5 h-5 text-emerald-600" />
                        </div>
                        <div>
                            <p className="text-sm text-slate-500">HODs</p>
                            <p className="text-2xl font-bold text-slate-900">{employees.filter(e => e.is_hod).length}</p>
                        </div>
                    </CardContent>
                </Card>
                <Card className="stat-card">
                    <CardContent className="p-4 flex items-center gap-4">
                        <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                            <Building className="w-5 h-5 text-amber-600" />
                        </div>
                        <div>
                            <p className="text-sm text-slate-500">Departments</p>
                            <p className="text-2xl font-bold text-slate-900">{departments.length}</p>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Search */}
            <Card>
                <CardContent className="py-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input
                            placeholder="Search by name, department, designation..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-10"
                            data-testid="staff-search-input"
                        />
                    </div>
                </CardContent>
            </Card>

            {/* Employees Table */}
            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg">
                        Employees ({filteredEmployees.length})
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <div className="spinner w-8 h-8" />
                        </div>
                    ) : filteredEmployees.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Designation</th>
                                        <th>Department</th>
                                        <th>Mobile</th>
                                        <th>Role</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredEmployees.map((emp) => (
                                        <tr key={emp.id} className="table-row-hover">
                                            <td className="font-medium">{emp.name}</td>
                                            <td>{emp.designation}</td>
                                            <td>{emp.department}</td>
                                            <td className="font-mono text-sm">{emp.mobile_number}</td>
                                            <td>
                                                {emp.is_hod ? (
                                                    <Badge className="bg-emerald-100 text-emerald-800">HOD</Badge>
                                                ) : (
                                                    <Badge variant="outline">Staff</Badge>
                                                )}
                                            </td>
                                            <td>
                                                <div className="flex items-center gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleEdit(emp)}
                                                        className="h-8 w-8"
                                                        data-testid={`edit-emp-${emp.id}`}
                                                    >
                                                        <Edit className="w-4 h-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleDelete(emp)}
                                                        className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                                                        data-testid={`delete-emp-${emp.id}`}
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
                            <Users className="empty-state-icon" />
                            <p className="text-slate-500">No employees found</p>
                            <Button 
                                onClick={() => { resetForm(); setShowAddDialog(true); }}
                                variant="outline" 
                                size="sm" 
                                className="mt-3"
                            >
                                Add First Employee
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Add Employee Dialog */}
            <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Add New Employee</DialogTitle>
                        <DialogDescription>Fill in the employee details</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label>Name *</Label>
                            <Input
                                placeholder="Enter employee name"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                data-testid="emp-name-input"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Designation *</Label>
                            <Input
                                placeholder="e.g., Chief Engineer"
                                value={formData.designation}
                                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                                data-testid="emp-designation-input"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Department *</Label>
                            <Input
                                placeholder="e.g., Engineering"
                                value={formData.department}
                                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                                data-testid="emp-department-input"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Mobile Number *</Label>
                            <Input
                                placeholder="10-digit mobile number"
                                value={formData.mobile_number}
                                onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                                data-testid="emp-mobile-input"
                            />
                        </div>
                        <div className="flex items-center space-x-2">
                            <Checkbox
                                id="is_hod"
                                checked={formData.is_hod}
                                onCheckedChange={(checked) => setFormData({ ...formData, is_hod: checked })}
                                data-testid="emp-hod-checkbox"
                            />
                            <Label htmlFor="is_hod" className="text-sm font-normal">
                                This employee is a Head of Department (HOD)
                            </Label>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
                        <Button onClick={handleAdd} disabled={processing} className="bg-indigo-500 hover:bg-indigo-600">
                            {processing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                            Add Employee
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Edit Employee Dialog */}
            <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Employee</DialogTitle>
                        <DialogDescription>Update employee details</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label>Name *</Label>
                            <Input
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Designation *</Label>
                            <Input
                                value={formData.designation}
                                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Department *</Label>
                            <Input
                                value={formData.department}
                                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Mobile Number *</Label>
                            <Input
                                value={formData.mobile_number}
                                onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                            />
                        </div>
                        <div className="flex items-center space-x-2">
                            <Checkbox
                                id="edit_is_hod"
                                checked={formData.is_hod}
                                onCheckedChange={(checked) => setFormData({ ...formData, is_hod: checked })}
                            />
                            <Label htmlFor="edit_is_hod" className="text-sm font-normal">
                                This employee is a Head of Department (HOD)
                            </Label>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowEditDialog(false)}>Cancel</Button>
                        <Button onClick={saveEdit} disabled={processing}>
                            {processing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                            Save Changes
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Bulk Import Dialog */}
            <Dialog open={showBulkDialog} onOpenChange={(open) => {
                setShowBulkDialog(open);
                if (!open) {
                    setUploadedFile(null);
                    setParsedEmployees([]);
                    setBulkData('');
                }
            }}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <FileSpreadsheet className="w-5 h-5" />
                            Bulk Import Employees
                        </DialogTitle>
                        <DialogDescription>
                            Import multiple employees using Excel file or CSV data
                        </DialogDescription>
                    </DialogHeader>
                    
                    <Tabs value={importTab} onValueChange={setImportTab} className="w-full">
                        <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="file" className="flex items-center gap-2">
                                <FileUp className="w-4 h-4" />
                                Upload Excel
                            </TabsTrigger>
                            <TabsTrigger value="paste" className="flex items-center gap-2">
                                <Table className="w-4 h-4" />
                                Paste Data
                            </TabsTrigger>
                        </TabsList>
                        
                        <TabsContent value="file" className="space-y-4 mt-4">
                            <div className="bg-slate-50 p-4 rounded-lg">
                                <p className="text-sm text-slate-600 mb-3">
                                    <strong>Upload Excel file (.xlsx, .xls) or CSV</strong> with columns:
                                    Name, Designation, Department, Mobile, Is HOD (yes/no)
                                </p>
                                <Button variant="outline" size="sm" onClick={downloadExcelTemplate}>
                                    <Download className="w-4 h-4 mr-2" />
                                    Download Excel Template
                                </Button>
                            </div>
                            
                            <div className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center hover:border-indigo-400 transition-colors">
                                <input
                                    id="excel-file-input"
                                    type="file"
                                    accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                                    onChange={handleFileUpload}
                                    className="hidden"
                                    data-testid="excel-file-input"
                                />
                                <label htmlFor="excel-file-input" className="cursor-pointer block">
                                    <FileUp className="w-12 h-12 mx-auto text-slate-400 mb-3" />
                                    {uploadedFile ? (
                                        <div>
                                            <p className="text-sm font-medium text-indigo-600">{uploadedFile.name}</p>
                                            <p className="text-xs text-slate-500 mt-1">
                                                {parsedEmployees.length} employees found
                                            </p>
                                        </div>
                                    ) : (
                                        <div>
                                            <p className="text-sm font-medium text-slate-600">
                                                Click to upload Excel or CSV file
                                            </p>
                                            <p className="text-xs text-slate-400 mt-1">
                                                Supports .xlsx, .xls, .csv formats
                                            </p>
                                        </div>
                                    )}
                                </label>
                                
                                {!uploadedFile && (
                                    <div className="mt-4">
                                        <Button 
                                            type="button"
                                            variant="outline"
                                            onClick={() => document.getElementById('excel-file-input').click()}
                                            className="gap-2"
                                        >
                                            <Upload className="w-4 h-4" />
                                            Select File
                                        </Button>
                                    </div>
                                )}
                            </div>
                            
                            {parsedEmployees.length > 0 && (
                                <div className="border rounded-lg overflow-hidden">
                                    <div className="bg-slate-100 px-4 py-2 font-medium text-sm text-slate-700">
                                        Preview ({parsedEmployees.length} employees)
                                    </div>
                                    <div className="max-h-48 overflow-y-auto">
                                        <table className="w-full text-sm">
                                            <thead className="bg-slate-50">
                                                <tr>
                                                    <th className="px-3 py-2 text-left">Name</th>
                                                    <th className="px-3 py-2 text-left">Designation</th>
                                                    <th className="px-3 py-2 text-left">Department</th>
                                                    <th className="px-3 py-2 text-left">Mobile</th>
                                                    <th className="px-3 py-2 text-left">HOD</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {parsedEmployees.slice(0, 5).map((emp, idx) => (
                                                    <tr key={idx} className="border-t">
                                                        <td className="px-3 py-2">{emp.name}</td>
                                                        <td className="px-3 py-2">{emp.designation}</td>
                                                        <td className="px-3 py-2">{emp.department}</td>
                                                        <td className="px-3 py-2">{emp.mobile_number}</td>
                                                        <td className="px-3 py-2">
                                                            {emp.is_hod ? (
                                                                <Badge className="bg-emerald-100 text-emerald-700">Yes</Badge>
                                                            ) : (
                                                                <Badge variant="outline">No</Badge>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                                {parsedEmployees.length > 5 && (
                                                    <tr className="border-t bg-slate-50">
                                                        <td colSpan="5" className="px-3 py-2 text-center text-slate-500">
                                                            ... and {parsedEmployees.length - 5} more
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </TabsContent>
                        
                        <TabsContent value="paste" className="space-y-4 mt-4">
                            <div className="bg-slate-50 p-4 rounded-lg">
                                <p className="text-sm text-slate-600 mb-2">
                                    <strong>Format:</strong> Name, Designation, Department, Mobile, Is HOD (yes/no)
                                </p>
                                <p className="text-xs text-slate-500">One employee per line, comma separated</p>
                            </div>
                            <div className="space-y-2">
                                <Label>Paste CSV Data</Label>
                                <textarea
                                    className="w-full h-48 p-3 border rounded-lg font-mono text-sm resize-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-500"
                                    placeholder="John Doe, Chief Engineer, Engineering, 9876543210, yes&#10;Jane Smith, Assistant Engineer, Engineering, 9876543211, no"
                                    value={bulkData}
                                    onChange={(e) => setBulkData(e.target.value)}
                                    data-testid="bulk-data-textarea"
                                />
                            </div>
                        </TabsContent>
                    </Tabs>
                    
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowBulkDialog(false)}>Cancel</Button>
                        <Button 
                            onClick={handleBulkCreate} 
                            disabled={processing || (importTab === 'file' && parsedEmployees.length === 0) || (importTab === 'paste' && !bulkData.trim())} 
                            className="bg-indigo-500 hover:bg-indigo-600"
                        >
                            {processing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                            Import {importTab === 'file' && parsedEmployees.length > 0 ? `${parsedEmployees.length} Employees` : 'Employees'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};
