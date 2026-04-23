# MileTrack - Mileage Tracking App

A mobile-friendly mileage tracking web app for self-employed professionals.

## Features
- Google OAuth authentication (restricted to whitelisted emails)
- Trip entry with odometer or direct miles input
- Start trips and complete them later
- Business/Personal trip categorization
- Dashboard with yearly summaries and tax deduction estimates
- CSV export
- Saved places management
- Shared household data

## Local Development

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn server:app --reload --port 8001
```

### Frontend
```bash
cd frontend
yarn install
yarn start
```

## Environment Variables

### Backend (.env or Railway/hosting)
```
MONGO_URL=mongodb+srv://username:password@cluster.mongodb.net/miletrack
DB_NAME=miletrack
ALLOWED_EMAILS=email1@gmail.com,email2@gmail.com
CORS_ORIGINS=https://your-frontend-domain.com
```

### Frontend (.env)
```
REACT_APP_BACKEND_URL=https://your-backend-domain.com
```

## Railway Deployment

### Option 1: Monorepo (Backend only on Railway, Frontend on Vercel/Netlify)
1. Push to GitHub
2. Connect repo to Railway
3. Set environment variables in Railway dashboard
4. Deploy backend
5. Deploy frontend separately to Vercel/Netlify

### Option 2: Two Railway Services
1. Create two services in Railway project
2. Backend service: Uses root railway.json
3. Frontend service: Set build command `cd frontend && yarn build` and start with static server

### MongoDB Setup
1. Create free cluster at https://mongodb.com/atlas
2. Get connection string
3. Add to MONGO_URL environment variable
4. Whitelist Railway IPs (or allow all: 0.0.0.0/0)

## Tech Stack
- **Frontend**: React, Tailwind CSS, Shadcn UI
- **Backend**: FastAPI, Motor (async MongoDB)
- **Database**: MongoDB
- **Auth**: Emergent Google OAuth
