// config/seed.js
// Seed script — creates demo admin, instructor, student, and sample courses
// Safe by default: skips if data already exists.
// To force wipe and re-seed: node config/seed.js --force

require('dotenv').config();
const mongoose    = require('mongoose');
const User        = require('../models/User');
const Course      = require('../models/Course');
const Enrollment  = require('../models/Enrollment');
const Assignment  = require('../models/Assignment');
const Quiz        = require('../models/Quiz');
const Attendance  = require('../models/Attendance');
const Certificate = require('../models/Certificate');
const Notification = require('../models/Notification');

const connectDB = async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/lms_db');
  console.log('✅ Connected to MongoDB');
};

const seed = async () => {
  await connectDB();

  const forceReseed = process.argv.includes('--force');

  // ── Safety check: skip seeding if real data already exists ──────────────
  if (!forceReseed) {
    const existingUsers   = await User.countDocuments({});
    const existingCourses = await Course.countDocuments({});
    if (existingUsers > 0 || existingCourses > 0) {
      console.log(`
╔═══════════════════════════════════════════════════════╗
║  ⚠️  DATA ALREADY EXISTS — SEED SKIPPED               ║
║                                                       ║
║  Your courses, assignments & quizzes are safe.        ║
║                                                       ║
║  To force a fresh seed and WIPE ALL DATA, run:        ║
║    node config/seed.js --force                        ║
╚═══════════════════════════════════════════════════════╝
      `);
      await mongoose.disconnect();
      process.exit(0);
    }
  }

  console.log('🌱 Seeding database...');

  // Clear ALL collections to avoid orphaned records
  await User.deleteMany({});
  await Course.deleteMany({});
  await Enrollment.deleteMany({});
  await Assignment.deleteMany({});
  await Quiz.deleteMany({});
  await Attendance.deleteMany({});
  await Certificate.deleteMany({});
  await Notification.deleteMany({});

  // ─── Create Users ───────────────────────────────
  const admin = await User.create({
    name: 'Admin User',
    email: 'admin@lms.com',
    password: 'admin123',
    role: 'admin',
    bio: 'System administrator'
  });

  const instructor = await User.create({
    name: 'Dr. Sarah Johnson',
    email: 'instructor@lms.com',
    password: 'pass123',
    role: 'instructor',
    bio: 'Senior Software Engineer with 10+ years of experience in web development and cloud technologies.',
    expertise: ['JavaScript', 'Node.js', 'React', 'MongoDB'],
    qualifications: 'Ph.D. Computer Science, MIT'
  });

  const instructor2 = await User.create({
    name: 'Prof. Mark Williams',
    email: 'mark@lms.com',
    password: 'pass123',
    role: 'instructor',
    bio: 'Business strategy consultant and MBA professor with expertise in entrepreneurship.',
    expertise: ['Business Strategy', 'Marketing', 'Finance'],
    qualifications: 'MBA, Harvard Business School'
  });

  const student = await User.create({
    name: 'Alex Chen',
    email: 'student@lms.com',
    password: 'pass123',
    role: 'student',
    bio: 'Passionate learner interested in technology and business'
  });

  const student2 = await User.create({
    name: 'Maria Garcia',
    email: 'maria@lms.com',
    password: 'pass123',
    role: 'student'
  });

  console.log('✅ Users created');

  // ─── Create Courses ──────────────────────────────
  const course1 = await Course.create({
    title: 'Complete Node.js & Express.js Bootcamp',
    description: 'Master backend web development with Node.js, Express.js, MongoDB, and RESTful APIs.',
    shortDescription: 'Full-stack Node.js development from beginner to advanced',
    instructor: instructor._id,
    category: 'Technology',
    level: 'Intermediate',
    price: 0,
    duration: 24,
    status: 'published',
    tags: ['nodejs', 'express', 'mongodb', 'backend', 'javascript'],
    objectives: ['Build RESTful APIs', 'Connect to MongoDB', 'Implement JWT auth', 'Deploy apps'],
    prerequisites: ['Basic JavaScript knowledge'],
    modules: [
      {
        title: 'Introduction to Node.js',
        description: 'Get started with Node.js fundamentals',
        order: 0,
        materials: [
          { title: 'What is Node.js?', type: 'video', url: 'https://www.youtube.com/watch?v=TlB_eWDSMt4', duration: 15, order: 0 },
          { title: 'Setting Up Your Environment', type: 'text', content: 'Install Node.js from nodejs.org.', order: 1 }
        ]
      },
      {
        title: 'Express.js Fundamentals',
        description: 'Learn to build web servers with Express',
        order: 1,
        materials: [
          { title: 'Express.js Crash Course', type: 'video', url: 'https://www.youtube.com/watch?v=L72fhGm1tfE', duration: 45, order: 0 }
        ]
      },
      {
        title: 'MongoDB & Mongoose',
        description: 'Database integration with MongoDB',
        order: 2,
        materials: [
          { title: 'MongoDB Basics', type: 'video', url: 'https://www.youtube.com/watch?v=pWbMrx5rVBE', duration: 30, order: 0 }
        ]
      }
    ]
  });

  const course2 = await Course.create({
    title: 'Business Strategy & Entrepreneurship',
    description: 'Learn to build and scale successful businesses.',
    shortDescription: 'Launch and grow your business with proven strategies',
    instructor: instructor2._id,
    category: 'Business',
    level: 'Beginner',
    price: 49.99,
    duration: 16,
    status: 'published',
    tags: ['business', 'startup', 'entrepreneurship'],
    objectives: ['Validate business ideas', 'Build a business plan'],
    prerequisites: ['No prior business experience needed'],
    modules: [
      {
        title: 'Finding Your Business Idea',
        order: 0,
        materials: [
          { title: 'Idea Validation Framework', type: 'video', url: 'https://www.youtube.com/watch?v=ZoqgAy3h4OM', duration: 20, order: 0 }
        ]
      }
    ]
  });

  const course3 = await Course.create({
    title: 'UI/UX Design Fundamentals',
    description: 'Learn the principles of great user interface and user experience design.',
    shortDescription: 'Design stunning user interfaces from scratch',
    instructor: instructor._id,
    category: 'Design',
    level: 'Beginner',
    price: 0,
    duration: 12,
    status: 'published',
    tags: ['design', 'ui', 'ux', 'figma'],
    objectives: ['Master Figma', 'Understand design principles'],
    prerequisites: ['No experience needed'],
    modules: []
  });

  console.log('✅ Courses created');

  // ─── Create Enrollments ───────────────────────────
  await Enrollment.create({ student: student._id, course: course1._id, progress: 45, status: 'active' });
  await Enrollment.create({ student: student._id, course: course2._id, progress: 20, status: 'active' });
  await Enrollment.create({ student: student2._id, course: course1._id, progress: 100, status: 'completed', completedAt: new Date(), finalGrade: 88 });

  await Course.findByIdAndUpdate(course1._id, { enrolledCount: 2 });
  await Course.findByIdAndUpdate(course2._id, { enrolledCount: 1 });

  console.log('✅ Enrollments created');

  console.log(`
╔═══════════════════════════════════════════════╗
║         🌱 SEED COMPLETE!                     ║
╠═══════════════════════════════════════════════╣
║  DEMO ACCOUNTS:                               ║
║                                               ║
║  👑 Admin:      admin@lms.com / admin123      ║
║  👨‍🏫 Instructor: instructor@lms.com / pass123 ║
║  🎓 Student:    student@lms.com / pass123     ║
║                                               ║
║  🚀 Run: npm start                            ║
║  🌐 Open: http://localhost:3000               ║
╚═══════════════════════════════════════════════╝
  `);

  await mongoose.disconnect();
  process.exit(0);
};

seed().catch(err => {
  console.error('Seed error:', err);
  process.exit(1);
});