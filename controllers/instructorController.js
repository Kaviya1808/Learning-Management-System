// controllers/instructorController.js
const Course = require('../models/Course');
const notify = require('../utils/notify');
const Enrollment = require('../models/Enrollment');
const Assignment = require('../models/Assignment');
const Quiz = require('../models/Quiz');
const Attendance = require('../models/Attendance');
const Certificate = require('../models/Certificate');
const User = require('../models/User');

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
exports.getDashboard = async (req, res) => {
  try {
    const courses = await Course.find({ instructor: req.user._id });
    const courseIds = courses.map(c => c._id);

    const [enrollments, assignments, quizzes] = await Promise.all([
      Enrollment.find({ course: { $in: courseIds } }).populate('student', 'name email'),
      Assignment.find({ instructor: req.user._id }).sort('-createdAt').limit(5),
      Quiz.find({ instructor: req.user._id }).sort('-createdAt').limit(5)
    ]);

    const totalStudents = new Set(enrollments.map(e => e.student?._id?.toString())).size;
    const pendingGrading = assignments.reduce((n, a) =>
      n + a.submissions.filter(s => s.status === 'submitted').length, 0);

    const sixMonthsAgo = new Date(); sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const recentEnrollments = enrollments.filter(e => e.enrolledAt >= sixMonthsAgo);

    res.render('instructor/dashboard', {
      title: 'Instructor Dashboard',
      courses,
      stats: {
        totalCourses: courses.length,
        totalStudents,
        pendingGrading,
        publishedCourses: courses.filter(c => c.status === 'published').length
      },
      recentEnrollments: enrollments.slice(0, 8),
      assignments: assignments.slice(0, 5),
      quizzes: quizzes.slice(0, 5)
    });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Error loading dashboard');
    res.redirect('/');
  }
};

// ─── COURSES ──────────────────────────────────────────────────────────────────
exports.getCourses = async (req, res) => {
  try {
    const courses = await Course.find({ instructor: req.user._id }).sort('-createdAt');
    const courseIds = courses.map(c => c._id);
    const enrollmentCounts = await Enrollment.aggregate([
      { $match: { course: { $in: courseIds } } },
      { $group: { _id: '$course', count: { $sum: 1 } } }
    ]);
    const countMap = {};
    enrollmentCounts.forEach(e => { countMap[e._id.toString()] = e.count; });

    res.render('instructor/courses', {
      title: 'My Courses',
      courses: courses.map(c => ({ ...c.toObject(), studentCount: countMap[c._id.toString()] || 0 }))
    });
  } catch (err) {
    req.flash('error', 'Error loading courses');
    res.redirect('/instructor/dashboard');
  }
};

exports.getCreateCourse = (req, res) => {
  const categories = ['Technology', 'Business', 'Design', 'Marketing', 'Science', 'Arts', 'Language', 'Other'];
  res.render('instructor/create-course', { title: 'Create Course', categories });
};

exports.createCourse = async (req, res) => {
  try {
    const { title, description, shortDescription, category, level, price, duration, tags, objectives, prerequisites, maxStudents } = req.body;
    const course = await Course.create({
      title, description, shortDescription, category, level,
      price: parseFloat(price) || 0,
      duration: parseFloat(duration) || 0,
      tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
      objectives: objectives ? objectives.split('\n').map(o => o.trim()).filter(Boolean) : [],
      prerequisites: prerequisites ? prerequisites.split('\n').map(p => p.trim()).filter(Boolean) : [],
      maxStudents: parseInt(maxStudents) || 100,
      instructor: req.user._id,
      status: 'draft'
    });
    req.flash('success', 'Course created! Now add modules and materials.');
    res.redirect(`/instructor/courses/${course._id}/edit`);
  } catch (err) {
    console.error(err);
    req.flash('error', err.message || 'Error creating course');
    res.redirect('/instructor/courses/new');
  }
};

exports.getEditCourse = async (req, res) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, instructor: req.user._id });
    if (!course) { req.flash('error', 'Course not found'); return res.redirect('/instructor/courses'); }
    const categories = ['Technology', 'Business', 'Design', 'Marketing', 'Science', 'Arts', 'Language', 'Other'];
    res.render('instructor/edit-course', { title: `Edit: ${course.title}`, course, categories });
  } catch (err) {
    req.flash('error', 'Error loading course');
    res.redirect('/instructor/courses');
  }
};

