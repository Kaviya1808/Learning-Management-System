// routes/instructor.js
const express = require('express');
const router = express.Router();
const instructorController = require('../controllers/instructorController');
const { protect, authorize } = require('../middleware/auth');

// Apply auth + instructor role to all routes
router.use(protect, authorize('instructor', 'admin'));

router.get('/dashboard', instructorController.getDashboard);

// Course management
router.get('/courses', instructorController.getCourses);
router.get('/courses/new', instructorController.getCreateCourse);
router.post('/courses', instructorController.createCourse);
router.get('/courses/:id/edit', instructorController.getEditCourse);
router.post('/courses/:id', instructorController.updateCourse);
router.get('/courses/:id/students', instructorController.getCourseStudents);
router.get('/api/courses/:id/students', instructorController.getCourseStudentsJson);

// Modules & Materials (API)
router.post('/courses/:id/modules', instructorController.addModule);
router.post('/courses/:id/modules/:moduleId/materials', instructorController.addMaterial);

// Assignments
router.get('/assignments', instructorController.getAssignments);
router.post('/assignments', instructorController.createAssignment);
router.post('/assignments/:id/grade/:submissionId', instructorController.gradeSubmission);

// Quizzes
router.get('/quizzes', instructorController.getQuizzes);
router.post('/quizzes', instructorController.createQuiz);

// Attendance
router.get('/attendance', instructorController.getAttendance);
router.post('/attendance', instructorController.markAttendance);

// Course publish toggle & delete
router.post('/courses/:id/publish', instructorController.togglePublish);
router.delete('/courses/:id', instructorController.deleteCourse);

// Quiz results
router.get('/quizzes/:id/results', instructorController.getQuizResults);

// Student progress detail
router.get('/courses/:courseId/students/:studentId', instructorController.getStudentProgress);

module.exports = router;