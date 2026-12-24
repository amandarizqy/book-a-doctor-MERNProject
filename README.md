# Book a Doctor

A MERN web app for booking doctor appointments and following the clinic queue, so patients know when to arrive instead of just waiting in line. The user interface is in Indonesian.

## Features

**Patients**
- Search doctors by specialty, clinic, and available date
- Book, reschedule, and cancel appointments
- See their queue number and estimated entry time
- Upload medical files (PDF, JPG, PNG, up to 5 MB each, 5 per appointment)
- View and download visit records and prescriptions

**Doctors**
- Upload STR and SIP licenses for verification
- Set a weekly practice schedule
- Manage today's queue and review patient files
- Write visit records and book follow-up visits

**Admins**
- Approve or reject doctor applications
- Monitor appointments and override their status with a reason
- View the audit log

In-app notifications are built in. Email notifications are sent when SMTP is configured.

## Tech Stack

- **Frontend:** React, React Router, Vite, Socket.IO client
- **Backend:** Node.js, Express, Socket.IO, Multer, Nodemailer
- **Database:** MongoDB with Mongoose (files are stored in GridFS)
- **Auth:** JSON Web Tokens and bcrypt

## Getting Started

### Prerequisites

- Node.js 20.19+ or 22.12+
- A MongoDB database (local or MongoDB Atlas)

### 1. Clone the repository

```bash
git clone https://github.com/amandarizqy/book-a-doctor-MERNProject.git
cd book-a-doctor-MERNProject
```

### 2. Set up the server

```bash
cd server
npm install
```

Create a `server/.env` file:

```env
# Required
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=a_long_random_string

# Optional
PORT=5000
CLIENT_URL=http://localhost:5173
ADMIN_INVITE_CODE=code_required_to_register_as_admin
CLINIC_UTC_OFFSET=+07:00

# Optional, for email notifications
SMTP_HOST=
SMTP_PORT=465
SMTP_USER=
SMTP_PASS=
```

Create the collections and indexes, then start the server:

```bash
npm run db:setup
node server.js
```

### 3. Set up the client

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173.

If the API runs somewhere else, create `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

## Testing

With the server running, run these from the `server` folder:

```bash
node scripts/test-auth.js
node scripts/test-sprint3.js
node scripts/test-sprint4.js
```

> **Warning:** these scripts create real data, including admin accounts. Use a test database. The sprint 3 and 4 scripts need `ADMIN_INVITE_CODE`, and all three expect the server on port 5000.

## Project Structure

```
client/
  src/
    pages/       React pages and components
    styles.css   All styling
server/
  config/        Database connection
  middleware/    Authentication and role checks
  models/        Mongoose schemas
  routes/        API endpoints
  scripts/       Database setup and test scripts
  utils/         Shared helpers (queue, notifications, licenses)
  server.js      Entry point
```