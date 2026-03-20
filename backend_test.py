#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime, timedelta
from pathlib import Path

class PMRDAAPITester:
    def __init__(self):
        self.base_url = "https://pmrda-compliance.preview.emergentagent.com/api"
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_result(self, test_name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            status = "PASS"
        else:
            status = "FAIL"
        
        result = {
            "test": test_name,
            "status": status,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        print(f"[{status}] {test_name} - {details}")

    def make_request(self, method, endpoint, data=None, files=None, expected_status=200):
        """Make HTTP request with proper headers"""
        url = f"{self.base_url}{endpoint}"
        headers = {}
        
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'
        
        if not files and data:
            headers['Content-Type'] = 'application/json'
            if isinstance(data, dict):
                data = json.dumps(data)

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                if files:
                    # For file uploads, don't set Content-Type
                    if 'Content-Type' in headers:
                        del headers['Content-Type']
                    response = requests.post(url, data=data, files=files, headers=headers)
                else:
                    response = requests.post(url, data=data, headers=headers)
            elif method == 'PUT':
                if files:
                    if 'Content-Type' in headers:
                        del headers['Content-Type']
                    response = requests.put(url, data=data, files=files, headers=headers)
                else:
                    response = requests.put(url, data=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)
            else:
                raise ValueError(f"Unsupported method: {method}")

            success = response.status_code == expected_status
            result_data = None
            
            if response.headers.get('content-type', '').startswith('application/json'):
                try:
                    result_data = response.json()
                except:
                    pass
                    
            return success, response.status_code, result_data, response.text[:200] if not success else ""

        except Exception as e:
            return False, 0, None, str(e)

    # ==================== AUTH TESTS ====================
    
    def test_health_check(self):
        """Test API health endpoint"""
        success, status, data, error = self.make_request('GET', '/')
        self.log_result("Health Check", success, f"Status: {status}")
        return success

    def test_admin_login(self):
        """Test admin login with default credentials"""
        login_data = {"username": "admin", "password": "admin123"}
        success, status, data, error = self.make_request('POST', '/auth/login', login_data)
        
        if success and data and 'access_token' in data:
            self.token = data['access_token']
            self.log_result("Admin Login", True, f"Token received, admin: {data.get('admin_name')}")
            return True
        else:
            self.log_result("Admin Login", False, f"Status: {status}, Error: {error}")
            return False

    def test_get_current_user(self):
        """Test getting current user info"""
        success, status, data, error = self.make_request('GET', '/auth/me')
        self.log_result("Get Current User", success, f"User: {data.get('name') if data else 'None'}")
        return success

    # ==================== EMPLOYEE TESTS ====================
    
    def test_create_employee(self):
        """Test creating a single employee"""
        emp_data = {
            "name": "Test HOD",
            "designation": "Chief Engineer", 
            "department": "Engineering",
            "mobile_number": "9876543210",
            "is_hod": True
        }
        success, status, data, error = self.make_request('POST', '/employees', emp_data, expected_status=200)
        
        if success and data:
            self.test_employee_id = data.get('id')
            self.log_result("Create Employee", True, f"Created HOD: {data.get('name')}")
            return True
        else:
            self.log_result("Create Employee", False, f"Status: {status}, Error: {error}")
            return False

    def test_get_employees(self):
        """Test getting all employees"""
        success, status, data, error = self.make_request('GET', '/employees')
        
        if success and isinstance(data, list):
            self.log_result("Get All Employees", True, f"Found {len(data)} employees")
            return True
        else:
            self.log_result("Get All Employees", False, f"Status: {status}, Error: {error}")
            return False

    def test_get_hods(self):
        """Test getting HODs only"""
        success, status, data, error = self.make_request('GET', '/employees/hods')
        
        if success and isinstance(data, list):
            hod_count = len([emp for emp in data if emp.get('is_hod')])
            self.hods = data  # Store for task creation
            self.log_result("Get HODs", True, f"Found {hod_count} HODs")
            return len(data) > 0
        else:
            self.log_result("Get HODs", False, f"Status: {status}, Error: {error}")
            return False

    def test_bulk_employee_creation(self):
        """Test bulk employee creation"""
        bulk_data = {
            "employees": [
                {
                    "name": "John Smith",
                    "designation": "Assistant Engineer",
                    "department": "Engineering", 
                    "mobile_number": "9876543211",
                    "is_hod": False
                },
                {
                    "name": "Planning HOD",
                    "designation": "Town Planner",
                    "department": "Planning",
                    "mobile_number": "9876543212", 
                    "is_hod": True
                }
            ]
        }
        success, status, data, error = self.make_request('POST', '/employees/bulk', bulk_data)
        
        if success and data:
            created_count = data.get('created', 0)
            self.log_result("Bulk Employee Creation", True, f"Created {created_count} employees")
            return True
        else:
            self.log_result("Bulk Employee Creation", False, f"Status: {status}, Error: {error}")
            return False

    # ==================== TASK TESTS ====================
    
    def test_create_task(self):
        """Test creating a task with form data"""
        if not hasattr(self, 'hods') or not self.hods:
            self.log_result("Create Task", False, "No HODs available")
            return False
            
        hod = self.hods[0]
        
        # Task creation endpoint expects form data, not JSON
        url = f"{self.base_url}/tasks"
        headers = {'Authorization': f'Bearer {self.token}'}
        
        form_data = {
            'assign_date': datetime.now().strftime('%Y-%m-%d'),
            'deadline_date': (datetime.now() + timedelta(days=7)).strftime('%Y-%m-%d'),
            'subject': 'Test Infrastructure Task',
            'description': 'Testing task creation via API',
            'hod_id': hod['id'],
            'complaint_by': 'Test Citizen'
        }
        
        try:
            response = requests.post(url, data=form_data, headers=headers)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                self.test_task_id = data.get('id')
                self.log_result("Create Task", True, f"Created task: {data.get('task_number')}")
                return True
            else:
                error_text = response.text[:200]
                self.log_result("Create Task", False, f"Status: {response.status_code}, Error: {error_text}")
                return False
                
        except Exception as e:
            self.log_result("Create Task", False, f"Exception: {str(e)}")
            return False

    def test_get_tasks(self):
        """Test getting all tasks"""
        success, status, data, error = self.make_request('GET', '/tasks')
        
        if success and isinstance(data, list):
            self.log_result("Get All Tasks", True, f"Found {len(data)} tasks")
            return True
        else:
            self.log_result("Get All Tasks", False, f"Status: {status}, Error: {error}")
            return False

    def test_get_task_by_id(self):
        """Test getting specific task"""
        if not hasattr(self, 'test_task_id'):
            self.log_result("Get Task by ID", False, "No test task ID available")
            return False
            
        success, status, data, error = self.make_request('GET', f'/tasks/{self.test_task_id}')
        
        if success and data:
            self.log_result("Get Task by ID", True, f"Task: {data.get('subject')}")
            return True
        else:
            self.log_result("Get Task by ID", False, f"Status: {status}, Error: {error}")
            return False

    def test_update_task_status(self):
        """Test updating task status to completed"""
        if not hasattr(self, 'test_task_id'):
            self.log_result("Update Task Status", False, "No test task ID available")
            return False
            
        # Status update endpoint also expects form data
        url = f"{self.base_url}/tasks/{self.test_task_id}/status"
        headers = {'Authorization': f'Bearer {self.token}'}
        
        status_data = {
            'status': 'Completed',
            'completion_date': datetime.now().strftime('%Y-%m-%d')
        }
        
        try:
            response = requests.put(url, data=status_data, headers=headers)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                self.log_result("Update Task Status", True, f"Status updated to: {data.get('status')}")
                return True
            else:
                error_text = response.text[:200]
                self.log_result("Update Task Status", False, f"Status: {response.status_code}, Error: {error_text}")
                return False
                
        except Exception as e:
            self.log_result("Update Task Status", False, f"Exception: {str(e)}")
            return False

    def test_close_task(self):
        """Test closing a completed task"""
        if not hasattr(self, 'test_task_id'):
            self.log_result("Close Task", False, "No test task ID available")
            return False
            
        success, status, data, error = self.make_request('POST', f'/tasks/{self.test_task_id}/close', expected_status=200)
        
        if success:
            self.log_result("Close Task", True, "Task closed successfully")
            return True
        else:
            self.log_result("Close Task", False, f"Status: {status}, Error: {error}")
            return False

    def test_send_reminder(self):
        """Test sending task reminder SMS (mocked)"""
        if not hasattr(self, 'test_task_id'):
            # Create a new task for reminder test
            if not self.test_create_task():
                return False
                
        success, status, data, error = self.make_request('POST', f'/tasks/{self.test_task_id}/send-reminder')
        
        if success and data:
            self.log_result("Send Reminder SMS", True, "Reminder sent (MOCKED)")
            return True
        else:
            self.log_result("Send Reminder SMS", False, f"Status: {status}, Error: {error}")
            return False

    # ==================== REPORTS TESTS ====================
    
    def test_reports_summary(self):
        """Test getting reports summary"""
        success, status, data, error = self.make_request('GET', '/reports/summary')
        
        if success and data:
            total_tasks = data.get('total_tasks', 0)
            self.log_result("Reports Summary", True, f"Total tasks: {total_tasks}")
            return True
        else:
            self.log_result("Reports Summary", False, f"Status: {status}, Error: {error}")
            return False

    def test_department_wise_report(self):
        """Test department-wise reports"""
        success, status, data, error = self.make_request('GET', '/reports/department-wise')
        
        if success and isinstance(data, list):
            self.log_result("Department-wise Report", True, f"Found {len(data)} departments")
            return True
        else:
            self.log_result("Department-wise Report", False, f"Status: {status}, Error: {error}")
            return False

    def test_date_wise_report(self):
        """Test date-wise reports"""
        from_date = (datetime.now() - timedelta(days=30)).strftime('%Y-%m-%d')
        to_date = datetime.now().strftime('%Y-%m-%d')
        
        success, status, data, error = self.make_request('GET', f'/reports/date-wise?from_date={from_date}&to_date={to_date}')
        
        if success and isinstance(data, list):
            self.log_result("Date-wise Report", True, f"Found {len(data)} date entries")
            return True
        else:
            self.log_result("Date-wise Report", False, f"Status: {status}, Error: {error}")
            return False

    def test_analytics(self):
        """Test analytics endpoint"""
        success, status, data, error = self.make_request('GET', '/reports/analytics')
        
        if success and data:
            trend_data = data.get('monthly_trend', [])
            status_data = data.get('status_distribution', [])
            self.log_result("Analytics", True, f"Monthly trend: {len(trend_data)} months, Status dist: {len(status_data)} statuses")
            return True
        else:
            self.log_result("Analytics", False, f"Status: {status}, Error: {error}")
            return False

    # ==================== FILE & SMS TESTS ====================
    
    def test_get_sms_logs(self):
        """Test getting SMS logs"""
        success, status, data, error = self.make_request('GET', '/sms-logs')
        
        if success and isinstance(data, list):
            self.log_result("SMS Logs", True, f"Found {len(data)} SMS logs")
            return True
        else:
            self.log_result("SMS Logs", False, f"Status: {status}, Error: {error}")
            return False

    def test_get_departments(self):
        """Test getting departments"""
        success, status, data, error = self.make_request('GET', '/departments')
        
        if success and data:
            departments = data.get('departments', [])
            self.log_result("Get Departments", True, f"Found {len(departments)} departments")
            return True
        else:
            self.log_result("Get Departments", False, f"Status: {status}, Error: {error}")
            return False

    def run_all_tests(self):
        """Run all API tests in sequence"""
        print("=" * 60)
        print("PMRDA TASK REFERENCE SYSTEM - API TESTING")
        print("=" * 60)
        
        # Initialize variables
        self.hods = []
        
        # Health check
        if not self.test_health_check():
            print("⚠️ API Health check failed!")
        
        # Authentication tests
        if not self.test_admin_login():
            print("❌ Authentication failed - stopping tests")
            return False
        
        self.test_get_current_user()
        
        # Employee management tests
        self.test_create_employee()
        self.test_get_employees()
        self.test_get_hods()
        self.test_bulk_employee_creation()
        self.test_get_departments()
        
        # Task management tests
        self.test_create_task()
        self.test_get_tasks()
        self.test_get_task_by_id()
        self.test_update_task_status()
        self.test_close_task()
        self.test_send_reminder()
        
        # Reports tests
        self.test_reports_summary()
        self.test_department_wise_report()
        self.test_date_wise_report()
        self.test_analytics()
        
        # SMS and additional tests
        self.test_get_sms_logs()
        
        # Print final results
        print("\n" + "=" * 60)
        print("TEST RESULTS SUMMARY")
        print("=" * 60)
        
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {success_rate:.1f}%")
        
        if success_rate < 80:
            print("⚠️ Some critical API endpoints are failing!")
            return False
        elif success_rate < 95:
            print("✅ Most APIs working, minor issues detected")
            return True
        else:
            print("🎉 All major API endpoints working correctly!")
            return True

def main():
    """Main function to run tests"""
    tester = PMRDAAPITester()
    
    try:
        success = tester.run_all_tests()
        
        # Save detailed results to file for debugging
        results_file = "/app/backend_test_results.json"
        with open(results_file, 'w') as f:
            json.dump({
                "summary": {
                    "total_tests": tester.tests_run,
                    "passed": tester.tests_passed,
                    "failed": tester.tests_run - tester.tests_passed,
                    "success_rate": (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
                },
                "detailed_results": tester.test_results,
                "timestamp": datetime.now().isoformat()
            }, indent=2)
        
        print(f"\n📁 Detailed results saved to: {results_file}")
        
        return 0 if success else 1
        
    except Exception as e:
        print(f"❌ Test execution failed: {str(e)}")
        import traceback
        traceback.print_exc()
        return 1

if __name__ == "__main__":
    sys.exit(main())