exports.updateCourse = async (req, res) => {
  try {
    const { title, description, shortDescription, category, level, price, duration, tags, objectives, prerequisites, maxStudents, status } = req.body;
    await Course.findOneAndUpdate(
      { _id: req.params.id, instructor: req.user._id },
      {
        title, description, shortDescription, category, level,
        price: parseFloat(price) || 0,
        duration: parseFloat(duration) || 0,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        objectives: objectives ? objectives.split('\n').map(o => o.trim()).filter(Boolean) : [],
        prerequisites: prerequisites ? prerequisites.split('\n').map(p => p.trim()).filter(Boolean) : [],
        maxStudents: parseInt(maxStudents) || 100,
        status: status || 'draft'
      },
      { new: true, runValidators: true }
    );
    req.flash('success', 'Course updated successfully');
    res.redirect(`/instructor/courses/${req.params.id}/edit`);
  } catch (err) {
    req.flash('error', err.message || 'Error updating course');
    res.redirect(`/instructor/courses/${req.params.id}/edit`);
  }
};

exports.getCourseStudents = async (req, res) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, instructor: req.user._id });
    if (!course) { req.flash('error', 'Course not found'); return res.redirect('/instructor/courses'); }

    const enrollments = await Enrollment.find({ course: course._id })
      .populate('student', 'name email createdAt')
      .sort('-enrolledAt');

    res.render('instructor/course-students', { title: `Students: ${course.title}`, course, enrollments });
  } catch (err) {
    req.flash('error', 'Error loading students');
    res.redirect('/instructor/courses');
  }
};

// ─── COURSE STUDENTS (JSON API) ───────────────────────────────────────────────
exports.getCourseStudentsJson = async (req, res) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, instructor: req.user._id });
    if (!course) return res.status(404).json({ success: false, message: 'Course not found' });
    const enrollments = await Enrollment.find({ course: course._id })
      .populate('student', 'name email')
      .sort('student.name');
    const students = enrollments.map(e => ({ _id: e.student._id, name: e.student.name, email: e.student.email }));
    res.json({ success: true, students });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── MODULES & MATERIALS ──────────────────────────────────────────────────────
