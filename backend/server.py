from fastapi import FastAPI, APIRouter, HTTPException, Response, Request, Depends
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx
import io
import csv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Whitelist of approved emails
ALLOWED_EMAILS = [e.strip() for e in os.environ.get('ALLOWED_EMAILS', '').split(',') if e.strip()]

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ================= MODELS =================

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime

class UserSession(BaseModel):
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime

class Trip(BaseModel):
    trip_id: str
    user_id: str
    date: str
    trip_type: str  # "business" or "personal"
    category: Optional[str] = None
    destination: str
    purpose: str
    miles: float
    round_trip: bool
    created_at: datetime
    updated_at: datetime

class TripCreate(BaseModel):
    date: str
    trip_type: str
    category: Optional[str] = None
    destination: str
    purpose: str
    miles: Optional[float] = None
    round_trip: bool = False
    start_odometer: Optional[float] = None
    end_odometer: Optional[float] = None
    status: str = "complete"  # "in_progress" or "complete"

class TripUpdate(BaseModel):
    date: Optional[str] = None
    trip_type: Optional[str] = None
    category: Optional[str] = None
    destination: Optional[str] = None
    purpose: Optional[str] = None
    miles: Optional[float] = None
    round_trip: Optional[bool] = None
    start_odometer: Optional[float] = None
    end_odometer: Optional[float] = None
    status: Optional[str] = None

class Place(BaseModel):
    place_id: str
    user_id: str
    name: str
    created_at: datetime

class PlaceCreate(BaseModel):
    name: str

class UserSettings(BaseModel):
    user_id: str
    irs_rate: float = 0.67
    irs_rate_updated_at: datetime

class IRSRateUpdate(BaseModel):
    irs_rate: float

# ================= AUTH HELPERS =================

async def get_current_user(request: Request) -> User:
    """Extract and validate user from session token."""
    session_token = request.cookies.get("session_token")
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header[7:]
    
    if not session_token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    session_doc = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
    if not session_doc:
        raise HTTPException(status_code=401, detail="Invalid session")
    
    expires_at = session_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    
    user_doc = await db.users.find_one({"user_id": session_doc["user_id"]}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail="User not found")
    
    if isinstance(user_doc.get("created_at"), str):
        user_doc["created_at"] = datetime.fromisoformat(user_doc["created_at"])
    
    return User(**user_doc)

# ================= AUTH ROUTES =================

@api_router.post("/auth/session")
async def create_session(request: Request, response: Response):
    """Exchange session_id from Emergent Auth for session_token."""
    data = await request.json()
    session_id = data.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    async with httpx.AsyncClient() as client_http:
        resp = await client_http.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
        if resp.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session_id")
        auth_data = resp.json()
    
    email = auth_data.get("email", "").lower()
    name = auth_data.get("name", "")
    picture = auth_data.get("picture", "")
    
    # Check email whitelist
    if ALLOWED_EMAILS and email not in [e.lower() for e in ALLOWED_EMAILS]:
        raise HTTPException(status_code=403, detail="Email not authorized")
    
    # SHARED HOUSEHOLD: All whitelisted users share the same account
    # This allows multiple family members to input data for the same vehicle
    shared_user_id = "household_shared_account"
    
    # Find or create shared user
    existing_user = await db.users.find_one({"user_id": shared_user_id}, {"_id": 0})
    if existing_user:
        user_id = shared_user_id
    else:
        user_id = shared_user_id
        now = datetime.now(timezone.utc)
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": "Shared Household",
            "picture": picture,
            "created_at": now.isoformat()
        })
        # Initialize default places for new user
        default_places = [
            "Avon Market", "Home Depot", "Lowe's", "Post Office",
            "Photo Session Location", "Manteo", "Nags Head",
            "Elizabeth City"
        ]
        for place_name in default_places:
            await db.places.insert_one({
                "place_id": f"place_{uuid.uuid4().hex[:12]}",
                "user_id": user_id,
                "name": place_name,
                "created_at": now.isoformat()
            })
        # Initialize user settings
        await db.user_settings.insert_one({
            "user_id": user_id,
            "irs_rate": 0.67,
            "irs_rate_updated_at": now.isoformat()
        })
    
    # Create session
    session_token = f"sess_{uuid.uuid4().hex}"
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    # Include session_token in response for mobile browsers where cookies may not persist
    user_doc["session_token"] = session_token
    return user_doc

