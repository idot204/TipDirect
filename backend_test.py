import requests
import sys
import json
import io
from datetime import datetime

class TipDirectAPITester:
    def __init__(self, base_url="https://digitaltips.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.admin_id = None
        self.restaurant_id = None
        self.staff_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def log_result(self, test_name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {test_name} - PASSED")
        else:
            print(f"❌ {test_name} - FAILED: {details}")
            self.failed_tests.append({"test": test_name, "error": details})

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None):
        """Run a single API test"""
        url = f"{self.api_url}{endpoint}"
        headers = {'Content-Type': 'application/json'}
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'

        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                if files:
                    # Remove Content-Type for file uploads
                    headers.pop('Content-Type', None)
                    response = requests.post(url, files=files, headers=headers)
                else:
                    response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            response_data = {}
            
            try:
                response_data = response.json()
            except:
                response_data = {"raw_response": response.text}

            if success:
                self.log_result(name, True)
                print(f"   Status: {response.status_code}")
                if response_data and isinstance(response_data, dict):
                    print(f"   Response keys: {list(response_data.keys())}")
            else:
                error_msg = f"Expected {expected_status}, got {response.status_code}"
                if response_data:
                    error_msg += f" - {response_data}"
                self.log_result(name, False, error_msg)

            return success, response_data

        except Exception as e:
            error_msg = f"Request failed: {str(e)}"
            self.log_result(name, False, error_msg)
            return False, {}

    def test_admin_register(self):
        """Test admin registration"""
        timestamp = datetime.now().strftime('%H%M%S')
        email = f"test_admin_{timestamp}@tipdirect.com"
        password = "TestPass123!"
        
        success, response = self.run_test(
            "Admin Registration",
            "POST",
            "/auth/register",
            200,
            data={"email": email, "password": password}
        )
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.admin_id = response['admin']['id']
            return True, email, password
        return False, email, password

    def test_admin_login(self, email, password):
        """Test admin login"""
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "/auth/login",
            200,
            data={"email": email, "password": password}
        )
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.admin_id = response['admin']['id']
            return True
        return False

    def test_create_restaurant(self):
        """Test restaurant creation"""
        restaurant_data = {
            "name": "Test Restaurant",
            "category": "casual",
            "tipping_mode": "individual",
            "google_review_link": "https://g.page/r/test-restaurant"
        }
        
        success, response = self.run_test(
            "Create Restaurant",
            "POST",
            "/restaurant",
            200,
            data=restaurant_data
        )
        
        if success and 'id' in response:
            self.restaurant_id = response['id']
            # Check if QR code is generated
            if 'qr_code' in response and response['qr_code']:
                print(f"   QR Code generated: {response['qr_code'][:50]}...")
            return True
        return False

    def test_get_restaurant(self):
        """Test get restaurant details"""
        success, response = self.run_test(
            "Get Restaurant Details",
            "GET",
            "/restaurant/me",
            200
        )
        return success

    def test_create_staff(self):
        """Test staff creation"""
        staff_data = {
            "name": "Test Staff Member",
            "upi_id": "teststaff@upi",
            "is_active": True
        }
        
        success, response = self.run_test(
            "Create Staff",
            "POST",
            "/staff",
            200,
            data=staff_data
        )
        
        if success and 'id' in response:
            self.staff_id = response['id']
            return True
        return False

    def test_get_staff_list(self):
        """Test get staff list"""
        success, response = self.run_test(
            "Get Staff List",
            "GET",
            "/staff",
            200
        )
        
        if success and isinstance(response, list):
            print(f"   Found {len(response)} staff members")
            return True
        return False

    def test_bulk_staff_upload(self):
        """Test bulk staff upload with Excel file"""
        # Create a simple CSV content that mimics Excel
        csv_content = "Name,UPI ID,Active\nBulk Staff 1,bulk1@upi,true\nBulk Staff 2,bulk2@upi,true"
        
        # Create a file-like object
        file_data = io.BytesIO(csv_content.encode())
        files = {'file': ('staff.xlsx', file_data, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
        
        success, response = self.run_test(
            "Bulk Staff Upload",
            "POST",
            "/staff/bulk",
            200,
            files=files
        )
        return success

    def test_update_staff(self):
        """Test staff update"""
        if not self.staff_id:
            self.log_result("Update Staff", False, "No staff ID available")
            return False
            
        update_data = {
            "name": "Updated Staff Name",
            "is_active": False
        }
        
        success, response = self.run_test(
            "Update Staff",
            "PUT",
            f"/staff/{self.staff_id}",
            200,
            data=update_data
        )
        return success

    def test_guest_restaurant_info(self):
        """Test guest restaurant info endpoint"""
        if not self.restaurant_id:
            self.log_result("Guest Restaurant Info", False, "No restaurant ID available")
            return False
            
        success, response = self.run_test(
            "Guest Restaurant Info",
            "GET",
            f"/guest/{self.restaurant_id}",
            200
        )
        
        if success:
            expected_fields = ['id', 'name', 'category', 'tipping_mode', 'review_clicks_available']
            missing_fields = [field for field in expected_fields if field not in response]
            if missing_fields:
                self.log_result("Guest Restaurant Info Fields", False, f"Missing fields: {missing_fields}")
            else:
                print(f"   All required fields present")
        
        return success

    def test_guest_staff_list(self):
        """Test guest staff list endpoint"""
        if not self.restaurant_id:
            self.log_result("Guest Staff List", False, "No restaurant ID available")
            return False
            
        success, response = self.run_test(
            "Guest Staff List",
            "GET",
            f"/guest/{self.restaurant_id}/staff",
            200
        )
        
        if success and isinstance(response, list):
            print(f"   Found {len(response)} active staff members for guests")
        
        return success

    def test_record_tip(self):
        """Test tip recording"""
        if not self.restaurant_id or not self.staff_id:
            self.log_result("Record Tip", False, "Missing restaurant or staff ID")
            return False
            
        tip_data = {
            "staff_id": self.staff_id,
            "amount": 50.0
        }
        
        success, response = self.run_test(
            "Record Tip",
            "POST",
            f"/guest/{self.restaurant_id}/tip",
            200,
            data=tip_data
        )
        return success

    def test_submit_feedback(self):
        """Test feedback submission"""
        if not self.restaurant_id:
            self.log_result("Submit Feedback", False, "No restaurant ID available")
            return False
            
        feedback_data = {
            "rating": 5,
            "comment": "Great service!"
        }
        
        success, response = self.run_test(
            "Submit Feedback",
            "POST",
            f"/guest/{self.restaurant_id}/feedback",
            200,
            data=feedback_data
        )
        return success

    def test_review_click_tracking(self):
        """Test review click tracking"""
        if not self.restaurant_id:
            self.log_result("Review Click Tracking", False, "No restaurant ID available")
            return False
            
        success, response = self.run_test(
            "Track Review Click",
            "POST",
            f"/guest/{self.restaurant_id}/review-click",
            200
        )
        return success

    def test_dashboard_stats(self):
        """Test dashboard statistics"""
        success, response = self.run_test(
            "Dashboard Statistics",
            "GET",
            "/dashboard/stats",
            200
        )
        
        if success:
            expected_fields = ['tips_count', 'review_clicks_used', 'review_clicks_limit', 'feedbacks']
            missing_fields = [field for field in expected_fields if field not in response]
            if missing_fields:
                self.log_result("Dashboard Stats Fields", False, f"Missing fields: {missing_fields}")
            else:
                print(f"   Tips: {response.get('tips_count', 0)}, Review clicks: {response.get('review_clicks_used', 0)}")
        
        return success

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting TipDirect API Testing...")
        print(f"Base URL: {self.base_url}")
        
        # Authentication Tests
        print("\n" + "="*50)
        print("AUTHENTICATION TESTS")
        print("="*50)
        
        register_success, email, password = self.test_admin_register()
        if not register_success:
            print("❌ Registration failed, stopping tests")
            return self.get_summary()
        
        # Test login with the same credentials
        login_success = self.test_admin_login(email, password)
        if not login_success:
            print("❌ Login failed, stopping tests")
            return self.get_summary()
        
        # Restaurant Management Tests
        print("\n" + "="*50)
        print("RESTAURANT MANAGEMENT TESTS")
        print("="*50)
        
        if not self.test_create_restaurant():
            print("❌ Restaurant creation failed, stopping tests")
            return self.get_summary()
        
        self.test_get_restaurant()
        
        # Staff Management Tests
        print("\n" + "="*50)
        print("STAFF MANAGEMENT TESTS")
        print("="*50)
        
        self.test_create_staff()
        self.test_get_staff_list()
        self.test_bulk_staff_upload()
        self.test_update_staff()
        
        # Guest Flow Tests
        print("\n" + "="*50)
        print("GUEST FLOW TESTS")
        print("="*50)
        
        self.test_guest_restaurant_info()
        self.test_guest_staff_list()
        self.test_record_tip()
        self.test_submit_feedback()
        self.test_review_click_tracking()
        
        # Dashboard Tests
        print("\n" + "="*50)
        print("DASHBOARD TESTS")
        print("="*50)
        
        self.test_dashboard_stats()
        
        return self.get_summary()

    def get_summary(self):
        """Get test summary"""
        print("\n" + "="*60)
        print("TEST SUMMARY")
        print("="*60)
        print(f"📊 Tests Run: {self.tests_run}")
        print(f"✅ Tests Passed: {self.tests_passed}")
        print(f"❌ Tests Failed: {len(self.failed_tests)}")
        print(f"📈 Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%" if self.tests_run > 0 else "0%")
        
        if self.failed_tests:
            print("\n❌ FAILED TESTS:")
            for i, failure in enumerate(self.failed_tests, 1):
                print(f"   {i}. {failure['test']}: {failure['error']}")
        
        return {
            "tests_run": self.tests_run,
            "tests_passed": self.tests_passed,
            "tests_failed": len(self.failed_tests),
            "success_rate": (self.tests_passed/self.tests_run*100) if self.tests_run > 0 else 0,
            "failed_tests": self.failed_tests
        }

def main():
    tester = TipDirectAPITester()
    summary = tester.run_all_tests()
    
    # Return appropriate exit code
    return 0 if summary["tests_failed"] == 0 else 1

if __name__ == "__main__":
    sys.exit(main())