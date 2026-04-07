// utils/certificate.js — auto-issue certificates on course completion
const Certificate = require('../models/Certificate');
const Course = require('../models/Course');
const User = require('../models/User');
const notify = require('./notify');

const autoIssueCertificate = async (enrollment) => {
  try {
    // Only issue if 100% complete and not already issued
    if (enrollment.progress < 100) return null;

    const existing = await Certificate.findOne({ student: enrollment.student, course: enrollment.course });
    if (existing) return existing;

    const course = await Course.findById(enrollment.course).populate('instructor', 'name');
    if (!course) return null;

    const student = await User.findById(enrollment.student).select('name');
    if (!student) return null;

    const cert = await Certificate.create({
      student:        enrollment.student,
      course:         enrollment.course,
      instructor:     course.instructor?._id,
      enrollment:     enrollment._id,                          // ✅ was missing — caused the error
      finalGrade:     enrollment.finalGrade || null,
      completionDate: enrollment.completedAt || new Date(),    // ✅ snapshot completion date
      studentName:    student.name,                            // ✅ snapshot names at issue time
      courseName:     course.title,
      instructorName: course.instructor?.name || 'Instructor'
    });

    // Mark enrollment as certificate issued
    enrollment.certificateIssued = true;
    enrollment.certificateId = cert._id;
    await enrollment.save({ validateBeforeSave: false });

    // Notify student
    await notify(enrollment.student, {
      type: 'certificate',
      title: '🎓 Certificate Earned!',
      message: `Congratulations! You've completed "${course.title}" and earned a certificate.`,
      link: `/student/certificates/${cert._id}/download`
    });

    return cert;
  } catch (err) {
    console.error('Certificate auto-issue error:', err.message);
    return null;
  }
};

module.exports = autoIssueCertificate;