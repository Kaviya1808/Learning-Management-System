# 🎓 EduLearn LMS — Learning Management System

A **production-ready, full-featured Learning Management System** built with Node.js, Express.js, MongoDB, EJS, and Bootstrap Icons. Supports three user roles: **Admin**, **Instructor**, and **Student**.

---

## 📋 Table of Contents
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Running the App](#running-the-app)
- [Demo Accounts](#demo-accounts)
- [API Routes](#api-routes)
- [Database Models](#database-models)

---

## ✨ Features

### 👑 Admin
- Dashboard with system statistics (users, courses, enrollments, certificates)
- Manage all users: create, activate/deactivate, delete
- View and manage all courses
- Assign instructors to courses
- View enrollment reports and student progress analytics

### 👨‍🏫 Instructor
- Dashboard with course and student overview
- Create, edit, publish/unpublish courses
- Add course modules and materials (video, PDF, links, text)
- Create and manage assignments with grading
- Build quizzes with multiple-choice, true/false questions
- Mark student attendance per session
- Grade student submissions with feedback

### 🎓 Student
- Dashboard with enrolled courses and upcoming assignments
- Browse and enroll in published courses (with filters)
- Access course learning content (videos, PDFs, links, text)
- Track completion progress per material and overall
- Submit assignments (with deadline enforcement)
- Take timed quizzes with instant results
- View attendance records per course
- View all grades (assignments + quizzes)
- Download printable certificates upon completion
- Certificate public verification page

---

## 🛠 Tech Stack

| Layer        | Technology                          |
|--------------|-------------------------------------|
| Runtime      | Node.js 18+                         |
| Framework    | Express.js 4.x                      |
| Database     | MongoDB + Mongoose 7.x              |
| Auth         | JWT + bcryptjs                      |
| View Engine  | EJS (Embedded JavaScript Templates) |
| Styling      | Custom CSS + Bootstrap Icons        |
| Architecture | MVC (Model-View-Controller)         |

---

## 📁 Project Structure

```
lms/
├── config/
│   ├── database.js        # MongoDB connection
│   └── seed.js            # Demo data seeder
├── controllers/
│   ├── authController.js
│   ├── adminController.js
│   ├── instructorController.js
│   └── studentController.js
├── middleware/
│   ├── auth.js            # JWT protect + authorize
│   └── error.js           # Global error handler
├── models/
│   ├── User.js
│   ├── Course.js
│   ├── Enrollment.js
│   ├── Assignment.js
│   ├── Quiz.js
│   ├── Attendance.js
│   └── Certificate.js
├── routes/
│   ├── auth.js
│   ├── admin.js
│   ├── instructor.js
│   └── student.js
├── public/
│   ├── css/main.css
│   └── js/main.js
├── views/
│   ├── home.ejs
│   ├── error.ejs
│   ├── verify-certificate.ejs
│   ├── shared/            # head, topbar, sidebar, footer
│   ├── auth/              # login, register
│   ├── admin/             # dashboard, users, courses, reports
│   ├── instructor/        # dashboard, courses, assignments, quizzes, attendance
│   └── student/           # dashboard, courses, learn, assignments, quizzes, grades, certificates
├── .env
├── package.json
└── server.js
```

---

## ✅ Prerequisites

Make sure you have installed:
- **Node.js** v18 or higher — [Download](https://nodejs.org)
- **MongoDB** Community Server (local) — [Download](https://www.mongodb.com/try/download/community)
  - OR use **MongoDB Atlas** (cloud, free tier available)
- **npm** (comes with Node.js)

---

## 🚀 Installation

### Step 1: Extract the Project
```bash
unzip edulearn-lms.zip
cd lms
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Configure Environment
Edit the `.env` file (already included):
```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/lms_db
JWT_SECRET=your_super_secret_key_change_this
SESSION_SECRET=your_session_secret_change_this
```

> 💡 For MongoDB Atlas: replace `MONGODB_URI` with your Atlas connection string.

### Step 4: Start MongoDB (if using local)
```bash
# macOS/Linux
mongod

# Windows (as service, usually auto-starts)
net start MongoDB
```

### Step 5: Seed Demo Data (Recommended)
```bash
npm run seed
```
This creates demo accounts and sample courses.

---

## ▶️ Running the App

### Development (with auto-reload)
```bash
npm run dev
```

### Production
```bash
npm start
```

Open your browser: **http://localhost:3000**

---

## 🔑 Demo Accounts

| Role       | Email                  | Password |
|------------|------------------------|----------|
| 👑 Admin   | admin@lms.com          | admin123 |
| 👨‍🏫 Instructor | instructor@lms.com | pass123  |
| 🎓 Student | student@lms.com        | pass123  |

---

## 🛣 API Routes

### Auth
| Method | Route             | Description      |
|--------|-------------------|------------------|
| GET    | `/auth/login`     | Login page       |
| POST   | `/auth/login`     | Process login    |
| GET    | `/auth/register`  | Register page    |
| POST   | `/auth/register`  | Process register |
| GET    | `/auth/logout`    | Logout           |

### Admin (requires admin role)
| Method | Route                         | Description              |
|--------|-------------------------------|--------------------------|
| GET    | `/admin/dashboard`            | Admin dashboard          |
| GET    | `/admin/users`                | List users               |
| POST   | `/admin/users`                | Create user              |
| POST   | `/admin/users/:id/toggle`     | Activate/deactivate user |
| DELETE | `/admin/users/:id`            | Delete user              |
| GET    | `/admin/courses`              | List all courses         |
| POST   | `/admin/courses/:id/assign`   | Assign instructor        |
| GET    | `/admin/reports`              | View reports             |

### Instructor (requires instructor role)
| Method | Route                                          | Description        |
|--------|------------------------------------------------|--------------------|
| GET    | `/instructor/dashboard`                        | Dashboard          |
| GET    | `/instructor/courses`                          | My courses         |
| POST   | `/instructor/courses`                          | Create course      |
| POST   | `/instructor/courses/:id`                      | Update course      |
| POST   | `/instructor/courses/:id/modules`              | Add module         |
| POST   | `/instructor/courses/:id/modules/:mid/materials` | Add material     |
| GET    | `/instructor/assignments`                      | List assignments   |
| POST   | `/instructor/assignments`                      | Create assignment  |
| POST   | `/instructor/assignments/:id/grade/:sid`       | Grade submission   |
| GET    | `/instructor/quizzes`                          | List quizzes       |
| POST   | `/instructor/quizzes`                          | Create quiz        |
| GET    | `/instructor/attendance`                       | Attendance page    |
| POST   | `/instructor/attendance`                       | Mark attendance    |

### Student (requires login)
| Method | Route                            | Description          |
|--------|----------------------------------|----------------------|
| GET    | `/student/dashboard`             | Dashboard            |
| GET    | `/student/courses`               | Browse courses       |
| GET    | `/student/courses/:id`           | Course details       |
| POST   | `/student/courses/:id/enroll`    | Enroll in course     |
| GET    | `/student/courses/:id/learn`     | Learning page        |
| POST   | `/student/courses/:id/progress`  | Update progress      |
| GET    | `/student/assignments`           | View assignments     |
| POST   | `/student/assignments/:id/submit`| Submit assignment    |
| GET    | `/student/quizzes`               | View quizzes         |
| GET    | `/student/quizzes/:id/take`      | Take quiz            |
| POST   | `/student/quizzes/:id/submit`    | Submit quiz          |
| GET    | `/student/grades`                | View grades          |
| GET    | `/student/attendance`            | View attendance      |
| GET    | `/student/certificates`          | View certificates    |
| GET    | `/student/certificates/:id/download` | Download cert   |

---

## 🗄 Database Models

- **User** — name, email, password (hashed), role, notifications, enrolled courses
- **Course** — title, description, modules/materials, instructor, category, level, status
- **Enrollment** — student, course, progress, completed materials, status
- **Assignment** — title, description, due date, max points, submissions with grades
- **Quiz** — questions (MC/TF/short), attempts, passing score, timer
- **Attendance** — session records with present/absent/late/excused status
- **Certificate** — unique ID, student, course, issue date, verifiable at `/verify/:id`

---

## 🔐 Security Features
- Passwords hashed with **bcryptjs** (12 salt rounds)
- **JWT tokens** in HttpOnly cookies (7-day expiry)
- Role-based access control middleware
- Input validation and sanitization
- Mongoose schema-level validation
- CSRF protection via same-site cookies

---

## 📸 Pages

| Page                  | Route                        |
|-----------------------|------------------------------|
| Home / Landing        | `/`                          |
| Login                 | `/auth/login`                |
| Register              | `/auth/register`             |
| Admin Dashboard       | `/admin/dashboard`           |
| Instructor Dashboard  | `/instructor/dashboard`      |
| Student Dashboard     | `/student/dashboard`         |
| Browse Courses        | `/student/courses`           |
| Course Details        | `/student/courses/:id`       |
| Course Learning       | `/student/courses/:id/learn` |
| Quiz Interface        | `/student/quizzes/:id/take`  |
| Certificate View      | `/student/certificates/:id/download` |
| Verify Certificate    | `/verify/:certificateNumber` |

---

## 💡 Tips

- Run `npm run seed` after any database reset to recreate demo data
- Change `JWT_SECRET` and `SESSION_SECRET` to random strings in production
- For file uploads, create a `public/uploads` folder
- Set `NODE_ENV=production` in `.env` for production error handling

---

**Built with ❤️ using Node.js + Express + MongoDB**
