// models/Attendance.js
// Tracks student attendance per session

const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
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
  sessionDate: {
    type: Date,
    required: true
  },
  sessionTitle: {
    type: String,
    default: 'Class Session'
  },
  sessionType: {
    type: String,
    enum: ['lecture', 'lab', 'tutorial', 'exam'],
    default: 'lecture'
  },
  records: [{
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'late', 'excused'],
      default: 'absent'
    },
    note: String,
    markedAt: { type: Date, default: Date.now }
  }],
  notes: String // General session notes
}, {
  timestamps: true
});

attendanceSchema.index({ course: 1, sessionDate: -1 });

module.exports = mongoose.model('Attendance', attendanceSchema);
