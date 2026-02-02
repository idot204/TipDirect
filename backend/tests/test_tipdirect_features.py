"""
TipDirect Backend API Tests - Iteration 2
Testing new features:
1. Mode change request flow
2. Restaurant list sorted by creation date
3. Inactivity monitoring
4. Platform admin mode change requests tab
"""

import pytest
import requests
import os
import time
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Platform admin credentials
PLATFORM_ADMIN_EMAIL = "admin@tipdirect.in"
PLATFORM_ADMIN_PASSWORD = "admin@2026"


class TestPlatformAdminAuth:
    """Platform Admin Authentication Tests"""
    
    def test_platform_admin_login_success(self):
        """Test platform admin login with valid credentials"""
        response = requests.post(f"{BASE_URL}/api/platform-admin/login", json={
            "email": PLATFORM_ADMIN_EMAIL,
            "password": PLATFORM_ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "access_token" in data
        assert data["admin"]["email"] == PLATFORM_ADMIN_EMAIL
        print(f"SUCCESS: Platform admin login successful")
        return data["access_token"]
    
    def test_platform_admin_login_invalid(self):
        """Test platform admin login with invalid credentials"""
        response = requests.post(f"{BASE_URL}/api/platform-admin/login", json={
            "email": "wrong@admin.com",
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        print(f"SUCCESS: Invalid credentials rejected correctly")


class TestRestaurantAdminAuth:
    """Restaurant Admin Authentication Tests"""
    
    def test_register_new_admin(self):
        """Test registering a new restaurant admin"""
        unique_email = f"test_{uuid.uuid4().hex[:8]}@test.com"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "testpass123"
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "access_token" in data
        assert data["admin"]["email"] == unique_email
        print(f"SUCCESS: New admin registered: {unique_email}")
        return data["access_token"], unique_email


class TestModeChangeRequestFlow:
    """Mode Change Request Feature Tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test data - create a new restaurant admin and restaurant"""
        # Register new admin
        self.unique_email = f"test_mode_{uuid.uuid4().hex[:8]}@test.com"
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": self.unique_email,
            "password": "testpass123"
        })
        assert reg_response.status_code == 200
        self.admin_token = reg_response.json()["access_token"]
        
        # Create restaurant with individual mode
        rest_response = requests.post(f"{BASE_URL}/api/restaurant", json={
            "name": f"Test Restaurant {uuid.uuid4().hex[:6]}",
            "category": "casual",
            "tipping_mode": "individual",
            "pooled_upi": "",
            "google_review_link": ""
        }, headers={"Authorization": f"Bearer {self.admin_token}"})
        
        assert rest_response.status_code == 200, f"Failed to create restaurant: {rest_response.text}"
        self.restaurant = rest_response.json()
        print(f"Setup: Created restaurant {self.restaurant['name']} with individual mode")
        
        # Get platform admin token
        admin_login = requests.post(f"{BASE_URL}/api/platform-admin/login", json={
            "email": PLATFORM_ADMIN_EMAIL,
            "password": PLATFORM_ADMIN_PASSWORD
        })
        self.platform_admin_token = admin_login.json()["access_token"]
    
    def test_request_mode_change(self):
        """Test restaurant admin can request mode change"""
        response = requests.post(f"{BASE_URL}/api/restaurant/mode-change-request", json={
            "requested_mode": "pooled"
        }, headers={"Authorization": f"Bearer {self.admin_token}"})
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "request_id" in data
        print(f"SUCCESS: Mode change request submitted, ID: {data['request_id']}")
    
    def test_get_mode_change_request_status(self):
        """Test getting mode change request status"""
        # First create a request
        requests.post(f"{BASE_URL}/api/restaurant/mode-change-request", json={
            "requested_mode": "pooled"
        }, headers={"Authorization": f"Bearer {self.admin_token}"})
        
        # Get status
        response = requests.get(f"{BASE_URL}/api/restaurant/mode-change-request",
            headers={"Authorization": f"Bearer {self.admin_token}"})
        
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "pending"
        assert data["requested_mode"] == "pooled"
        print(f"SUCCESS: Mode change request status is pending")
    
    def test_duplicate_mode_change_request_rejected(self):
        """Test that duplicate pending requests are rejected"""
        # First request
        requests.post(f"{BASE_URL}/api/restaurant/mode-change-request", json={
            "requested_mode": "pooled"
        }, headers={"Authorization": f"Bearer {self.admin_token}"})
        
        # Second request should fail
        response = requests.post(f"{BASE_URL}/api/restaurant/mode-change-request", json={
            "requested_mode": "pooled"
        }, headers={"Authorization": f"Bearer {self.admin_token}"})
        
        assert response.status_code == 400
        print(f"SUCCESS: Duplicate request correctly rejected")
    
    def test_platform_admin_sees_mode_change_requests(self):
        """Test platform admin can see pending mode change requests"""
        # Create a request first
        requests.post(f"{BASE_URL}/api/restaurant/mode-change-request", json={
            "requested_mode": "pooled"
        }, headers={"Authorization": f"Bearer {self.admin_token}"})
        
        # Platform admin gets requests
        response = requests.get(f"{BASE_URL}/api/platform-admin/mode-change-requests",
            headers={"Authorization": f"Bearer {self.platform_admin_token}"})
        
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        # Find our request
        our_request = [r for r in data if r["restaurant_id"] == self.restaurant["id"]]
        assert len(our_request) > 0, "Our mode change request not found in platform admin list"
        print(f"SUCCESS: Platform admin can see mode change requests, found {len(data)} pending")


class TestRestaurantListSorting:
    """Test restaurant list is sorted by creation date"""
    
    def test_restaurants_sorted_by_creation_date(self):
        """Test that platform admin sees restaurants sorted by creation date (newest first)"""
        # Login as platform admin
        admin_login = requests.post(f"{BASE_URL}/api/platform-admin/login", json={
            "email": PLATFORM_ADMIN_EMAIL,
            "password": PLATFORM_ADMIN_PASSWORD
        })
        token = admin_login.json()["access_token"]
        
        # Get restaurants
        response = requests.get(f"{BASE_URL}/api/platform-admin/restaurants",
            headers={"Authorization": f"Bearer {token}"})
        
        assert response.status_code == 200
        restaurants = response.json()
        
        if len(restaurants) >= 2:
            # Check that restaurants are sorted by created_at descending
            for i in range(len(restaurants) - 1):
                current_date = restaurants[i].get("created_at", "")
                next_date = restaurants[i + 1].get("created_at", "")
                if current_date and next_date:
                    assert current_date >= next_date, f"Restaurants not sorted correctly: {current_date} should be >= {next_date}"
            print(f"SUCCESS: Restaurants are sorted by creation date (newest first)")
        else:
            print(f"INFO: Only {len(restaurants)} restaurants found, sorting check skipped")


class TestInactivityMonitoring:
    """Test inactivity monitoring feature"""
    
    def test_check_inactivity_endpoint(self):
        """Test the check inactivity endpoint works"""
        # Login as platform admin
        admin_login = requests.post(f"{BASE_URL}/api/platform-admin/login", json={
            "email": PLATFORM_ADMIN_EMAIL,
            "password": PLATFORM_ADMIN_PASSWORD
        })
        token = admin_login.json()["access_token"]
        
        # Call check inactivity
        response = requests.get(f"{BASE_URL}/api/platform-admin/check-inactivity",
            headers={"Authorization": f"Bearer {token}"})
        
        assert response.status_code == 200
        data = response.json()
        assert "reminders_sent" in data
        assert "deactivated" in data
        assert isinstance(data["reminders_sent"], list)
        assert isinstance(data["deactivated"], list)
        print(f"SUCCESS: Inactivity check returned - Reminders: {len(data['reminders_sent'])}, Deactivated: {len(data['deactivated'])}")


class TestPooledModeStaffManagement:
    """Test that pooled mode restaurants don't have Excel upload"""
    
    def test_pooled_mode_restaurant_creation(self):
        """Test creating a pooled mode restaurant"""
        # Register new admin
        unique_email = f"test_pooled_{uuid.uuid4().hex[:8]}@test.com"
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "testpass123"
        })
        assert reg_response.status_code == 200
        token = reg_response.json()["access_token"]
        
        # Create restaurant with pooled mode
        rest_response = requests.post(f"{BASE_URL}/api/restaurant", json={
            "name": f"Pooled Restaurant {uuid.uuid4().hex[:6]}",
            "category": "casual",
            "tipping_mode": "pooled",
            "pooled_upi": "pooled@upi",
            "google_review_link": ""
        }, headers={"Authorization": f"Bearer {token}"})
        
        assert rest_response.status_code == 200
        restaurant = rest_response.json()
        assert restaurant["tipping_mode"] == "pooled"
        print(f"SUCCESS: Pooled mode restaurant created: {restaurant['name']}")
        
        # Verify restaurant data
        me_response = requests.get(f"{BASE_URL}/api/restaurant/me",
            headers={"Authorization": f"Bearer {token}"})
        assert me_response.status_code == 200
        assert me_response.json()["tipping_mode"] == "pooled"
        print(f"SUCCESS: Restaurant tipping mode verified as pooled")


