// controllers/studentController.js
const Course = require('../models/Course');
const notify = require('../utils/notify');
const autoIssueCertificate = require('../utils/certificate');
const Enrollment = require('../models/Enrollment');
const Assignment = require('../models/Assignment');
const Quiz = require('../models/Quiz');
const Attendance = require('../models/Attendance');
const Certificate = require('../models/Certificate');
const User = require('../models/User');

// ─── DASHBOARD ───────────────────────────────────────────────────────────────
exports.getDashboard = async (req, res) => {
  try {
    const enrollments = await Enrollment.find({ student: req.user._id })
      .populate('course', 'title category thumbnail instructor duration status')
      .sort('-lastAccessed')
      .limit(6);

    const now = new Date();

    // Upcoming assignments
    const enrolledCourseIds = enrollments.map(e => e.course?._id).filter(Boolean);
    const upcomingAssignments = await Assignment.find({
      course: { $in: enrolledCourseIds },
      isPublished: true,
      dueDate: { $gte: now }
    }).populate('course', 'title').sort('dueDate').limit(5);

    // Recent quizzes
    const recentQuizzes = await Quiz.find({
      course: { $in: enrolledCourseIds },
      isPublished: true
    }).populate('course', 'title').sort('-createdAt').limit(5);

    // Stats
    const totalEnrolled = enrollments.length;
    const totalCompleted = enrollments.filter(e => e.status === 'completed').length;
    const avgProgress = enrollments.length > 0
      ? Math.round(enrollments.reduce((sum, e) => sum + e.progress, 0) / enrollments.length)
      : 0;
    const certificates = await Certificate.countDocuments({ student: req.user._id });

    res.render('student/dashboard', {
      title: 'My Dashboard',
      enrollments,
      upcomingAssignments,
      recentQuizzes,
      stats: { totalEnrolled, totalCompleted, avgProgress, certificates }
    });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Error loading dashboard');
    res.redirect('/');
  }
};

// ─── COURSE BROWSING ──────────────────────────────────────────────────────────
exports.browseCourses = async (req, res) => {
  try {
    const { search, category, level, page = 1 } = req.query;
    const limit = 12;
    const skip = (page - 1) * limit;

    const filter = { status: 'published', isActive: true };
    if (category) filter.category = category;
    if (level) filter.level = level;
    if (search) filter.title = { $regex: search, $options: 'i' };

    const [courses, total] = await Promise.all([
      Course.find(filter).populate('instructor', 'name').sort('-enrolledCount -createdAt').skip(skip).limit(limit),
      Course.countDocuments(filter)
    ]);

    // Get student's enrolled course IDs as plain array (Sets don't work in EJS)
    const enrollments = await Enrollment.find({ student: req.user._id }).select('course');
    const enrolledIds = enrollments.map(e => e.course.toString());

    const categories = ['Technology', 'Business', 'Design', 'Marketing', 'Science', 'Arts', 'Language', 'Other'];

    res.render('student/courses', {
      title: 'Browse Courses',
      courses,
      enrolledIds,
      categories,
      filters: { search, category, level },
      pagination: { page: parseInt(page), total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Error loading courses');
    res.redirect('/student/dashboard');
  }
};

exports.getCourseDetails = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id)
      .populate('instructor', 'name bio expertise qualifications avatar');
    if (!course) { req.flash('error', 'Course not found'); return res.redirect('/student/courses'); }

    const enrollment = await Enrollment.findOne({ student: req.user._id, course: course._id });
    res.render('student/course-detail', { title: course.title, course, enrollment });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Error loading course');
    res.redirect('/student/courses');
  }
};

exports.enrollCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) { req.flash('error', 'Course not found'); return res.redirect('/student/courses'); }
    if (course.status !== 'published') { req.flash('error', 'This course is not available'); return res.redirect('/student/courses'); }

    const existing = await Enrollment.findOne({ student: req.user._id, course: course._id });
    if (existing) { req.flash('info', 'Already enrolled in this course'); return res.redirect(`/student/courses/${course._id}/learn`); }

    await Enrollment.create({ student: req.user._id, course: course._id });
    await Course.findByIdAndUpdate(course._id, { $inc: { enrolledCount: 1 } });
    await User.findByIdAndUpdate(req.user._id, { $addToSet: { enrolledCourses: course._id } });

    req.flash('success', `Successfully enrolled in "${course.title}"`);

    // Notify instructor of new enrollment
    if (course.instructor) {
      await notify(course.instructor, {
        type: 'enrollment',
        title: 'New Student Enrolled',
        message: `${req.user.name} enrolled in "${course.title}"`,
        link: `/instructor/courses/${course._id}/students`,
        senderId: req.user._id
      });
    }

    res.redirect(`/student/courses/${course._id}/learn`);
  } catch (err) {
    console.error(err);
    req.flash('error', 'Enrollment failed');
    res.redirect('/student/courses');
  }
};

