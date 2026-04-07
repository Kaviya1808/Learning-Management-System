// models/Certificate.js
// Certificate issued on course completion

const mongoose = require('mongoose');
const crypto = require('crypto');

const certificateSchema = new mongoose.Schema({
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
  instructor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  enrollment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Enrollment',
    required: true
  },
  // certificateNumber: unique declared ONLY here (not also via schema.index)
  certificateNumber: {
    type: String
    // NOTE: do NOT add "unique: true" here — uniqueness is enforced below
    // via schema.index() to avoid the duplicate index warning in Mongoose v8
  },
  issuedAt: {
    type: Date,
    default: Date.now
  },
  finalGrade: Number,
  completionDate: Date,
  // Snapshot of names at time of issue (in case they change later)
  studentName: String,
  courseName: String,
  instructorName: String,
  validUntil: Date,
  isValid: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Auto-generate certificate number before saving
certificateSchema.pre('save', function(next) {
  if (!this.certificateNumber) {
    const year   = new Date().getFullYear();
    const random = crypto.randomBytes(4).toString('hex').toUpperCase();
    this.certificateNumber = `LMS-${year}-${random}`;
  }
  next();
});

// ─── Indexes ────────────────────────────────────────────────────────────────
// One certificate per student per course
certificateSchema.index({ student: 1, course: 1 }, { unique: true });

// Unique index on certificateNumber for fast verification lookups
// Defined ONLY here (no "unique: true" on the field itself) → no duplicate warning
certificateSchema.index({ certificateNumber: 1 }, { unique: true });

module.exports = mongoose.model('Certificate', certificateSchema);