class TestGuestTipFlow:
    """Test guest tipping flow with tip amount display"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup - create restaurant with staff"""
        # Register new admin
        self.unique_email = f"test_guest_{uuid.uuid4().hex[:8]}@test.com"
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": self.unique_email,
            "password": "testpass123"
        })
        assert reg_response.status_code == 200
        self.admin_token = reg_response.json()["access_token"]
        
        # Create restaurant
        rest_response = requests.post(f"{BASE_URL}/api/restaurant", json={
            "name": f"Guest Test Restaurant {uuid.uuid4().hex[:6]}",
            "category": "casual",
            "tipping_mode": "individual",
            "pooled_upi": "",
            "google_review_link": ""
        }, headers={"Authorization": f"Bearer {self.admin_token}"})
        
        assert rest_response.status_code == 200
        self.restaurant = rest_response.json()
        
        # Add staff
        staff_response = requests.post(f"{BASE_URL}/api/staff", json={
            "name": "Test Staff",
            "upi_id": "teststaff@upi"
        }, headers={"Authorization": f"Bearer {self.admin_token}"})
        
        assert staff_response.status_code == 200
        self.staff = staff_response.json()
        print(f"Setup: Created restaurant {self.restaurant['name']} with staff {self.staff['name']}")
    
    def test_guest_can_get_restaurant_by_slug(self):
        """Test guest can access restaurant by slug"""
        slug = self.restaurant.get("slug")
        assert slug, "Restaurant should have a slug"
        
        response = requests.get(f"{BASE_URL}/api/guest/slug/{slug}")
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == self.restaurant["name"]
        assert data["tipping_mode"] == "individual"
        print(f"SUCCESS: Guest can access restaurant by slug: {slug}")
    
    def test_guest_can_get_staff_list(self):
        """Test guest can get staff list for individual mode restaurant"""
        response = requests.get(f"{BASE_URL}/api/guest/{self.restaurant['id']}/staff")
        assert response.status_code == 200
        staff_list = response.json()
        assert len(staff_list) > 0
        assert staff_list[0]["name"] == "Test Staff"
        print(f"SUCCESS: Guest can see staff list with {len(staff_list)} members")
    
    def test_guest_can_record_tip(self):
        """Test guest can record a tip"""
        response = requests.post(f"{BASE_URL}/api/guest/{self.restaurant['id']}/tip", json={
            "staff_id": self.staff["id"],
            "amount": 50
        })
        assert response.status_code == 200
        print(f"SUCCESS: Tip recorded successfully")