exports.getLearnPage = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id).populate('instructor', 'name');
    if (!course) { req.flash('error', 'Course not found'); return res.redirect('/student/courses'); }

    const enrollment = await Enrollment.findOne({ student: req.user._id, course: course._id });
    if (!enrollment) { req.flash('error', 'You are not enrolled in this course'); return res.redirect(`/student/courses/${course._id}`); }

    await Enrollment.findByIdAndUpdate(enrollment._id, { lastAccessed: new Date() });

    const completedMaterialIds = enrollment.completedMaterials.map(m => m.materialId.toString());

    res.render('student/learn', { title: `Learn: ${course.title}`, course, enrollment, completedMaterialIds });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Error loading course content');
    res.redirect('/student/courses');
  }
};

exports.updateProgress = async (req, res) => {
  try {
    const { materialId } = req.body;
    const enrollment = await Enrollment.findOne({ student: req.user._id, course: req.params.id });
    if (!enrollment) return res.status(404).json({ success: false, message: 'Enrollment not found' });

    const already = enrollment.completedMaterials.some(m => m.materialId.toString() === materialId);
    if (!already) {
      enrollment.completedMaterials.push({ materialId });
    }

    // Recalculate progress
    const course = await Course.findById(req.params.id);
    const totalMaterials = course.modules.reduce((t, m) => t + m.materials.length, 0);
    const progress = totalMaterials > 0 ? Math.round((enrollment.completedMaterials.length / totalMaterials) * 100) : 0;
    enrollment.progress = progress;

    if (progress >= 100 && enrollment.status !== 'completed') {
      enrollment.status = 'completed';
      enrollment.completedAt = new Date();
      await User.findByIdAndUpdate(req.user._id, { $addToSet: { completedCourses: course._id } });
    }

    await enrollment.save();

    // Auto-issue certificate on completion
    let certificateIssued = false;
    if (progress >= 100) {
      const cert = await autoIssueCertificate(enrollment);
      certificateIssued = !!cert;
    }

    res.json({ success: true, progress, certificateIssued });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── ASSIGNMENTS ──────────────────────────────────────────────────────────────
exports.getAssignments = async (req, res) => {
  try {
    const enrollments = await Enrollment.find({ student: req.user._id }).select('course');
    const courseIds = enrollments.map(e => e.course);

    const assignments = await Assignment.find({ course: { $in: courseIds }, isPublished: true })
      .populate('course', 'title')
      .sort('dueDate');

    const now = new Date();
    const withStatus = assignments.map(a => {
      const submission = a.submissions.find(s => s.student.toString() === req.user._id.toString());
      const isOverdue = !submission && a.dueDate < now;
      return { ...a.toObject(), submission, isOverdue };
    });

    res.render('student/assignments', { title: 'My Assignments', assignments: withStatus, now });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Error loading assignments');
    res.redirect('/student/dashboard');
  }
};

exports.getSubmitAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id).populate('course', 'title');
    if (!assignment) { req.flash('error', 'Assignment not found'); return res.redirect('/student/assignments'); }
    const submission = assignment.submissions.find(s => s.student.toString() === req.user._id.toString());
    res.render('student/submit-assignment', { title: `Submit: ${assignment.title}`, assignment, submission });
  } catch (err) {
    req.flash('error', 'Error loading assignment');
    res.redirect('/student/assignments');
  }
};

exports.submitAssignment = async (req, res) => {
  try {
    const { content } = req.body;
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) { req.flash('error', 'Assignment not found'); return res.redirect('/student/assignments'); }

    const existing = assignment.submissions.findIndex(s => s.student.toString() === req.user._id.toString());
    const now = new Date();
    const isLate = now > assignment.dueDate;

    if (existing >= 0) {
      assignment.submissions[existing].content = content;
      assignment.submissions[existing].submittedAt = now;
      assignment.submissions[existing].status = isLate ? 'late' : 'submitted';
    } else {
      assignment.submissions.push({
        student: req.user._id,
        content,
        status: isLate ? 'late' : 'submitted',
        submittedAt: now
      });
    }

    await assignment.save();
    req.flash('success', 'Assignment submitted successfully');
    res.redirect('/student/assignments');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Submission failed');
    res.redirect('/student/assignments');
  }
};

