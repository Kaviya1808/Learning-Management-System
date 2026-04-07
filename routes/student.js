// routes/student.js
const express = require('express');
const router = express.Router();
const studentController = require('../controllers/studentController');
const { protect, authorize } = require('../middleware/auth');

// Apply auth to all student routes
router.use(protect, authorize('student', 'instructor', 'admin'));

router.get('/dashboard', studentController.getDashboard);

// Course browsing & enrollment
router.get('/courses', studentController.browseCourses);
router.get('/courses/:id', studentController.getCourseDetails);
router.post('/courses/:id/enroll', studentController.enrollCourse);
router.get('/courses/:id/learn', studentController.getLearnPage);
router.post('/courses/:id/progress', studentController.updateProgress);

// Assignments
router.get('/assignments', studentController.getAssignments);
router.get('/assignments/:id/submit', studentController.getSubmitAssignment);
router.post('/assignments/:id/submit', studentController.submitAssignment);

// Quizzes
router.get('/quizzes', studentController.getQuizzes);
router.get('/quizzes/:id/take', studentController.getTakeQuiz);
router.post('/quizzes/:id/submit', studentController.submitQuiz);

// Attendance
router.get('/attendance', studentController.getAttendance);

// Grades
router.get('/grades', studentController.getGrades);

// Certificates
router.get('/certificates', studentController.getCertificates);
router.get('/certificates/:id/download', studentController.downloadCertificate);

module.exports = router;
