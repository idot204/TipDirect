from fastapi import FastAPI, APIRouter, Depends, HTTPException, status, UploadFile, File
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
import qrcode
import io
import base64
from openpyxl import load_workbook, Workbook
from openpyxl.styles import Font
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import aiosmtplib
import asyncio


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 30

PLATFORM_ADMIN_EMAIL = "admin@tipdirect.in"
PLATFORM_ADMIN_PASSWORD = "admin@2026"


def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_admin(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        admin_id: str = payload.get("sub")
        if admin_id is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    
    admin = await db.admins.find_one({"id": admin_id}, {"_id": 0})
    if admin is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Admin not found")
    return admin

async def get_platform_admin(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        admin_type: str = payload.get("type")
        admin_id: str = payload.get("sub")
        
        # Hard guard: Must have platform_admin type AND correct admin_id
        if admin_type != "platform_admin" or admin_id != "platform_admin":
            logger.warning(f"Unauthorized access attempt to platform admin endpoint")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, 
                detail="Platform admin access required"
            )
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="Invalid token"
        )
    return True


class AdminSignup(BaseModel):
    email: EmailStr
    password: str

class AdminLogin(BaseModel):
    email: EmailStr
    password: str

class AdminResponse(BaseModel):
    id: str
    email: str
    restaurant_id: Optional[str] = None

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    admin: AdminResponse

class RestaurantCreate(BaseModel):
    name: str
    category: str
    tipping_mode: str
    pooled_upi: Optional[str] = None
    google_review_link: Optional[str] = None

class RestaurantUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    tipping_mode: Optional[str] = None
    pooled_upi: Optional[str] = None
    google_review_link: Optional[str] = None
    is_active: Optional[bool] = None
    plan_type: Optional[str] = None
    review_click_limit: Optional[int] = None
    enforce_review_limit: Optional[bool] = None
    mode_change_used: Optional[bool] = None

class RestaurantResponse(BaseModel):
    id: str
    name: str
    slug: Optional[str] = None
    category: str
    tipping_mode: str
    pooled_upi: Optional[str] = None
    google_review_link: Optional[str] = None
    qr_code: Optional[str] = None
    tip_link: Optional[str] = None
    review_clicks_used: int = 0
    plan_type: Optional[str] = "freemium"
    review_click_limit: Optional[int] = 100
    enforce_review_limit: Optional[bool] = True
    mode_change_used: Optional[bool] = False
    admin_id: str

class StaffCreate(BaseModel):
    name: str
    upi_id: str
    is_active: bool = True
    photo_url: Optional[str] = None

class StaffUpdate(BaseModel):
    name: Optional[str] = None
    upi_id: Optional[str] = None
    is_active: Optional[bool] = None
    photo_url: Optional[str] = None

class StaffResponse(BaseModel):
    id: str
    restaurant_id: str
    name: str
    upi_id: str
    is_active: bool
    photo_url: Optional[str] = None

class TipCreate(BaseModel):
    staff_id: Optional[str] = None
    amount: Optional[float] = None

class FeedbackCreate(BaseModel):
    rating: Optional[int] = None
    comment: Optional[str] = None

class FeedbackResponse(BaseModel):
    id: str
    restaurant_id: str
    rating: Optional[int] = None
    comment: Optional[str] = None
    timestamp: str

class ModeChangeRequest(BaseModel):
    id: str
    restaurant_id: str
    restaurant_name: str
    current_mode: str
    requested_mode: str
    status: str  # pending, approved, rejected
    created_at: str
    reviewed_at: Optional[str] = None

class ModeChangeRequestCreate(BaseModel):
    requested_mode: str

class DashboardStats(BaseModel):
    tips_count: int
    review_clicks_used: int
    review_clicks_limit: int
    plan_type: str = "freemium"
    feedbacks: List[FeedbackResponse]

class GuestRestaurantInfo(BaseModel):
    id: str
    name: str
    slug: str
    category: str
    tipping_mode: str
    pooled_upi: Optional[str] = None
    google_review_link: Optional[str] = None
    review_clicks_available: bool


