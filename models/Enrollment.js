// models/Enrollment.js
// Tracks student enrollment in courses with progress

const mongoose = require('mongoose');

const enrollmentSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: true
  },
  enrolledAt: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'dropped', 'suspended'],
    default: 'active'
  },
  // Track which materials have been viewed
  completedMaterials: [{
    materialId: mongoose.Schema.Types.ObjectId,
    completedAt: { type: Date, default: Date.now }
  }],
  // Overall progress percentage
  progress: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  // Final grade
  finalGrade: {
    type: Number,
    min: 0,
    max: 100
  },
  completedAt: Date,
  // Certificate issued
  certificateIssued: {
    type: Boolean,
    default: false
  },
  certificateId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Certificate'
  },
  // Student's last access
  lastAccessed: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Compound index - one enrollment per student per course
enrollmentSchema.index({ student: 1, course: 1 }, { unique: true });

module.exports = mongoose.model('Enrollment', enrollmentSchema);