exports.addModule = async (req, res) => {
  try {
    const { title, description } = req.body;
    const course = await Course.findOne({ _id: req.params.id, instructor: req.user._id });
    if (!course) return res.status(404).json({ success: false, message: 'Course not found' });

    course.modules.push({ title, description, order: course.modules.length });
    await course.save();
    res.json({ success: true, module: course.modules[course.modules.length - 1] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.addMaterial = async (req, res) => {
  try {
    const { title, type, url, content, duration } = req.body;
    const course = await Course.findOne({ _id: req.params.id, instructor: req.user._id });
    if (!course) return res.status(404).json({ success: false, message: 'Course not found' });

    const mod = course.modules.id(req.params.moduleId);
    if (!mod) return res.status(404).json({ success: false, message: 'Module not found' });

    mod.materials.push({ title, type, url, content, duration: parseFloat(duration) || 0, order: mod.materials.length });
    await course.save();
    res.json({ success: true, material: mod.materials[mod.materials.length - 1] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── ASSIGNMENTS ──────────────────────────────────────────────────────────────
exports.getAssignments = async (req, res) => {
  try {
    const courses = await Course.find({ instructor: req.user._id }, '_id title');
    const assignments = await Assignment.find({ instructor: req.user._id })
      .populate('course', 'title').sort('-createdAt');

    const withCounts = assignments.map(a => ({
      ...a.toObject(),
      submittedCount: a.submissions.length,
      gradedCount: a.submissions.filter(s => s.status === 'graded').length,
      pendingCount: a.submissions.filter(s => s.status === 'submitted' || s.status === 'late').length
    }));

    res.render('instructor/assignments', { title: 'Assignments', assignments: withCounts, courses });
  } catch (err) {
    req.flash('error', 'Error loading assignments');
    res.redirect('/instructor/dashboard');
  }
};

exports.createAssignment = async (req, res) => {
  try {
    const { title, description, course, dueDate, maxPoints, instructions, allowLateSubmission } = req.body;
    const courseDoc = await Course.findOne({ _id: course, instructor: req.user._id });
    if (!courseDoc) { req.flash('error', 'Course not found'); return res.redirect('/instructor/assignments'); }

    await Assignment.create({
      title, description, course, dueDate: new Date(dueDate),
      maxPoints: parseInt(maxPoints) || 100,
      instructions,
      allowLateSubmission: allowLateSubmission === 'on',
      instructor: req.user._id,
      isPublished: true
    });
    req.flash('success', 'Assignment created successfully');
    res.redirect('/instructor/assignments');
  } catch (err) {
    req.flash('error', err.message || 'Error creating assignment');
    res.redirect('/instructor/assignments');
  }
};

exports.gradeSubmission = async (req, res) => {
  try {
    const { grade, feedback } = req.body;
    const assignment = await Assignment.findOne({ _id: req.params.id, instructor: req.user._id });
    if (!assignment) return res.status(404).json({ success: false, message: 'Assignment not found' });

    const sub = assignment.submissions.id(req.params.submissionId);
    if (!sub) return res.status(404).json({ success: false, message: 'Submission not found' });

    sub.grade = Math.min(parseInt(grade) || 0, assignment.maxPoints);
    sub.feedback = feedback;
    sub.status = 'graded';
    sub.gradedAt = new Date();
    sub.gradedBy = req.user._id;

    await assignment.save();
    await notify(sub.student, {
      type: 'grade',
      title: '📝 Assignment Graded',
      message: `Your submission for "${assignment.title}" has been graded: ${sub.grade}/${assignment.maxPoints}`,
      link: `/student/assignments/${assignment._id}/submit`,
      senderId: req.user._id
    });

    req.flash('success', 'Submission graded');
    res.redirect('/instructor/assignments');
  } catch (err) {
    req.flash('error', 'Error grading submission');
    res.redirect('/instructor/assignments');
  }
};

// ─── QUIZZES ──────────────────────────────────────────────────────────────────
exports.getQuizzes = async (req, res) => {
  try {
    const courses = await Course.find({ instructor: req.user._id }, '_id title');
    const quizzes = await Quiz.find({ instructor: req.user._id })
      .populate('course', 'title').sort('-createdAt');

    const withStats = quizzes.map(q => ({
      ...q.toObject(),
      attemptCount: q.attempts.length,
      passRate: q.attempts.length
        ? Math.round(q.attempts.filter(a => a.passed).length / q.attempts.length * 100)
        : 0,
      avgScore: q.attempts.length
        ? Math.round(q.attempts.reduce((s, a) => s + (a.percentage || 0), 0) / q.attempts.length)
        : 0
    }));

    res.render('instructor/quizzes', { title: 'Quizzes', quizzes: withStats, courses });
  } catch (err) {
    req.flash('error', 'Error loading quizzes');
    res.redirect('/instructor/dashboard');
  }
};

exports.createQuiz = async (req, res) => {
  try {
    const { title, description, course, duration, passingScore, maxAttempts, questions: questionsRaw } = req.body;
    const courseDoc = await Course.findOne({ _id: course, instructor: req.user._id });
    if (!courseDoc) { req.flash('error', 'Course not found'); return res.redirect('/instructor/quizzes'); }

    let questions = [];
    try { questions = JSON.parse(questionsRaw || '[]'); } catch { questions = []; }

    await Quiz.create({
      title, description, course, duration: parseInt(duration) || 30,
      passingScore: parseInt(passingScore) || 70,
      maxAttempts: parseInt(maxAttempts) || 3,
      questions,
      instructor: req.user._id,
      isPublished: true
    });
    req.flash('success', 'Quiz created successfully');
    res.redirect('/instructor/quizzes');
  } catch (err) {
    req.flash('error', err.message || 'Error creating quiz');
    res.redirect('/instructor/quizzes');
  }
};

// ─── ATTENDANCE ───────────────────────────────────────────────────────────────
exports.getAttendance = async (req, res) => {
  try {
    const courses = await Course.find({ instructor: req.user._id }, '_id title');
    const attendanceRecords = await Attendance.find({ instructor: req.user._id })
      .populate('course', 'title').sort('-sessionDate').limit(20);

    res.render('instructor/attendance', { title: 'Attendance', courses, attendanceRecords });
  } catch (err) {
    req.flash('error', 'Error loading attendance');
    res.redirect('/instructor/dashboard');
  }
};

exports.markAttendance = async (req, res) => {
  try {
    const { course, date, records: recordsRaw } = req.body;
    const courseDoc = await Course.findOne({ _id: course, instructor: req.user._id });
    if (!courseDoc) { req.flash('error', 'Course not found'); return res.redirect('/instructor/attendance'); }

    let records = [];
    try { records = JSON.parse(recordsRaw || '[]'); } catch { records = []; }

    const attendanceDate = new Date(date);
    const nextDay = new Date(date); nextDay.setDate(nextDay.getDate() + 1);
    let attendance = await Attendance.findOne({ course, sessionDate: { $gte: new Date(date), $lt: nextDay } });

    if (attendance) {
      attendance.records = records;
      await attendance.save();
    } else {
      await Attendance.create({ course, sessionDate: attendanceDate, instructor: req.user._id, records });
    }

    req.flash('success', 'Attendance recorded successfully');
    res.redirect('/instructor/attendance');
  } catch (err) {
    req.flash('error', 'Error recording attendance');
    res.redirect('/instructor/attendance');
  }
};

// ─── COURSE PUBLISH TOGGLE ─────────────────────────────────────────────────────
exports.togglePublish = async (req, res) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, instructor: req.user._id });
    if (!course) { req.flash('error', 'Course not found'); return res.redirect('/instructor/courses'); }
    course.status = course.status === 'published' ? 'draft' : 'published';
    await course.save();
    req.flash('success', `Course ${course.status === 'published' ? 'published' : 'set to draft'}`);
    res.redirect('/instructor/courses');
  } catch (err) {
    req.flash('error', 'Error updating course status');
    res.redirect('/instructor/courses');
  }
};

// ─── DELETE COURSE ─────────────────────────────────────────────────────────────
exports.deleteCourse = async (req, res) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, instructor: req.user._id });
    if (!course) { req.flash('error', 'Course not found'); return res.redirect('/instructor/courses'); }
    await Course.findByIdAndDelete(req.params.id);
    await Enrollment.deleteMany({ course: req.params.id });
    req.flash('success', 'Course deleted');
    res.redirect('/instructor/courses');
  } catch (err) {
    req.flash('error', 'Error deleting course');
    res.redirect('/instructor/courses');
  }
};