@api_router.post("/auth/register", response_model=TokenResponse)
async def register(signup: AdminSignup):
    existing = await db.admins.find_one({"email": signup.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")
    
    admin_id = str(uuid.uuid4())
    admin_doc = {
        "id": admin_id,
        "email": signup.email,
        "password_hash": hash_password(signup.password),
        "restaurant_id": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.admins.insert_one(admin_doc)
    
    access_token = create_access_token(data={"sub": admin_id})
    admin_response = AdminResponse(id=admin_id, email=signup.email, restaurant_id=None)
    
    return TokenResponse(access_token=access_token, admin=admin_response)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(login_data: AdminLogin):
    admin = await db.admins.find_one({"email": login_data.email}, {"_id": 0})
    if not admin or not verify_password(login_data.password, admin["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    
    access_token = create_access_token(data={"sub": admin["id"]})
    admin_response = AdminResponse(
        id=admin["id"],
        email=admin["email"],
        restaurant_id=admin.get("restaurant_id")
    )
    
    return TokenResponse(access_token=access_token, admin=admin_response)


def generate_slug(name: str) -> str:
    """Generate URL-friendly slug from restaurant name"""
    import re
    slug = name.lower()
    slug = re.sub(r'[^a-z0-9\s-]', '', slug)
    slug = re.sub(r'[\s-]+', '-', slug)
    slug = slug.strip('-')
    return slug


def generate_qr_code(restaurant_id: str, slug: str, frontend_url: str) -> str:
    url = f"{frontend_url}/{slug}/tips"
    qr = qrcode.QRCode(version=1, box_size=10, border=4)
    qr.add_data(url)
    qr.make(fit=True)
    
    img = qr.make_image(fill_color="black", back_color="white")
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    buffer.seek(0)
    img_str = base64.b64encode(buffer.getvalue()).decode()
    return f"data:image/png;base64,{img_str}"


@api_router.post("/restaurant", response_model=RestaurantResponse)
async def create_restaurant(restaurant: RestaurantCreate, admin=Depends(get_current_admin)):
    existing_restaurant = await db.restaurants.find_one({"admin_id": admin["id"]}, {"_id": 0})
    if existing_restaurant:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Restaurant already exists")
    
    restaurant_id = str(uuid.uuid4())
    slug = generate_slug(restaurant.name)
    
    # Ensure slug is unique
    existing_slug = await db.restaurants.find_one({"slug": slug}, {"_id": 0})
    if existing_slug:
        slug = f"{slug}-{restaurant_id[:8]}"
    
    frontend_url = os.environ.get("FRONTEND_URL", "https://tipconnect.preview.emergentagent.com")
    qr_code = generate_qr_code(restaurant_id, slug, frontend_url)
    tip_link = f"www.tipdirect.in/{slug}/tips"
    
    restaurant_doc = {
        "id": restaurant_id,
        "name": restaurant.name,
        "slug": slug,
        "category": restaurant.category,
        "tipping_mode": restaurant.tipping_mode,
        "pooled_upi": restaurant.pooled_upi,
        "google_review_link": restaurant.google_review_link,
        "qr_code": qr_code,
        "tip_link": tip_link,
        "review_clicks_used": 0,
        "plan_type": "freemium",
        "review_click_limit": 100,
        "enforce_review_limit": True,
        "admin_id": admin["id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.restaurants.insert_one(restaurant_doc)
    await db.admins.update_one({"id": admin["id"]}, {"$set": {"restaurant_id": restaurant_id}})
    
    return RestaurantResponse(**{k: v for k, v in restaurant_doc.items() if k != "created_at"})

@api_router.get("/restaurant/me", response_model=RestaurantResponse)
async def get_my_restaurant(admin=Depends(get_current_admin)):
    if not admin.get("restaurant_id"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    
    restaurant = await db.restaurants.find_one({"id": admin["restaurant_id"]}, {"_id": 0})
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    
    # Migration: Add missing fields to existing restaurants
    needs_update = False
    updates = {}
    
    if "slug" not in restaurant or not restaurant.get("slug"):
        slug = generate_slug(restaurant["name"])
        existing_slug = await db.restaurants.find_one({"slug": slug, "id": {"$ne": restaurant["id"]}}, {"_id": 0})
        if existing_slug:
            slug = f"{slug}-{restaurant['id'][:8]}"
        updates["slug"] = slug
        needs_update = True
    
    if "tip_link" not in restaurant or not restaurant.get("tip_link"):
        slug = updates.get("slug", restaurant.get("slug", generate_slug(restaurant["name"])))
        updates["tip_link"] = f"www.tipdirect.in/{slug}/tips"
        needs_update = True
    
    if "plan_type" not in restaurant:
        updates["plan_type"] = "freemium"
        needs_update = True
    
    if "review_click_limit" not in restaurant:
        updates["review_click_limit"] = 100
        needs_update = True
    
    if "enforce_review_limit" not in restaurant:
        updates["enforce_review_limit"] = True
        needs_update = True
    
    if needs_update:
        await db.restaurants.update_one({"id": admin["restaurant_id"]}, {"$set": updates})
        restaurant.update(updates)
    
    return RestaurantResponse(**{k: v for k, v in restaurant.items() if k != "created_at"})

@api_router.put("/restaurant/me", response_model=RestaurantResponse)
async def update_my_restaurant(update: RestaurantUpdate, admin=Depends(get_current_admin)):
    if not admin.get("restaurant_id"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    if update_data:
        await db.restaurants.update_one({"id": admin["restaurant_id"]}, {"$set": update_data})
    
    restaurant = await db.restaurants.find_one({"id": admin["restaurant_id"]}, {"_id": 0})
    return RestaurantResponse(**{k: v for k, v in restaurant.items() if k != "created_at"})


async def send_email_notification(to_email: str, subject: str, body: str):
    """Send email notification (configure SMTP settings in production)"""
    try:
        smtp_server = os.environ.get('SMTP_SERVER', 'smtp.gmail.com')
        smtp_port = int(os.environ.get('SMTP_PORT', '587'))
        smtp_user = os.environ.get('SMTP_USER', '')
        smtp_password = os.environ.get('SMTP_PASSWORD', '')
        
        if not smtp_user or not smtp_password:
            logger.warning("SMTP credentials not configured, skipping email")
            return False
        
        message = MIMEMultipart()
        message['From'] = smtp_user
        message['To'] = to_email
        message['Subject'] = subject
        message.attach(MIMEText(body, 'html'))
        
        await aiosmtplib.send(
            message,
            hostname=smtp_server,
            port=smtp_port,
            username=smtp_user,
            password=smtp_password,
            start_tls=True
        )
        logger.info(f"Email sent successfully to {to_email}")
        return True
    except Exception as e:
        logger.error(f"Failed to send email: {str(e)}")
        return False


@api_router.post("/staff", response_model=StaffResponse)
async def create_staff(staff: StaffCreate, admin=Depends(get_current_admin)):
    if not admin.get("restaurant_id"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No restaurant found")
    
    staff_id = str(uuid.uuid4())
    staff_doc = {
        "id": staff_id,
        "restaurant_id": admin["restaurant_id"],
        "name": staff.name.strip(),
        "upi_id": staff.upi_id.strip(),
        "is_active": staff.is_active,
        "photo_url": staff.photo_url,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.staff.insert_one(staff_doc)
    
    # Send welcome email notification
    restaurant = await db.restaurants.find_one({"id": admin["restaurant_id"]}, {"_id": 0})
    if restaurant:
        email_body = f"""
        <html>
        <body style="font-family: Arial, sans-serif;">
            <h2 style="color: #047857;">Welcome to {restaurant['name']}!</h2>
            <p>Hi {staff.name},</p>
            <p>You've been added to the TipDirect system for <strong>{restaurant['name']}</strong>.</p>
            <p>Guests can now tip you directly via UPI using our QR codes.</p>
            <p>Your UPI ID registered: <strong>{staff.upi_id}</strong></p>
            <br>
            <p>Best regards,<br>TipDirect Team</p>
        </body>
        </html>
        """
        # Note: In production, get staff email from database or admin
        # For now, send to admin email
        admin_email = admin.get('email')
        if admin_email:
            asyncio.create_task(send_email_notification(
                admin_email,
                f"New Staff Added: {staff.name}",
                email_body
            ))
    
    return StaffResponse(**{k: v for k, v in staff_doc.items() if k != "created_at"})

@api_router.get("/staff/sample-excel")
async def download_sample_excel():
    """Download sample Excel file for staff upload"""
    wb = Workbook()
    ws = wb.active
    ws.title = "Staff List"
    
    # Add headers
    headers = ['Name', 'UPI ID', 'Active']
    ws.append(headers)
    
    # Style headers
    for cell in ws[1]:
        cell.font = Font(bold=True)
    
    # Add sample data
    ws.append(['John Doe', 'john@upi', 'TRUE'])
    ws.append(['Jane Smith', 'jane@upi', 'TRUE'])
    ws.append(['Bob Wilson', 'bob@upi', 'FALSE'])
    
    # Adjust column widths
    ws.column_dimensions['A'].width = 20
    ws.column_dimensions['B'].width = 20
    ws.column_dimensions['C'].width = 10
    
    # Save to bytes
    excel_buffer = io.BytesIO()
    wb.save(excel_buffer)
    excel_buffer.seek(0)
    
    return StreamingResponse(
        excel_buffer,
        media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        headers={'Content-Disposition': 'attachment; filename=staff_upload_sample.xlsx'}
    )

@api_router.post("/staff/bulk")
async def bulk_upload_staff(file: UploadFile = File(...), admin=Depends(get_current_admin)):
    if not admin.get("restaurant_id"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No restaurant found")
    
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid file format. Please upload Excel file")
    
    try:
        contents = await file.read()
        wb = load_workbook(io.BytesIO(contents), data_only=True)
        ws = wb.active
        
        staff_list = []
        for idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            if not row or len(row) < 2:
                continue
            if not row[0] or not row[1]:
                continue
            
            name = str(row[0]).strip()
            upi_id = str(row[1]).strip()
            
            if not name or not upi_id:
                continue
            
            is_active = row[2] if len(row) > 2 and row[2] is not None else True
            if isinstance(is_active, str):
                is_active = is_active.lower() in ['true', 'yes', '1', 'active']
            
            staff_id = str(uuid.uuid4())
            staff_doc = {
                "id": staff_id,
                "restaurant_id": admin["restaurant_id"],
                "name": name,
                "upi_id": upi_id,
                "is_active": bool(is_active),
                "photo_url": None,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            staff_list.append(staff_doc)
        
        if staff_list:
            await db.staff.insert_many(staff_list)
            
            # Send email notification for bulk upload
            restaurant = await db.restaurants.find_one({"id": admin["restaurant_id"]}, {"_id": 0})
            admin_email = admin.get('email')
            if admin_email and restaurant:
                staff_names = ', '.join([s['name'] for s in staff_list[:5]])
                if len(staff_list) > 5:
                    staff_names += f' and {len(staff_list) - 5} more'
                
                email_body = f"""
                <html>
                <body style="font-family: Arial, sans-serif;">
                    <h2 style="color: #047857;">Staff Upload Successful</h2>
                    <p>Hi,</p>
                    <p><strong>{len(staff_list)} staff members</strong> have been successfully added to <strong>{restaurant['name']}</strong>.</p>
                    <p>Staff added: {staff_names}</p>
                    <br>
                    <p>Best regards,<br>TipDirect Team</p>
                </body>
                </html>
                """
                asyncio.create_task(send_email_notification(
                    admin_email,
                    f"{len(staff_list)} Staff Members Added",
                    email_body
                ))
        
        return {"message": f"Successfully uploaded {len(staff_list)} staff members", "count": len(staff_list)}
    
    except Exception as e:
        logger.error(f"Error processing Excel file: {str(e)}")
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Failed to process Excel file: {str(e)}")

@api_router.get("/staff", response_model=List[StaffResponse])
async def get_staff(admin=Depends(get_current_admin)):
    if not admin.get("restaurant_id"):
        return []
    
    staff_list = await db.staff.find({"restaurant_id": admin["restaurant_id"]}, {"_id": 0}).to_list(1000)
    return [StaffResponse(**{k: v for k, v in s.items() if k != "created_at"}) for s in staff_list]

@api_router.put("/staff/{staff_id}", response_model=StaffResponse)
async def update_staff(staff_id: str, update: StaffUpdate, admin=Depends(get_current_admin)):
    if not admin.get("restaurant_id"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No restaurant found")
    
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    if update_data:
        await db.staff.update_one(
            {"id": staff_id, "restaurant_id": admin["restaurant_id"]},
            {"$set": update_data}
        )
    
    staff = await db.staff.find_one({"id": staff_id, "restaurant_id": admin["restaurant_id"]}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff not found")
    
    return StaffResponse(**{k: v for k, v in staff.items() if k != "created_at"})

@api_router.delete("/staff/{staff_id}")
async def delete_staff(staff_id: str, admin=Depends(get_current_admin)):
    if not admin.get("restaurant_id"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No restaurant found")
    
    result = await db.staff.update_one(
        {"id": staff_id, "restaurant_id": admin["restaurant_id"]},
        {"$set": {"is_active": False}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff not found")
    
    return {"message": "Staff deactivated successfully"}


@api_router.get("/guest/{restaurant_id}", response_model=GuestRestaurantInfo)
async def get_guest_restaurant(restaurant_id: str):
    restaurant = await db.restaurants.find_one({"id": restaurant_id}, {"_id": 0})
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    
    review_clicks_used = restaurant.get("review_clicks_used", 0)
    review_click_limit = restaurant.get("review_click_limit", 100)
    enforce_limit = restaurant.get("enforce_review_limit", True)
    
    # Check if review clicks are available based on plan and enforcement
    review_clicks_available = True
    if enforce_limit:
        review_clicks_available = review_clicks_used < review_click_limit
    
    return GuestRestaurantInfo(
        id=restaurant["id"],
        name=restaurant["name"],
        slug=restaurant.get("slug", ""),
        category=restaurant["category"],
        tipping_mode=restaurant["tipping_mode"],
        pooled_upi=restaurant.get("pooled_upi"),
        google_review_link=restaurant.get("google_review_link"),
        review_clicks_available=review_clicks_available
    )

@api_router.get("/guest/slug/{slug}", response_model=GuestRestaurantInfo)
async def get_guest_restaurant_by_slug(slug: str):
    restaurant = await db.restaurants.find_one({"slug": slug}, {"_id": 0})
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    
    review_clicks_used = restaurant.get("review_clicks_used", 0)
    review_click_limit = restaurant.get("review_click_limit", 100)
    enforce_limit = restaurant.get("enforce_review_limit", True)
    
    # Check if review clicks are available based on plan and enforcement
    review_clicks_available = True
    if enforce_limit:
        review_clicks_available = review_clicks_used < review_click_limit
    
    return GuestRestaurantInfo(
        id=restaurant["id"],
        name=restaurant["name"],
        slug=restaurant.get("slug", ""),
        category=restaurant["category"],
        tipping_mode=restaurant["tipping_mode"],
        pooled_upi=restaurant.get("pooled_upi"),
        google_review_link=restaurant.get("google_review_link"),
        review_clicks_available=review_clicks_available
    )

@api_router.get("/guest/{restaurant_id}/staff", response_model=List[StaffResponse])
async def get_guest_staff(restaurant_id: str):
    staff_list = await db.staff.find(
        {"restaurant_id": restaurant_id, "is_active": True},
        {"_id": 0}
    ).to_list(1000)
    return [StaffResponse(**{k: v for k, v in s.items() if k != "created_at"}) for s in staff_list]

@api_router.post("/guest/{restaurant_id}/tip")
async def record_tip(restaurant_id: str, tip: TipCreate):
    restaurant = await db.restaurants.find_one({"id": restaurant_id}, {"_id": 0})
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    
    tip_doc = {
        "id": str(uuid.uuid4()),
        "restaurant_id": restaurant_id,
        "staff_id": tip.staff_id,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    
    await db.tips.insert_one(tip_doc)
    return {"message": "Tip recorded successfully"}

@api_router.post("/guest/{restaurant_id}/feedback")
async def submit_feedback(restaurant_id: str, feedback: FeedbackCreate):
    restaurant = await db.restaurants.find_one({"id": restaurant_id}, {"_id": 0})
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    
    feedback_doc = {
        "id": str(uuid.uuid4()),
        "restaurant_id": restaurant_id,
        "rating": feedback.rating,
        "comment": feedback.comment,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    
    await db.feedbacks.insert_one(feedback_doc)
    return {"message": "Feedback submitted successfully"}

@api_router.post("/guest/{restaurant_id}/review-click")
async def track_review_click(restaurant_id: str):
    restaurant = await db.restaurants.find_one({"id": restaurant_id}, {"_id": 0})
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    
    current_clicks = restaurant.get("review_clicks_used", 0)
    review_click_limit = restaurant.get("review_click_limit", 100)
    enforce_limit = restaurant.get("enforce_review_limit", True)
    
    # Only increment if under limit or enforcement is off
    if not enforce_limit or current_clicks < review_click_limit:
        await db.restaurants.update_one(
            {"id": restaurant_id},
            {"$inc": {"review_clicks_used": 1}}
        )
        return {"message": "Review click tracked"}
    
    return {"message": "Review click limit reached"}


@api_router.get("/dashboard/stats", response_model=DashboardStats)
async def get_dashboard_stats(admin=Depends(get_current_admin)):
    if not admin.get("restaurant_id"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No restaurant found")
    
    tips_count = await db.tips.count_documents({"restaurant_id": admin["restaurant_id"]})
    
    restaurant = await db.restaurants.find_one({"id": admin["restaurant_id"]}, {"_id": 0})
    review_clicks_used = restaurant.get("review_clicks_used", 0) if restaurant else 0
    review_click_limit = restaurant.get("review_click_limit", 100) if restaurant else 100
    plan_type = restaurant.get("plan_type", "freemium") if restaurant else "freemium"
    
    feedbacks = await db.feedbacks.find(
        {"restaurant_id": admin["restaurant_id"]},
        {"_id": 0}
    ).sort("timestamp", -1).limit(50).to_list(50)
    
    feedback_responses = [
        FeedbackResponse(**{k: v for k, v in f.items()})
        for f in feedbacks
    ]
    
    return DashboardStats(
        tips_count=tips_count,
        review_clicks_used=review_clicks_used,
        review_clicks_limit=review_click_limit,
        plan_type=plan_type,
        feedbacks=feedback_responses
    )


# Platform Admin Endpoints
@api_router.post("/platform-admin/login")
async def platform_admin_login(login_data: AdminLogin):
    if login_data.email != PLATFORM_ADMIN_EMAIL or login_data.password != PLATFORM_ADMIN_PASSWORD:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    
    access_token = create_access_token(data={"sub": "platform_admin", "type": "platform_admin"})
    return TokenResponse(
        access_token=access_token,
        admin=AdminResponse(id="platform_admin", email=PLATFORM_ADMIN_EMAIL, restaurant_id=None)
    )

@api_router.get("/platform-admin/insights")
async def get_global_insights(admin=Depends(get_platform_admin)):
    """Get global platform insights"""
    restaurants = await db.restaurants.find({}, {"_id": 0}).to_list(1000)
    
    total_tips = await db.tips.count_documents({})
    total_review_clicks = sum(r.get("review_clicks_used", 0) for r in restaurants)
    active_restaurants = sum(1 for r in restaurants if r.get("is_active", True))
    
    # Get tip amount sum (if stored)
    tips_pipeline = [
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
    ]
    tips_result = await db.tips.aggregate(tips_pipeline).to_list(1)
    total_tips_amount = tips_result[0]["total"] if tips_result else 0
    
    return {
        "total_tips_count": total_tips,
        "total_tips_amount": total_tips_amount,
        "total_review_clicks": total_review_clicks,
        "active_restaurants": active_restaurants,
        "total_restaurants": len(restaurants)
    }

@api_router.get("/platform-admin/restaurants/insights")
async def get_restaurant_insights(admin=Depends(get_platform_admin)):
    """Get detailed insights per restaurant"""
    restaurants = await db.restaurants.find({}, {"_id": 0}).to_list(1000)
    
    result = []
    for restaurant in restaurants:
        tips_count = await db.tips.count_documents({"restaurant_id": restaurant["id"]})
        active_staff_count = await db.staff.count_documents({"restaurant_id": restaurant["id"], "is_active": True})
        
        review_clicks_used = restaurant.get("review_clicks_used", 0)
        review_click_limit = restaurant.get("review_click_limit", 100)
        usage_percentage = (review_clicks_used / review_click_limit * 100) if review_click_limit > 0 else 0
        
        result.append({
            "id": restaurant["id"],
            "name": restaurant["name"],
            "slug": restaurant.get("slug", ""),
            "tips_count": tips_count,
            "review_clicks_used": review_clicks_used,
            "review_click_limit": review_click_limit,
            "usage_percentage": round(usage_percentage, 1),
            "active_staff_count": active_staff_count,
            "plan_type": restaurant.get("plan_type", "freemium"),
            "enforce_review_limit": restaurant.get("enforce_review_limit", True),
            "is_active": restaurant.get("is_active", True),
            "created_at": restaurant.get("created_at")
        })
    
    # Sort by usage percentage descending
    result.sort(key=lambda x: x["usage_percentage"], reverse=True)
    return result


@api_router.get("/platform-admin/restaurants")
async def get_all_restaurants(admin=Depends(get_platform_admin)):
    # Sort by created_at descending (newest first)
    restaurants = await db.restaurants.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    result = []
    for restaurant in restaurants:
        tips_count = await db.tips.count_documents({"restaurant_id": restaurant["id"]})
        active_staff_count = await db.staff.count_documents({"restaurant_id": restaurant["id"], "is_active": True})
        
        # Get last tip date
        last_tip = await db.tips.find_one(
            {"restaurant_id": restaurant["id"]},
            {"_id": 0}
        )
        last_tip_date = last_tip.get("timestamp") if last_tip else None
        
        restaurant["tips_count"] = tips_count
        restaurant["active_staff_count"] = active_staff_count
        restaurant["plan_type"] = restaurant.get("plan_type", "freemium")
        restaurant["review_click_limit"] = restaurant.get("review_click_limit", 100)
        restaurant["enforce_review_limit"] = restaurant.get("enforce_review_limit", True)
        restaurant["mode_change_used"] = restaurant.get("mode_change_used", False)
        restaurant["last_tip_date"] = last_tip_date
        result.append(restaurant)
    
    return result

@api_router.post("/platform-admin/restaurants")
async def create_restaurant_as_admin(restaurant: RestaurantCreate, admin=Depends(get_platform_admin)):
    restaurant_id = str(uuid.uuid4())
    slug = generate_slug(restaurant.name)
    
    # Ensure slug is unique
    existing_slug = await db.restaurants.find_one({"slug": slug}, {"_id": 0})
    if existing_slug:
        slug = f"{slug}-{restaurant_id[:8]}"
    
    frontend_url = os.environ.get("FRONTEND_URL", "https://tipconnect.preview.emergentagent.com")
    qr_code = generate_qr_code(restaurant_id, slug, frontend_url)
    tip_link = f"www.tipdirect.in/{slug}/tips"
    
    restaurant_doc = {
        "id": restaurant_id,
        "name": restaurant.name,
        "slug": slug,
        "category": restaurant.category,
        "tipping_mode": restaurant.tipping_mode,
        "pooled_upi": restaurant.pooled_upi,
        "google_review_link": restaurant.google_review_link,
        "qr_code": qr_code,
        "tip_link": tip_link,
        "review_clicks_used": 0,
        "plan_type": "freemium",
        "review_click_limit": 100,
        "enforce_review_limit": True,
        "admin_id": "platform_admin",
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.restaurants.insert_one(restaurant_doc)
    return {**restaurant_doc, "_id": None}

@api_router.put("/platform-admin/restaurants/{restaurant_id}")
async def update_restaurant_as_admin(restaurant_id: str, update: RestaurantUpdate, admin=Depends(get_platform_admin)):
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    
    if update_data:
        await db.restaurants.update_one({"id": restaurant_id}, {"$set": update_data})
    
    restaurant = await db.restaurants.find_one({"id": restaurant_id}, {"_id": 0})
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    
    return restaurant


# Mode Change Request Endpoints
@api_router.post("/restaurant/mode-change-request")
async def create_mode_change_request(request: ModeChangeRequestCreate, admin=Depends(get_current_admin)):
    """Restaurant admin requests to change tipping mode"""
    if not admin.get("restaurant_id"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No restaurant found")
    
    restaurant = await db.restaurants.find_one({"id": admin["restaurant_id"]}, {"_id": 0})
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    
    # Check if mode change was already used
    if restaurant.get("mode_change_used", False):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Mode change can only be used once. Please contact support.")
    
    # Check if there's already a pending request
    existing_request = await db.mode_change_requests.find_one({
        "restaurant_id": admin["restaurant_id"],
        "status": "pending"
    }, {"_id": 0})
    
    if existing_request:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You already have a pending mode change request")
    
    # Validate the requested mode is different
    if restaurant["tipping_mode"] == request.requested_mode:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Requested mode is same as current mode")
    
    request_id = str(uuid.uuid4())
    request_doc = {
        "id": request_id,
        "restaurant_id": admin["restaurant_id"],
        "restaurant_name": restaurant["name"],
        "current_mode": restaurant["tipping_mode"],
        "requested_mode": request.requested_mode,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "reviewed_at": None
    }
    
    await db.mode_change_requests.insert_one(request_doc)
    
    # Send email to platform admin
    email_body = f"""
    <html>
    <body style="font-family: Arial, sans-serif;">
        <h2 style="color: #d97706;">Mode Change Request</h2>
        <p>A restaurant has requested to change their tipping mode:</p>
        <ul>
            <li><strong>Restaurant:</strong> {restaurant['name']}</li>
            <li><strong>Current Mode:</strong> {restaurant['tipping_mode'].capitalize()}</li>
            <li><strong>Requested Mode:</strong> {request.requested_mode.capitalize()}</li>
        </ul>
        <p>Please review this request in the Platform Admin Dashboard.</p>
        <br>
        <p>Best regards,<br>TipDirect System</p>
    </body>
    </html>
    """
    asyncio.create_task(send_email_notification(
        PLATFORM_ADMIN_EMAIL,
        f"Mode Change Request: {restaurant['name']}",
        email_body
    ))
    
    return {"message": "Mode change request submitted", "request_id": request_id}

@api_router.get("/restaurant/mode-change-request")
async def get_my_mode_change_request(admin=Depends(get_current_admin)):
    """Get current mode change request for the restaurant"""
    if not admin.get("restaurant_id"):
        return None
    
    request = await db.mode_change_requests.find_one({
        "restaurant_id": admin["restaurant_id"]
    }, {"_id": 0})
    
    return request

@api_router.get("/platform-admin/mode-change-requests")
async def get_all_mode_change_requests(admin=Depends(get_platform_admin)):
    """Get all pending mode change requests"""
    requests = await db.mode_change_requests.find(
        {"status": "pending"},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return requests

@api_router.put("/platform-admin/mode-change-requests/{request_id}")
async def handle_mode_change_request(request_id: str, action: str, admin=Depends(get_platform_admin)):
    """Approve or reject a mode change request"""
    if action not in ["approve", "reject"]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid action")
    
    request = await db.mode_change_requests.find_one({"id": request_id}, {"_id": 0})
    if not request:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found")
    
    if request["status"] != "pending":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Request already processed")
    
    new_status = "approved" if action == "approve" else "rejected"
    
    await db.mode_change_requests.update_one(
        {"id": request_id},
        {"$set": {"status": new_status, "reviewed_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    if action == "approve":
        # Update the restaurant's tipping mode and mark mode_change_used
        await db.restaurants.update_one(
            {"id": request["restaurant_id"]},
            {"$set": {
                "tipping_mode": request["requested_mode"],
                "mode_change_used": True
            }}
        )
        
        # Get restaurant admin email for notification
        restaurant = await db.restaurants.find_one({"id": request["restaurant_id"]}, {"_id": 0})
        if restaurant:
            admin_record = await db.admins.find_one({"id": restaurant.get("admin_id")}, {"_id": 0})
            if admin_record and admin_record.get("email"):
                email_body = f"""
                <html>
                <body style="font-family: Arial, sans-serif;">
                    <h2 style="color: #047857;">Mode Change Approved!</h2>
                    <p>Great news! Your request to change tipping mode has been approved.</p>
                    <p><strong>New Mode:</strong> {request['requested_mode'].capitalize()}</p>
                    <p>Please note that mode change can only be used once per restaurant.</p>
                    <br>
                    <p>Best regards,<br>TipDirect Team</p>
                </body>
                </html>
                """
                asyncio.create_task(send_email_notification(
                    admin_record["email"],
                    "Mode Change Approved",
                    email_body
                ))
    
    return {"message": f"Request {new_status}"}


# Inactivity Check & Auto-deactivation
@api_router.get("/platform-admin/check-inactivity")
async def check_restaurant_inactivity(admin=Depends(get_platform_admin)):
    """Check and process restaurant inactivity"""
    now = datetime.now(timezone.utc)
    ten_days_ago = now - timedelta(days=10)
    thirty_days_ago = now - timedelta(days=30)
    
    restaurants = await db.restaurants.find({"is_active": {"$ne": False}}, {"_id": 0}).to_list(1000)
    
    reminders_sent = []
    deactivated = []
    
    for restaurant in restaurants:
        # Get last tip for this restaurant
        last_tip = await db.tips.find_one(
            {"restaurant_id": restaurant["id"]},
            {"_id": 0}
        )
        
        # Get restaurant creation date
        created_at = restaurant.get("created_at")
        if created_at:
            created_date = datetime.fromisoformat(created_at.replace('Z', '+00:00'))
        else:
            created_date = now  # Assume created today if no date
        
        # Determine last activity date
        if last_tip and last_tip.get("timestamp"):
            last_activity = datetime.fromisoformat(last_tip["timestamp"].replace('Z', '+00:00'))
        else:
            last_activity = created_date
        
        # Check for 30 days inactivity -> auto-deactivate
        if last_activity < thirty_days_ago:
            await db.restaurants.update_one(
                {"id": restaurant["id"]},
                {"$set": {"is_active": False, "deactivated_reason": "30_day_inactivity"}}
            )
            deactivated.append(restaurant["name"])
            
            # Send deactivation email
            admin_record = await db.admins.find_one({"id": restaurant.get("admin_id")}, {"_id": 0})
            if admin_record and admin_record.get("email"):
                email_body = f"""
                <html>
                <body style="font-family: Arial, sans-serif;">
                    <h2 style="color: #dc2626;">Restaurant Deactivated</h2>
                    <p>Your restaurant <strong>{restaurant['name']}</strong> has been automatically deactivated due to 30 days of inactivity.</p>
                    <p>Please contact TipDirect support to reactivate your account.</p>
                    <br>
                    <p>Best regards,<br>TipDirect Team</p>
                </body>
                </html>
                """
                asyncio.create_task(send_email_notification(
                    admin_record["email"],
                    f"Restaurant Deactivated: {restaurant['name']}",
                    email_body
                ))
        
        # Check for 10 days inactivity -> send reminder (but not if already sent recently)
        elif last_activity < ten_days_ago:
            # Check if reminder was already sent
            last_reminder = restaurant.get("last_inactivity_reminder")
            should_send = True
            if last_reminder:
                reminder_date = datetime.fromisoformat(last_reminder.replace('Z', '+00:00'))
                if now - reminder_date < timedelta(days=7):  # Don't spam, send once per week
                    should_send = False
            
            if should_send:
                reminders_sent.append(restaurant["name"])
                
                await db.restaurants.update_one(
                    {"id": restaurant["id"]},
                    {"$set": {"last_inactivity_reminder": now.isoformat()}}
                )
                
                # Send reminder to restaurant admin
                admin_record = await db.admins.find_one({"id": restaurant.get("admin_id")}, {"_id": 0})
                if admin_record and admin_record.get("email"):
                    email_body = f"""
                    <html>
                    <body style="font-family: Arial, sans-serif;">
                        <h2 style="color: #d97706;">Inactivity Reminder</h2>
                        <p>We noticed there hasn't been any tipping activity at <strong>{restaurant['name']}</strong> for the past 10 days.</p>
                        <p>Please note that restaurants with no tips for 30 days will be automatically deactivated.</p>
                        <p>If you need any assistance, please contact TipDirect support.</p>
                        <br>
                        <p>Best regards,<br>TipDirect Team</p>
                    </body>
                    </html>
                    """
                    asyncio.create_task(send_email_notification(
                        admin_record["email"],
                        f"Activity Reminder: {restaurant['name']}",
                        email_body
                    ))
    
    # Send summary to platform admin
    if reminders_sent or deactivated:
        summary_body = f"""
        <html>
        <body style="font-family: Arial, sans-serif;">
            <h2 style="color: #d97706;">Inactivity Report</h2>
            <h3>Reminders Sent ({len(reminders_sent)}):</h3>
            <ul>{''.join(f'<li>{name}</li>' for name in reminders_sent) or '<li>None</li>'}</ul>
            <h3>Auto-Deactivated ({len(deactivated)}):</h3>
            <ul>{''.join(f'<li>{name}</li>' for name in deactivated) or '<li>None</li>'}</ul>
            <br>
            <p>Best regards,<br>TipDirect System</p>
        </body>
        </html>
        """
        asyncio.create_task(send_email_notification(
            PLATFORM_ADMIN_EMAIL,
            "Restaurant Inactivity Report",
            summary_body
        ))
    
    return {
        "reminders_sent": reminders_sent,
        "deactivated": deactivated
    }


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
