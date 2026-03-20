from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
import json
import shutil

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Create uploads directory
UPLOADS_DIR = ROOT_DIR / "uploads"
UPLOADS_DIR.mkdir(exist_ok=True)

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Create the main app
app = FastAPI(title="PMRDA Task Reference System")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

security = HTTPBearer()

# ==================== MODELS ====================

class AdminUser(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    password_hash: str
    name: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class AdminLogin(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    admin_name: str

class Employee(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    designation: str
    department: str
    mobile_number: str
    is_hod: bool = False
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    is_active: bool = True

class EmployeeCreate(BaseModel):
    name: str
    designation: str
    department: str
    mobile_number: str
    is_hod: bool = False

class EmployeeBulkCreate(BaseModel):
    employees: List[EmployeeCreate]

class Task(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    task_number: str
    assign_date: str
    deadline_date: str
    subject: str
    description: str
    hod_id: str
    hod_name: str
    complaint_by: str
    attachment_path: Optional[str] = None
    attachment_filename: Optional[str] = None
    status: str = "Pending"  # Pending, Completed
    completion_date: Optional[str] = None
    completion_attachment_path: Optional[str] = None
    completion_attachment_filename: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    last_sms_sent: Optional[str] = None
    sms_count: int = 0

class TaskCreate(BaseModel):
    assign_date: str
    deadline_date: str
    subject: str
    description: str
    hod_id: str
    complaint_by: str

class TaskStatusUpdate(BaseModel):
    status: str
    completion_date: Optional[str] = None

class SMSLog(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    task_id: str
    employee_mobile: str
    message: str
    sent_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    status: str = "MOCKED"

# ==================== AUTH HELPERS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode(), password_hash.encode())

def create_token(admin_id: str, admin_name: str) -> str:
    expiration = datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    payload = {
        "sub": admin_id,
        "name": admin_name,
        "exp": expiration
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_admin(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ==================== INITIALIZE ADMIN ====================

async def init_admin():
    existing = await db.admins.find_one({"username": "admin"})
    if not existing:
        admin = AdminUser(
            username="admin",
            password_hash=hash_password("Yatharth 2143"),
            name="System Administrator"
        )
        await db.admins.insert_one(admin.model_dump())
        logging.info("Default admin user created")

@app.on_event("startup")
async def startup_event():
    await init_admin()

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(data: AdminLogin):
    admin = await db.admins.find_one({"username": data.username}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not verify_password(data.password, admin["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(admin["id"], admin["name"])
    return TokenResponse(access_token=token, admin_name=admin["name"])

@api_router.get("/auth/me")
async def get_me(admin: dict = Depends(get_current_admin)):
    return {"id": admin["sub"], "name": admin["name"]}

# ==================== EMPLOYEE ROUTES ====================

@api_router.post("/employees", response_model=Employee)
async def create_employee(data: EmployeeCreate, admin: dict = Depends(get_current_admin)):
    employee = Employee(**data.model_dump())
    await db.employees.insert_one(employee.model_dump())
    return employee

@api_router.post("/employees/bulk", response_model=dict)
async def create_employees_bulk(data: EmployeeBulkCreate, admin: dict = Depends(get_current_admin)):
    created = []
    for emp_data in data.employees:
        employee = Employee(**emp_data.model_dump())
        await db.employees.insert_one(employee.model_dump())
        created.append(employee.model_dump())
    return {"created": len(created), "employees": created}

@api_router.get("/employees", response_model=List[Employee])
async def get_employees(admin: dict = Depends(get_current_admin)):
    employees = await db.employees.find({"is_active": True}, {"_id": 0}).to_list(1000)
    return employees

@api_router.get("/employees/hods", response_model=List[Employee])
async def get_hods(admin: dict = Depends(get_current_admin)):
    hods = await db.employees.find({"is_hod": True, "is_active": True}, {"_id": 0}).to_list(100)
    return hods

@api_router.get("/employees/{employee_id}", response_model=Employee)
async def get_employee(employee_id: str, admin: dict = Depends(get_current_admin)):
    employee = await db.employees.find_one({"id": employee_id}, {"_id": 0})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    return employee

@api_router.put("/employees/{employee_id}", response_model=Employee)
async def update_employee(employee_id: str, data: EmployeeCreate, admin: dict = Depends(get_current_admin)):
    result = await db.employees.update_one(
        {"id": employee_id},
        {"$set": data.model_dump()}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Employee not found")
    employee = await db.employees.find_one({"id": employee_id}, {"_id": 0})
    return employee

@api_router.delete("/employees/{employee_id}")
async def delete_employee(employee_id: str, admin: dict = Depends(get_current_admin)):
    result = await db.employees.update_one(
        {"id": employee_id},
        {"$set": {"is_active": False}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Employee not found")
    return {"message": "Employee deleted"}

@api_router.get("/departments")
async def get_departments(admin: dict = Depends(get_current_admin)):
    departments = await db.employees.distinct("department", {"is_active": True})
    return {"departments": departments}

# ==================== TASK ROUTES ====================

async def generate_task_number():
    count = await db.tasks.count_documents({})
    return f"PMRDA-{str(count + 1).zfill(4)}"

async def send_task_sms(task: dict, employee: dict, is_reminder: bool = False):
    """Mock SMS sending - logs the SMS that would be sent"""
    backend_url = os.environ['BACKEND_URL']
    attachment_link = f"{backend_url}/api/files/{task['attachment_path']}" if task.get('attachment_path') else "No attachment"
    
    sms_type = "REMINDER" if is_reminder else "NEW TASK"
    message = f"""Dear HOD,
{sms_type}: The Following task is assigned to you.
Task No: {task['task_number']}
Complainant Name: {task['complaint_by']}
Completion Dt: {task['deadline_date']}
Click here for details: {attachment_link}
PMRDA"""
    
    # Log SMS
    sms_log = SMSLog(
        task_id=task['id'],
        employee_mobile=employee['mobile_number'],
        message=message
    )
    await db.sms_logs.insert_one(sms_log.model_dump())
    
    # Update task SMS tracking
    await db.tasks.update_one(
        {"id": task['id']},
        {
            "$set": {"last_sms_sent": datetime.now(timezone.utc).isoformat()},
            "$inc": {"sms_count": 1}
        }
    )
    
    logging.info(f"[MOCKED SMS] To: {employee['mobile_number']}\n{message}")
    return sms_log

@api_router.post("/tasks")
async def create_task(
    assign_date: str = Form(...),
    deadline_date: str = Form(...),
    subject: str = Form(...),
    description: str = Form(...),
    hod_id: str = Form(...),
    complaint_by: str = Form(...),
    attachment: Optional[UploadFile] = File(None),
    admin: dict = Depends(get_current_admin)
):
    # Get HOD details
    hod = await db.employees.find_one({"id": hod_id}, {"_id": 0})
    if not hod:
        raise HTTPException(status_code=404, detail="HOD not found")
    
    task_number = await generate_task_number()
    
    # Handle attachment
    attachment_path = None
    attachment_filename = None
    if attachment:
        file_ext = Path(attachment.filename).suffix
        attachment_filename = attachment.filename
        attachment_path = f"{task_number}{file_ext}"
        file_path = UPLOADS_DIR / attachment_path
        with open(file_path, "wb") as f:
            shutil.copyfileobj(attachment.file, f)
    
    task = Task(
        task_number=task_number,
        assign_date=assign_date,
        deadline_date=deadline_date,
        subject=subject,
        description=description,
        hod_id=hod_id,
        hod_name=hod['name'],
        complaint_by=complaint_by,
        attachment_path=attachment_path,
        attachment_filename=attachment_filename
    )
    
    await db.tasks.insert_one(task.model_dump())
    
    # Send SMS notification
    await send_task_sms(task.model_dump(), hod)
    
    return task.model_dump()

@api_router.get("/tasks", response_model=List[dict])
async def get_tasks(
    status: Optional[str] = None,
    department: Optional[str] = None,
    from_date: Optional[str] = None,
    to_date: Optional[str] = None,
    admin: dict = Depends(get_current_admin)
):
    query = {}
    if status:
        query["status"] = status
    if from_date:
        query["assign_date"] = {"$gte": from_date}
    if to_date:
        if "assign_date" in query:
            query["assign_date"]["$lte"] = to_date
        else:
            query["assign_date"] = {"$lte": to_date}
    
    tasks = await db.tasks.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    # Filter by department if specified
    if department:
        hod_ids = await db.employees.distinct("id", {"department": department, "is_hod": True})
        tasks = [t for t in tasks if t.get("hod_id") in hod_ids]
    
    return tasks

@api_router.get("/tasks/{task_id}")
async def get_task(task_id: str, admin: dict = Depends(get_current_admin)):
    task = await db.tasks.find_one({"id": task_id}, {"_id": 0})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task

@api_router.put("/tasks/{task_id}")
async def update_task(
    task_id: str,
    assign_date: Optional[str] = Form(None),
    deadline_date: Optional[str] = Form(None),
    subject: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    hod_id: Optional[str] = Form(None),
    complaint_by: Optional[str] = Form(None),
    attachment: Optional[UploadFile] = File(None),
    admin: dict = Depends(get_current_admin)
):
    task = await db.tasks.find_one({"id": task_id}, {"_id": 0})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    update_data = {}
    if assign_date:
        update_data["assign_date"] = assign_date
    if deadline_date:
        update_data["deadline_date"] = deadline_date
    if subject:
        update_data["subject"] = subject
    if description:
        update_data["description"] = description
    if complaint_by:
        update_data["complaint_by"] = complaint_by
    
    if hod_id:
        hod = await db.employees.find_one({"id": hod_id}, {"_id": 0})
        if hod:
            update_data["hod_id"] = hod_id
            update_data["hod_name"] = hod['name']
    
    if attachment:
        file_ext = Path(attachment.filename).suffix
        attachment_path = f"{task['task_number']}_updated{file_ext}"
        file_path = UPLOADS_DIR / attachment_path
        with open(file_path, "wb") as f:
            shutil.copyfileobj(attachment.file, f)
        update_data["attachment_path"] = attachment_path
        update_data["attachment_filename"] = attachment.filename
    
    if update_data:
        await db.tasks.update_one({"id": task_id}, {"$set": update_data})
    
    updated_task = await db.tasks.find_one({"id": task_id}, {"_id": 0})
    return updated_task

@api_router.put("/tasks/{task_id}/status")
async def update_task_status(
    task_id: str,
    status: str = Form(...),
    completion_date: Optional[str] = Form(None),
    completion_attachment: Optional[UploadFile] = File(None),
    admin: dict = Depends(get_current_admin)
):
    task = await db.tasks.find_one({"id": task_id}, {"_id": 0})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    update_data = {"status": status}
    
    if status == "Completed":
        update_data["completion_date"] = completion_date or datetime.now(timezone.utc).strftime("%Y-%m-%d")
        
        if completion_attachment:
            file_ext = Path(completion_attachment.filename).suffix
            attachment_path = f"{task['task_number']}_completed{file_ext}"
            file_path = UPLOADS_DIR / attachment_path
            with open(file_path, "wb") as f:
                shutil.copyfileobj(completion_attachment.file, f)
            update_data["completion_attachment_path"] = attachment_path
            update_data["completion_attachment_filename"] = completion_attachment.filename
    
    await db.tasks.update_one({"id": task_id}, {"$set": update_data})
    
    updated_task = await db.tasks.find_one({"id": task_id}, {"_id": 0})
    return updated_task

@api_router.post("/tasks/{task_id}/close")
async def close_task(task_id: str, admin: dict = Depends(get_current_admin)):
    task = await db.tasks.find_one({"id": task_id}, {"_id": 0})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    if task["status"] != "Completed":
        raise HTTPException(status_code=400, detail="Task must be completed before closing")
    
    await db.tasks.update_one(
        {"id": task_id},
        {"$set": {"status": "Closed"}}
    )
    
    return {"message": "Task closed successfully"}

@api_router.delete("/tasks/{task_id}")
async def delete_task(task_id: str, admin: dict = Depends(get_current_admin)):
    task = await db.tasks.find_one({"id": task_id}, {"_id": 0})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    # Delete associated SMS logs
    await db.sms_logs.delete_many({"task_id": task_id})
    
    # Delete task
    result = await db.tasks.delete_one({"id": task_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    
    return {"message": "Task deleted successfully"}

# ==================== FILE ROUTES ====================

@api_router.get("/files/{filename}")
async def get_file(filename: str):
    file_path = UPLOADS_DIR / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    
    from fastapi.responses import FileResponse
    return FileResponse(file_path)

# ==================== REPORTS ROUTES ====================

@api_router.get("/reports/summary")
async def get_reports_summary(admin: dict = Depends(get_current_admin)):
    total_tasks = await db.tasks.count_documents({})
    pending_tasks = await db.tasks.count_documents({"status": "Pending"})
    completed_tasks = await db.tasks.count_documents({"status": "Completed"})
    closed_tasks = await db.tasks.count_documents({"status": "Closed"})
    total_employees = await db.employees.count_documents({"is_active": True})
    total_hods = await db.employees.count_documents({"is_hod": True, "is_active": True})
    
    return {
        "total_tasks": total_tasks,
        "pending_tasks": pending_tasks,
        "completed_tasks": completed_tasks,
        "closed_tasks": closed_tasks,
        "total_employees": total_employees,
        "total_hods": total_hods
    }

@api_router.get("/reports/department-wise")
async def get_department_wise_report(admin: dict = Depends(get_current_admin)):
    departments = await db.employees.distinct("department", {"is_active": True})
    
    report = []
    for dept in departments:
        hod_ids = await db.employees.distinct("id", {"department": dept, "is_hod": True})
        
        total = await db.tasks.count_documents({"hod_id": {"$in": hod_ids}})
        pending = await db.tasks.count_documents({"hod_id": {"$in": hod_ids}, "status": "Pending"})
        completed = await db.tasks.count_documents({"hod_id": {"$in": hod_ids}, "status": {"$in": ["Completed", "Closed"]}})
        
        report.append({
            "department": dept,
            "total": total,
            "pending": pending,
            "completed": completed
        })
    
    return report

@api_router.get("/reports/date-wise")
async def get_date_wise_report(
    from_date: str,
    to_date: str,
    admin: dict = Depends(get_current_admin)
):
    tasks = await db.tasks.find({
        "assign_date": {"$gte": from_date, "$lte": to_date}
    }, {"_id": 0}).to_list(1000)
    
    # Group by date
    date_map = {}
    for task in tasks:
        date = task["assign_date"]
        if date not in date_map:
            date_map[date] = {"date": date, "total": 0, "pending": 0, "completed": 0}
        date_map[date]["total"] += 1
        if task["status"] == "Pending":
            date_map[date]["pending"] += 1
        else:
            date_map[date]["completed"] += 1
    
    return list(date_map.values())

@api_router.get("/reports/analytics")
async def get_analytics(admin: dict = Depends(get_current_admin)):
    # Get monthly task creation trend (last 6 months)
    from datetime import datetime, timedelta
    
    monthly_data = []
    today = datetime.now(timezone.utc)
    
    for i in range(5, -1, -1):
        month_start = (today.replace(day=1) - timedelta(days=30*i)).replace(day=1)
        month_end = (month_start + timedelta(days=32)).replace(day=1) - timedelta(days=1)
        
        month_str = month_start.strftime("%Y-%m")
        
        count = await db.tasks.count_documents({
            "assign_date": {
                "$gte": month_start.strftime("%Y-%m-%d"),
                "$lte": month_end.strftime("%Y-%m-%d")
            }
        })
        
        monthly_data.append({
            "month": month_start.strftime("%b %Y"),
            "tasks": count
        })
    
    # Status distribution
    pending = await db.tasks.count_documents({"status": "Pending"})
    completed = await db.tasks.count_documents({"status": "Completed"})
    closed = await db.tasks.count_documents({"status": "Closed"})
    
    status_distribution = [
        {"name": "Pending", "value": pending, "color": "#F59E0B"},
        {"name": "Completed", "value": completed, "color": "#10B981"},
        {"name": "Closed", "value": closed, "color": "#6366F1"}
    ]
    
    return {
        "monthly_trend": monthly_data,
        "status_distribution": status_distribution
    }

# ==================== SMS LOGS ====================

@api_router.get("/sms-logs")
async def get_sms_logs(task_id: Optional[str] = None, admin: dict = Depends(get_current_admin)):
    query = {}
    if task_id:
        query["task_id"] = task_id
    logs = await db.sms_logs.find(query, {"_id": 0}).sort("sent_at", -1).to_list(100)
    return logs

@api_router.post("/tasks/{task_id}/send-reminder")
async def send_reminder(task_id: str, admin: dict = Depends(get_current_admin)):
    task = await db.tasks.find_one({"id": task_id}, {"_id": 0})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    if task["status"] != "Pending":
        raise HTTPException(status_code=400, detail="Can only send reminders for pending tasks")
    
    hod = await db.employees.find_one({"id": task["hod_id"]}, {"_id": 0})
    if not hod:
        raise HTTPException(status_code=404, detail="HOD not found")
    
    sms_log = await send_task_sms(task, hod, is_reminder=True)
    return {"message": "Reminder sent", "sms_log": sms_log.model_dump()}

# ==================== HEALTH CHECK ====================

@api_router.get("/")
async def root():
    return {"message": "PMRDA Task Reference System API", "status": "running"}

@api_router.get("/health")
async def health():
    return {"status": "healthy"}

# Include the router in the main app
app.include_router(api_router)

# Mount static files for uploads
app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
