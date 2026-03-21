import requests
import sys
import json
from datetime import datetime

class MileageTrackerAPITester:
    def __init__(self, base_url="https://deduction-tracker-1.preview.emergentagent.com"):
        self.base_url = base_url
        self.session_token = "test_session_1774121100073"  # From MongoDB test user creation
        self.user_id = "test-user-1774121100073"
        self.tests_run = 0
        self.tests_passed = 0
        self.created_trip_id = None
        self.created_place_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        # Add auth header
        if self.session_token:
            test_headers['Authorization'] = f'Bearer {self.session_token}'
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, indent=2)[:200]}...")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test API health check"""
        return self.run_test("API Health Check", "GET", "", 200)

    def test_auth_me(self):
        """Test authenticated user endpoint"""
        return self.run_test("Get Current User", "GET", "auth/me", 200)

    def test_get_places(self):
        """Test get places endpoint"""
        return self.run_test("Get Places", "GET", "places", 200)

    def test_create_business_trip(self):
        """Test creating a business trip"""
        trip_data = {
            "date": "2026-01-15",  # Use current year for dashboard
            "trip_type": "business",
            "category": "Photography Session",
            "destination": "Photo Session Location",
            "purpose": "Client photoshoot",
            "miles": 25.5,
            "round_trip": False
        }
        success, response = self.run_test("Create Business Trip", "POST", "trips", 200, trip_data)  # Backend returns 200, not 201
        if success and response.get('trip_id'):
            self.created_trip_id = response['trip_id']
        return success, response

    def test_create_personal_trip_round_trip(self):
        """Test creating a personal round trip"""
        trip_data = {
            "date": "2026-01-16",  # Use current year for dashboard
            "trip_type": "personal",
            "destination": "Manteo",
            "purpose": "Personal errands",
            "miles": 15.0,
            "round_trip": True
        }
        return self.run_test("Create Personal Round Trip", "POST", "trips", 200, trip_data)  # Backend returns 200, not 201

    def test_get_trips(self):
        """Test get all trips"""
        return self.run_test("Get All Trips", "GET", "trips", 200)

    def test_get_trips_filtered(self):
        """Test get trips with business filter"""
        return self.run_test("Get Business Trips", "GET", "trips?trip_type=business", 200)

    def test_update_trip(self):
        """Test updating a trip"""
        if not self.created_trip_id:
            print("❌ No trip ID available for update test")
            return False, {}
        
        update_data = {
            "purpose": "Updated client photoshoot",
            "miles": 30.0
        }
        return self.run_test("Update Trip", "PUT", f"trips/{self.created_trip_id}", 200, update_data)

    def test_get_single_trip(self):
        """Test getting a single trip"""
        if not self.created_trip_id:
            print("❌ No trip ID available for single trip test")
            return False, {}
        
        return self.run_test("Get Single Trip", "GET", f"trips/{self.created_trip_id}", 200)

    def test_dashboard_summary(self):
        """Test dashboard summary endpoint"""
        return self.run_test("Get Dashboard Summary", "GET", "dashboard/summary", 200)

    def test_get_settings(self):
        """Test get settings endpoint"""
        return self.run_test("Get Settings", "GET", "settings", 200)

    def test_update_irs_rate(self):
        """Test updating IRS rate"""
        rate_data = {"irs_rate": 0.70}
        return self.run_test("Update IRS Rate", "PUT", "settings/irs-rate", 200, rate_data)

    def test_create_place(self):
        """Test creating a new place"""
        timestamp = int(datetime.now().timestamp())
        place_data = {"name": f"Test Studio Location {timestamp}"}
        success, response = self.run_test("Create Place", "POST", "places", 200, place_data)  # Backend returns 200, not 201
        if success and response.get('place_id'):
            self.created_place_id = response['place_id']
        return success, response

    def test_update_place(self):
        """Test updating a place"""
        if not self.created_place_id:
            print("❌ No place ID available for update test")
            return False, {}
        
        update_data = {"name": "Updated Studio Location"}
        return self.run_test("Update Place", "PUT", f"places/{self.created_place_id}", 200, update_data)

    def test_export_csv(self):
        """Test CSV export endpoint"""
        success, _ = self.run_test("Export CSV", "GET", "export/csv", 200)
        return success, {}

    def test_delete_trip(self):
        """Test deleting a trip"""
        if not self.created_trip_id:
            print("❌ No trip ID available for delete test")
            return False, {}
        
        return self.run_test("Delete Trip", "DELETE", f"trips/{self.created_trip_id}", 200)

    def test_delete_place(self):
        """Test deleting a place"""
        if not self.created_place_id:
            print("❌ No place ID available for delete test")
            return False, {}
        
        return self.run_test("Delete Place", "DELETE", f"places/{self.created_place_id}", 200)

def main():
    print("🚀 Starting Mileage Tracker API Tests")
    print("=" * 50)
    
    tester = MileageTrackerAPITester()
    
    # Test sequence
    test_results = []
    
    # Basic health and auth tests
    test_results.append(tester.test_health_check())
    test_results.append(tester.test_auth_me())
    test_results.append(tester.test_get_places())
    
    # Trip CRUD operations
    test_results.append(tester.test_create_business_trip())
    test_results.append(tester.test_create_personal_trip_round_trip())
    test_results.append(tester.test_get_trips())
    test_results.append(tester.test_get_trips_filtered())
    test_results.append(tester.test_get_single_trip())
    test_results.append(tester.test_update_trip())
    
    # Dashboard and settings
    test_results.append(tester.test_dashboard_summary())
    test_results.append(tester.test_get_settings())
    test_results.append(tester.test_update_irs_rate())
    
    # Places CRUD
    test_results.append(tester.test_create_place())
    test_results.append(tester.test_update_place())
    
    # Export functionality
    test_results.append(tester.test_export_csv())
    
    # Cleanup - delete created resources
    test_results.append(tester.test_delete_trip())
    test_results.append(tester.test_delete_place())
    
    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    failed_tests = tester.tests_run - tester.tests_passed
    if failed_tests > 0:
        print(f"❌ {failed_tests} tests failed")
        return 1
    else:
        print("✅ All tests passed!")
        return 0

if __name__ == "__main__":
    sys.exit(main())