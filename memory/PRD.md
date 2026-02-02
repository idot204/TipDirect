# TipDirect - Product Requirements Document

## Overview
TipDirect is a web-based SaaS application for UPI-based digital tipping via QR codes, designed for restaurants and cafés in India.

## Core Purpose
- Enable direct UPI tips to staff via QR codes
- Allow restaurants to optionally collect guest feedback and Google review prompts
- Tips go directly to staff UPI IDs or a pooled UPI

## User Roles

### 1. Restaurant Admin
- Onboards their restaurant
- Manages staff (add, edit, bulk upload via Excel)
- Configures tipping mode (Individual/Pooled)
- Views dashboard with stats
- Can request mode change (once only, requires Platform Admin approval)

### 2. Guest (No Login Required)
- Scans QR code or uses dictatable link
- Selects server (if individual mode)
- Tips via UPI deep link
- Optionally views Google Review link

### 3. Platform Admin (Super Admin)
- URL: `/admin`
- Credentials: `admin@tipdirect.in` / `admin@2026`
- Manages all restaurants
- Approves/rejects mode change requests
- Views global insights
- Controls freemium plans and feature limits
- Monitors restaurant inactivity

## Implemented Features

### Authentication
- [x] JWT-based email/password for Restaurant Admins
- [x] Hardcoded credentials for Platform Admin
- [x] Show/hide password toggle
- [x] Role-based access control (guards on frontend and backend)

### Restaurant Management
- [x] Create restaurant with name, category, tipping mode
- [x] Generate unique QR code
- [x] Dictatable tip link (www.tipdirect.in/{slug}/tips)
- [x] Staff management (manual add, bulk Excel upload)
- [x] Download sample Excel template
- [x] Email notifications for new staff

### Tipping Mode Change (New - Dec 2025)
- [x] Restaurant admin can request mode change from Staff tab
- [x] Platform admin approval required
- [x] Mode change allowed only once per restaurant
- [x] Status tracking (pending/approved/rejected)
- [x] Email notifications for approvals

### Guest Tipping Flow
- [x] Server selection (individual mode)
- [x] Bill range-based tip suggestions
- [x] Custom tip amount input
- [x] UPI deep link payment
- [x] Confirmation screen with correct tip amount display
- [x] Google Review redirect (if within limit)

### Platform Admin Dashboard
- [x] Global insights (total tips, review clicks, restaurants)
- [x] Restaurant list sorted by creation date (newest first)
- [x] Mode change requests tab with approve/reject
- [x] Plan management (Freemium/Paid/Pilot)
- [x] Review limit enforcement control
- [x] Inactivity monitoring (10 days = reminder, 30 days = auto-deactivate)

### QR Code Features (New - Dec 2025)
- [x] Download QR code
- [x] Print QR code with restaurant name and tip link

### Freemium Model
- [x] Tipping always allowed
- [x] Google Review link hidden after configurable limit
- [x] Default 100 clicks for Freemium plan

## Tech Stack
- **Frontend:** React, react-router-dom, Tailwind CSS, Shadcn/UI
- **Backend:** Python, FastAPI, Pydantic
- **Database:** MongoDB

## Database Collections
- `admins` - Restaurant admin accounts
- `restaurants` - Restaurant profiles and settings
- `staff` - Staff members
- `tips` - Tip records
- `feedbacks` - Guest feedback
- `mode_change_requests` - Mode change requests queue

## API Endpoints

### Auth
- POST /api/auth/register
- POST /api/auth/login

### Restaurant
- POST /api/restaurant
- GET /api/restaurant/me
- PUT /api/restaurant/me
- POST /api/restaurant/mode-change-request
- GET /api/restaurant/mode-change-request

### Staff
- POST /api/staff
- POST /api/staff/bulk
- GET /api/staff
- PUT /api/staff/{id}
- GET /api/staff/sample-excel

### Guest
- GET /api/guest/{restaurant_id}
- GET /api/guest/slug/{slug}
- GET /api/guest/{restaurant_id}/staff
- POST /api/guest/{restaurant_id}/tip
- POST /api/guest/{restaurant_id}/review-click

### Platform Admin
- POST /api/platform-admin/login
- GET /api/platform-admin/insights
- GET /api/platform-admin/restaurants
- PUT /api/platform-admin/restaurants/{id}
- GET /api/platform-admin/mode-change-requests
- PUT /api/platform-admin/mode-change-requests/{id}
- GET /api/platform-admin/check-inactivity

## Backlog / Future Tasks

### P1 - High Priority
- [ ] Actual photo file uploads for staff (currently URL-only)
- [ ] Scheduled inactivity check (cron job instead of manual)

### P2 - Medium Priority
- [ ] Analytics export (CSV) for Platform Admin
- [ ] Plan change history/audit log
- [ ] Search and filtering for Platform Admin dashboard
- [ ] Show admin email in Platform Admin restaurant list

### P3 - Low Priority
- [ ] Staff performance metrics
- [ ] Multi-language support
- [ ] Mobile app version

## Testing
- Test reports: `/app/test_reports/`
- Backend tests: `/app/backend/tests/test_tipdirect_features.py`

## Last Updated
December 2, 2025