// ─── QUIZZES ──────────────────────────────────────────────────────────────────
exports.getQuizzes = async (req, res) => {
  try {
    const enrollments = await Enrollment.find({ student: req.user._id }).select('course');
    const courseIds = enrollments.map(e => e.course);

    const quizzes = await Quiz.find({ course: { $in: courseIds }, isPublished: true })
      .populate('course', 'title').sort('-createdAt');

    const withAttempts = quizzes.map(q => {
      const myAttempts = q.attempts.filter(a => a.student.toString() === req.user._id.toString());
      const bestAttempt = myAttempts.sort((a, b) => b.percentage - a.percentage)[0];
      return { ...q.toObject(), myAttempts, bestAttempt, attemptsLeft: q.maxAttempts - myAttempts.length };
    });

    res.render('student/quizzes', { title: 'My Quizzes', quizzes: withAttempts });
  } catch (err) {
    req.flash('error', 'Error loading quizzes');
    res.redirect('/student/dashboard');
  }
};

exports.getTakeQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id).populate('course', 'title');
    if (!quiz || !quiz.isPublished) { req.flash('error', 'Quiz not found'); return res.redirect('/student/quizzes'); }

    const myAttempts = quiz.attempts.filter(a => a.student.toString() === req.user._id.toString());
    if (myAttempts.length >= quiz.maxAttempts) {
      req.flash('error', 'Maximum attempts reached');
      return res.redirect('/student/quizzes');
    }

    const questions = quiz.shuffleQuestions
      ? [...quiz.questions].sort(() => Math.random() - 0.5)
      : quiz.questions;

    res.render('student/take-quiz', { title: `Quiz: ${quiz.title}`, quiz: { ...quiz.toObject(), questions } });
  } catch (err) {
    req.flash('error', 'Error loading quiz');
    res.redirect('/student/quizzes');
  }
};

exports.submitQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) { req.flash('error', 'Quiz not found'); return res.redirect('/student/quizzes'); }

    const { answers, timeSpent } = req.body;
    let score = 0;
    const totalPoints = quiz.questions.reduce((sum, q) => sum + (q.points || 1), 0);

    const processedAnswers = quiz.questions.map(q => {
      const studentAnswer = answers ? answers[q._id.toString()] : null;
      let isCorrect = false;

      if (q.type === 'multiple-choice') {
        const correctOption = q.options.find(o => o.isCorrect);
        isCorrect = correctOption && studentAnswer === correctOption.text;
      } else if (q.type === 'true-false') {
        isCorrect = studentAnswer && studentAnswer.toLowerCase() === (q.correctAnswer || '').toLowerCase();
      } else {
        isCorrect = studentAnswer && studentAnswer.toLowerCase().trim() === (q.correctAnswer || '').toLowerCase().trim();
      }

      const pointsEarned = isCorrect ? (q.points || 1) : 0;
      score += pointsEarned;

      return { questionId: q._id, answer: studentAnswer || '', isCorrect, pointsEarned };
    });

    const percentage = totalPoints > 0 ? Math.round((score / totalPoints) * 100) : 0;

    quiz.attempts.push({
      student: req.user._id,
      answers: processedAnswers,
      score,
      totalPoints,
      percentage,
      passed: percentage >= quiz.passingScore,
      submittedAt: new Date(),
      timeSpent: parseInt(timeSpent) || 0
    });

    await quiz.save();

    req.flash('success', `Quiz submitted! Score: ${percentage}% (${percentage >= quiz.passingScore ? 'PASSED' : 'FAILED'})`);
    res.redirect('/student/quizzes');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Submission failed');
    res.redirect('/student/quizzes');
  }
};