class TestModeChangeApproval:
    """Test mode change approval flow"""
    
    def test_approve_mode_change_request(self):
        """Test platform admin can approve mode change request"""
        # Register new admin
        unique_email = f"test_approve_{uuid.uuid4().hex[:8]}@test.com"
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "testpass123"
        })
        assert reg_response.status_code == 200, f"Registration failed: {reg_response.status_code} - {reg_response.text}"
        admin_token = reg_response.json()["access_token"]
        
        # Create restaurant with individual mode
        rest_response = requests.post(f"{BASE_URL}/api/restaurant", json={
            "name": f"Approve Test Restaurant {uuid.uuid4().hex[:6]}",
            "category": "casual",
            "tipping_mode": "individual",
            "pooled_upi": "",
            "google_review_link": ""
        }, headers={"Authorization": f"Bearer {admin_token}"})
        restaurant = rest_response.json()
        
        # Request mode change
        req_response = requests.post(f"{BASE_URL}/api/restaurant/mode-change-request", json={
            "requested_mode": "pooled"
        }, headers={"Authorization": f"Bearer {admin_token}"})
        request_id = req_response.json()["request_id"]
        
        # Platform admin approves
        platform_login = requests.post(f"{BASE_URL}/api/platform-admin/login", json={
            "email": PLATFORM_ADMIN_EMAIL,
            "password": PLATFORM_ADMIN_PASSWORD
        })
        platform_token = platform_login.json()["access_token"]
        
        approve_response = requests.put(
            f"{BASE_URL}/api/platform-admin/mode-change-requests/{request_id}?action=approve",
            headers={"Authorization": f"Bearer {platform_token}"}
        )
        assert approve_response.status_code == 200
        print(f"SUCCESS: Mode change request approved")
        
        # Verify restaurant mode changed
        me_response = requests.get(f"{BASE_URL}/api/restaurant/me",
            headers={"Authorization": f"Bearer {admin_token}"})
        assert me_response.json()["tipping_mode"] == "pooled"
        assert me_response.json()["mode_change_used"] == True
        print(f"SUCCESS: Restaurant mode changed to pooled, mode_change_used flag set")
    
    def test_mode_change_only_once(self):
        """Test that mode change can only be used once"""
        # Register new admin
        unique_email = f"test_once_{uuid.uuid4().hex[:8]}@test.com"
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "testpass123"
        })
        admin_token = reg_response.json()["access_token"]
        
        # Create restaurant
        rest_response = requests.post(f"{BASE_URL}/api/restaurant", json={
            "name": f"Once Test Restaurant {uuid.uuid4().hex[:6]}",
            "category": "casual",
            "tipping_mode": "individual",
            "pooled_upi": "",
            "google_review_link": ""
        }, headers={"Authorization": f"Bearer {admin_token}"})
        restaurant = rest_response.json()
        
        # Request and approve mode change
        req_response = requests.post(f"{BASE_URL}/api/restaurant/mode-change-request", json={
            "requested_mode": "pooled"
        }, headers={"Authorization": f"Bearer {admin_token}"})
        request_id = req_response.json()["request_id"]
        
        platform_login = requests.post(f"{BASE_URL}/api/platform-admin/login", json={
            "email": PLATFORM_ADMIN_EMAIL,
            "password": PLATFORM_ADMIN_PASSWORD
        })
        platform_token = platform_login.json()["access_token"]
        
        requests.put(
            f"{BASE_URL}/api/platform-admin/mode-change-requests/{request_id}?action=approve",
            headers={"Authorization": f"Bearer {platform_token}"}
        )
        
        # Try to request another mode change - should fail
        second_request = requests.post(f"{BASE_URL}/api/restaurant/mode-change-request", json={
            "requested_mode": "individual"
        }, headers={"Authorization": f"Bearer {admin_token}"})
        
        assert second_request.status_code == 400
        assert "once" in second_request.json()["detail"].lower()
        print(f"SUCCESS: Second mode change request correctly rejected")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
