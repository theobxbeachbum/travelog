# MileTrack - Mileage Tracking App PRD

## Original Problem Statement
Build a mobile-friendly mileage tracking web app for a self-employed photographer/publisher with:
- Emergent-managed Google social login with email whitelist
- Trip Entry (date, trip type, category, destination, purpose, mileage via direct/odometer, round trip)
- Trip Log with filters (month, type, category)
- Dashboard/Summary with year totals, monthly breakdown, IRS rate setting
- Saved Places Management
- CSV Export
- Auto light/dark theme following system preference

## User Personas
- **Primary**: Self-employed photographer/publisher tracking business mileage for tax deductions
- **Secondary**: Household members with separate accounts

## Core Requirements (Static)
1. Authentication via Emergent Google OAuth with email whitelist
2. Trip CRUD with business/personal categorization
3. Mileage calculation (direct entry or odometer readings)
4. Round trip toggle (doubles miles)
5. IRS rate management for tax deduction estimates
6. Saved places management per user
7. CSV export with date range selection
8. Mobile-first responsive design

## What's Been Implemented (Jan 21, 2026)
- [x] Emergent Google OAuth authentication with email whitelist
- [x] Trip Entry page with all form elements (date, type, category, destination, purpose, miles, round trip)
- [x] Odometer vs Direct mileage input toggle
- [x] Trip Log with filters (month, type, category)
- [x] Edit/Delete trips via drawer interface
- [x] Dashboard with year summary (business/personal/total miles, estimated deduction)
- [x] Monthly breakdown table
- [x] User-editable IRS mileage rate
- [x] Saved Places CRUD management
- [x] CSV export with date range
- [x] Bottom navigation (Entry, Log, Summary, Settings, Logout)
- [x] Auto light/dark theme following system preference
- [x] Mobile-first responsive UI with large touch targets
- [x] Professional utility aesthetic with Manrope/IBM Plex Sans/JetBrains Mono fonts

## Tech Stack
- **Frontend**: React 19, Tailwind CSS, Shadcn UI, Sonner toasts
- **Backend**: FastAPI, Motor (async MongoDB)
- **Database**: MongoDB
- **Auth**: Emergent Google OAuth

## Prioritized Backlog
### P0 (Done)
- All core features implemented

### P1 (Future Enhancements)
- Trip templates for frequent routes
- GPS-based automatic mileage tracking
- Multiple vehicles support
- Receipt/photo attachments
- Trip reminders

### P2 (Nice to Have)
- Trip route visualization
- Annual report generation (PDF)
- Multi-year comparison
- Integration with accounting software

## Next Action Items
1. User should add their email to ALLOWED_EMAILS in backend/.env to restrict access
2. Test with real Google OAuth flow
3. Consider adding trip templates for frequent destinations