// ─── QUIZ RESULTS ─────────────────────────────────────────────────────────────
exports.getQuizResults = async (req, res) => {
  try {
    const quiz = await Quiz.findOne({ _id: req.params.id, instructor: req.user._id })
      .populate('attempts.student', 'name email');
    if (!quiz) { req.flash('error', 'Quiz not found'); return res.redirect('/instructor/quizzes'); }
    res.render('instructor/quiz-results', { title: `Results: ${quiz.title}`, quiz });
  } catch (err) {
    req.flash('error', 'Error loading quiz results');
    res.redirect('/instructor/quizzes');
  }
};

// ─── STUDENT PROGRESS DETAILS ─────────────────────────────────────────────────
exports.getStudentProgress = async (req, res) => {
  try {
    const course = await Course.findOne({ _id: req.params.courseId, instructor: req.user._id });
    if (!course) { req.flash('error', 'Course not found'); return res.redirect('/instructor/courses'); }

    const enrollment = await Enrollment.findOne({ course: course._id, student: req.params.studentId })
      .populate('student', 'name email createdAt');
    if (!enrollment) { req.flash('error', 'Student not enrolled'); return res.redirect(`/instructor/courses/${course._id}/students`); }

    const [assignments, quizzes] = await Promise.all([
      Assignment.find({ course: course._id }),
      Quiz.find({ course: course._id })
    ]);

    const studentId = req.params.studentId;
    const assignmentData = assignments.map(a => ({
      title: a.title,
      dueDate: a.dueDate,
      maxPoints: a.maxPoints,
      submission: a.submissions.find(s => s.student.toString() === studentId)
    }));
    const quizData = quizzes.map(q => ({
      title: q.title,
      passingScore: q.passingScore,
      attempts: q.attempts.filter(a => a.student.toString() === studentId)
    }));

    res.render('instructor/student-progress', {
      title: `Progress: ${enrollment.student.name}`,
      course, enrollment, assignmentData, quizData
    });
  } catch (err) {
    req.flash('error', 'Error loading student progress');
    res.redirect('/instructor/courses');
  }
};