@api_router.get("/auth/me")
async def get_me(user: User = Depends(get_current_user)):
    """Get current authenticated user."""
    return user.model_dump()

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout and clear session."""
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    response.delete_cookie("session_token", path="/")
    return {"message": "Logged out"}

# ================= TRIPS ROUTES =================

@api_router.get("/trips")
async def get_trips(
    month: Optional[str] = None,
    trip_type: Optional[str] = None,
    category: Optional[str] = None,
    user: User = Depends(get_current_user)
):
    """Get all trips for user with optional filters."""
    query = {"user_id": user.user_id}
    
    if month:
        query["date"] = {"$regex": f"^{month}"}
    if trip_type:
        query["trip_type"] = trip_type
    if category:
        query["category"] = category
    
    trips = await db.trips.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    return trips

@api_router.post("/trips")
async def create_trip(trip_data: TripCreate, user: User = Depends(get_current_user)):
    """Create a new trip."""
    now = datetime.now(timezone.utc)
    
    # Calculate miles based on input method
    miles = 0
    status = trip_data.status
    
    if trip_data.start_odometer is not None and trip_data.end_odometer is not None:
        # Both odometer readings provided - calculate miles
        miles = trip_data.end_odometer - trip_data.start_odometer
        if trip_data.round_trip:
            miles = miles * 2
        status = "complete"
    elif trip_data.start_odometer is not None and trip_data.end_odometer is None:
        # Only start odometer - trip in progress
        miles = 0
        status = "in_progress"
    elif trip_data.miles is not None:
        # Direct miles entry
        miles = trip_data.miles * 2 if trip_data.round_trip else trip_data.miles
        status = "complete"
    
    trip = {
        "trip_id": f"trip_{uuid.uuid4().hex[:12]}",
        "user_id": user.user_id,
        "date": trip_data.date,
        "trip_type": trip_data.trip_type,
        "category": trip_data.category if trip_data.trip_type == "business" else None,
        "destination": trip_data.destination,
        "purpose": trip_data.purpose,
        "miles": miles,
        "round_trip": trip_data.round_trip,
        "start_odometer": trip_data.start_odometer,
        "end_odometer": trip_data.end_odometer,
        "status": status,
        "created_at": now.isoformat(),
        "updated_at": now.isoformat()
    }
    await db.trips.insert_one(trip)
    trip.pop("_id", None)
    return trip

@api_router.get("/trips/{trip_id}")
async def get_trip(trip_id: str, user: User = Depends(get_current_user)):
    """Get a single trip."""
    trip = await db.trips.find_one(
        {"trip_id": trip_id, "user_id": user.user_id},
        {"_id": 0}
    )
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    return trip

@api_router.put("/trips/{trip_id}")
async def update_trip(trip_id: str, trip_data: TripUpdate, user: User = Depends(get_current_user)):
    """Update a trip."""
    existing = await db.trips.find_one({"trip_id": trip_id, "user_id": user.user_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Trip not found")
    
    update_data = {k: v for k, v in trip_data.model_dump().items() if v is not None}
    
    # Handle odometer-based calculation when completing a trip
    start_odo = update_data.get("start_odometer", existing.get("start_odometer"))
    end_odo = update_data.get("end_odometer", existing.get("end_odometer"))
    is_round = update_data.get("round_trip", existing.get("round_trip", False))
    
    if start_odo is not None and end_odo is not None:
        # Calculate miles from odometer readings
        miles = end_odo - start_odo
        if is_round:
            miles = miles * 2
        update_data["miles"] = miles
        update_data["status"] = "complete"
    elif "miles" in update_data:
        # Direct miles update
        base_miles = update_data["miles"]
        update_data["miles"] = base_miles * 2 if is_round else base_miles
        update_data["status"] = "complete"
    
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    if update_data.get("trip_type") == "personal":
        update_data["category"] = None
    
    await db.trips.update_one(
        {"trip_id": trip_id, "user_id": user.user_id},
        {"$set": update_data}
    )
    
    updated = await db.trips.find_one({"trip_id": trip_id}, {"_id": 0})
    return updated

@api_router.delete("/trips/{trip_id}")
async def delete_trip(trip_id: str, user: User = Depends(get_current_user)):
    """Delete a trip."""
    result = await db.trips.delete_one({"trip_id": trip_id, "user_id": user.user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Trip not found")
    return {"message": "Trip deleted"}

# ================= PLACES ROUTES =================

@api_router.get("/places")
async def get_places(user: User = Depends(get_current_user)):
    """Get all saved places for user."""
    places = await db.places.find({"user_id": user.user_id}, {"_id": 0}).sort("name", 1).to_list(100)
    return places

@api_router.post("/places")
async def create_place(place_data: PlaceCreate, user: User = Depends(get_current_user)):
    """Create a new saved place."""
    existing = await db.places.find_one({"user_id": user.user_id, "name": place_data.name})
    if existing:
        raise HTTPException(status_code=400, detail="Place already exists")
    
    place = {
        "place_id": f"place_{uuid.uuid4().hex[:12]}",
        "user_id": user.user_id,
        "name": place_data.name,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.places.insert_one(place)
    place.pop("_id", None)
    return place

@api_router.delete("/places/{place_id}")
async def delete_place(place_id: str, user: User = Depends(get_current_user)):
    """Delete a saved place."""
    result = await db.places.delete_one({"place_id": place_id, "user_id": user.user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Place not found")
    return {"message": "Place deleted"}

@api_router.put("/places/{place_id}")
async def update_place(place_id: str, place_data: PlaceCreate, user: User = Depends(get_current_user)):
    """Update a saved place."""
    result = await db.places.update_one(
        {"place_id": place_id, "user_id": user.user_id},
        {"$set": {"name": place_data.name}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Place not found")
    
    updated = await db.places.find_one({"place_id": place_id}, {"_id": 0})
    return updated

# ================= SETTINGS ROUTES =================

@api_router.get("/settings")
async def get_settings(user: User = Depends(get_current_user)):
    """Get user settings."""
    settings = await db.user_settings.find_one({"user_id": user.user_id}, {"_id": 0})
    if not settings:
        now = datetime.now(timezone.utc)
        settings = {
            "user_id": user.user_id,
            "irs_rate": 0.67,
            "irs_rate_updated_at": now.isoformat()
        }
        await db.user_settings.insert_one(settings)
    return settings

@api_router.put("/settings/irs-rate")
async def update_irs_rate(rate_data: IRSRateUpdate, user: User = Depends(get_current_user)):
    """Update IRS mileage rate."""
    now = datetime.now(timezone.utc)
    await db.user_settings.update_one(
        {"user_id": user.user_id},
        {"$set": {"irs_rate": rate_data.irs_rate, "irs_rate_updated_at": now.isoformat()}},
        upsert=True
    )
    settings = await db.user_settings.find_one({"user_id": user.user_id}, {"_id": 0})
    return settings

# ================= DASHBOARD ROUTES =================

@api_router.get("/dashboard/summary")
async def get_dashboard_summary(year: Optional[int] = None, user: User = Depends(get_current_user)):
    """Get dashboard summary for current year."""
    if not year:
        year = datetime.now().year
    
    year_prefix = str(year)
    trips = await db.trips.find(
        {"user_id": user.user_id, "date": {"$regex": f"^{year_prefix}"}},
        {"_id": 0}
    ).to_list(10000)
    
    settings = await db.user_settings.find_one({"user_id": user.user_id}, {"_id": 0})
    irs_rate = settings.get("irs_rate", 0.67) if settings else 0.67
    
    business_miles = sum(t["miles"] for t in trips if t["trip_type"] == "business")
    personal_miles = sum(t["miles"] for t in trips if t["trip_type"] == "personal")
    total_miles = business_miles + personal_miles
    
    # Monthly breakdown
    monthly = {}
    for trip in trips:
        month = trip["date"][:7]  # YYYY-MM
        if month not in monthly:
            monthly[month] = {"business": 0, "personal": 0}
        monthly[month][trip["trip_type"]] += trip["miles"]
    
    monthly_breakdown = [
        {"month": k, "business_miles": v["business"], "personal_miles": v["personal"]}
        for k, v in sorted(monthly.items())
    ]
    
    return {
        "year": year,
        "business_miles": round(business_miles, 1),
        "personal_miles": round(personal_miles, 1),
        "total_miles": round(total_miles, 1),
        "irs_rate": irs_rate,
        "estimated_deduction": round(business_miles * irs_rate, 2),
        "monthly_breakdown": monthly_breakdown
    }

# ================= EXPORT ROUTES =================

@api_router.get("/export/csv")
async def export_csv(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    user: User = Depends(get_current_user)
):
    """Export trips to CSV."""
    query = {"user_id": user.user_id}
    
    if start_date and end_date:
        query["date"] = {"$gte": start_date, "$lte": end_date}
    elif start_date:
        query["date"] = {"$gte": start_date}
    elif end_date:
        query["date"] = {"$lte": end_date}
    else:
        year = datetime.now().year
        query["date"] = {"$regex": f"^{year}"}
    
    trips = await db.trips.find(query, {"_id": 0}).sort("date", 1).to_list(10000)
    
    settings = await db.user_settings.find_one({"user_id": user.user_id}, {"_id": 0})
    irs_rate = settings.get("irs_rate", 0.67) if settings else 0.67
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Date", "Destination", "Purpose", "Category", "Miles", "Type", "Deduction"])
    
    for trip in trips:
        deduction = round(trip["miles"] * irs_rate, 2) if trip["trip_type"] == "business" else ""
        writer.writerow([
            trip["date"],
            trip["destination"],
            trip["purpose"],
            trip["category"] or "",
            trip["miles"],
            trip["trip_type"],
            deduction
        ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=mileage_export_{datetime.now().strftime('%Y%m%d')}.csv"}
    )

# ================= HEALTH CHECK =================

@api_router.get("/")
async def root():
    return {"message": "MileTrack API", "status": "healthy"}

# Include router and middleware
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