// ─── ATTENDANCE ───────────────────────────────────────────────────────────────
exports.getAttendance = async (req, res) => {
  try {
    const enrollments = await Enrollment.find({ student: req.user._id }).populate('course', 'title');
    const courseIds = enrollments.map(e => e.course?._id).filter(Boolean);

    const records = await Attendance.find({ course: { $in: courseIds } })
      .populate('course', 'title')
      .sort("-sessionDate");

    const myRecords = records.map(r => ({
      ...r.toObject(),
      myRecord: r.records && r.records.find(rec => rec.student.toString() === req.user._id.toString())
    })).filter(r => r.myRecord);

    // Per-course summary
    const summary = {};
    myRecords.forEach(r => {
      const cid = r.course._id.toString();
      if (!summary[cid]) summary[cid] = { title: r.course.title, total: 0, present: 0 };
      summary[cid].total++;
      if (r.myRecord.status === 'present') summary[cid].present++;
    });

    res.render('student/attendance', { title: 'My Attendance', records: myRecords, summary: Object.values(summary) });
  } catch (err) {
    req.flash('error', 'Error loading attendance');
    res.redirect('/student/dashboard');
  }
};

// ─── GRADES ───────────────────────────────────────────────────────────────────
exports.getGrades = async (req, res) => {
  try {
    const enrollments = await Enrollment.find({ student: req.user._id }).populate('course', 'title category');
    const courseIds = enrollments.map(e => e.course?._id).filter(Boolean);

    const [assignments, quizzes] = await Promise.all([
      Assignment.find({ course: { $in: courseIds } }).populate('course', 'title'),
      Quiz.find({ course: { $in: courseIds } }).populate('course', 'title')
    ]);

    const gradeData = enrollments.map(enrollment => {
      const cid = enrollment.course?._id?.toString();
      const courseAssignments = assignments.filter(a => a.course?._id?.toString() === cid)
        .map(a => {
          const sub = a.submissions.find(s => s.student.toString() === req.user._id.toString());
          return { title: a.title, grade: sub?.grade, maxPoints: a.maxPoints, status: sub?.status };
        });
      const courseQuizzes = quizzes.filter(q => q.course?._id?.toString() === cid)
        .map(q => {
          const attempts = q.attempts.filter(a => a.student.toString() === req.user._id.toString());
          const best = attempts.sort((a, b) => b.percentage - a.percentage)[0];
          return { title: q.title, percentage: best?.percentage, passed: best?.passed };
        });

      const gradedAssignments = courseAssignments.filter(a => a.grade != null);
      const avgAssignment = gradedAssignments.length
        ? Math.round(gradedAssignments.reduce((s, a) => s + (a.grade / a.maxPoints * 100), 0) / gradedAssignments.length)
        : null;

      const passedQuizzes = courseQuizzes.filter(q => q.percentage != null);
      const avgQuiz = passedQuizzes.length
        ? Math.round(passedQuizzes.reduce((s, q) => s + q.percentage, 0) / passedQuizzes.length)
        : null;

      const overallGrade = (avgAssignment != null && avgQuiz != null)
        ? Math.round((avgAssignment + avgQuiz) / 2)
        : avgAssignment ?? avgQuiz ?? null;

      return { course: enrollment.course, progress: enrollment.progress, assignments: courseAssignments, quizzes: courseQuizzes, avgAssignment, avgQuiz, overallGrade };
    });

    res.render('student/grades', { title: 'My Grades', gradeData });
  } catch (err) {
    req.flash('error', 'Error loading grades');
    res.redirect('/student/dashboard');
  }
};

// ─── CERTIFICATES ─────────────────────────────────────────────────────────────
exports.getCertificates = async (req, res) => {
  try {
    const certificates = await Certificate.find({ student: req.user._id })
      .populate('course', 'title category')
      .populate('instructor', 'name')
      .sort('-issuedAt');
    res.render('student/certificates', { title: 'My Certificates', certificates });
  } catch (err) {
    req.flash('error', 'Error loading certificates');
    res.redirect('/student/dashboard');
  }
};

exports.downloadCertificate = async (req, res) => {
  try {
    const cert = await Certificate.findOne({ _id: req.params.id, student: req.user._id })
      .populate('student', 'name')
      .populate('course', 'title category')
      .populate('instructor', 'name');

    if (!cert) { req.flash('error', 'Certificate not found'); return res.redirect('/student/certificates'); }
    res.render('student/certificate-view', { title: 'Certificate', cert, layout: false });
  } catch (err) {
    req.flash('error', 'Error loading certificate');
    res.redirect('/student/certificates');
  }
};
