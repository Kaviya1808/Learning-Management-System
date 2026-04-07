// models/Assignment.js
// Assignment schema with submission tracking

const mongoose = require('mongoose');

// Sub-schema for student submissions
const submissionSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  submittedAt: {
    type: Date,
    default: Date.now
  },
  content: String, // Text submission
  fileUrl: String, // File upload URL
  fileName: String,
  status: {
    type: String,
    enum: ['submitted', 'graded', 'returned', 'late'],
    default: 'submitted'
  },
  grade: {
    type: Number,
    min: 0,
    max: 100
  },
  feedback: String,
  gradedAt: Date,
  gradedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
});

const assignmentSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Assignment title is required'],
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Assignment description is required']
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
  dueDate: {
    type: Date,
    required: [true, 'Due date is required']
  },
  maxPoints: {
    type: Number,
    default: 100,
    min: 1
  },
  allowedFileTypes: {
    type: [String],
    default: ['pdf', 'doc', 'docx', 'txt', 'zip']
  },
  maxFileSize: {
    type: Number,
    default: 10 // MB
  },
  instructions: String,
  attachments: [{ // Instructor provided files
    name: String,
    url: String
  }],
  submissions: [submissionSchema],
  isPublished: {
    type: Boolean,
    default: false
  },
  allowLateSubmission: {
    type: Boolean,
    default: false
  },
  latePenalty: {
    type: Number,
    default: 0 // Percentage deducted for late submissions
  }
}, {
  timestamps: true
});

assignmentSchema.index({ course: 1, dueDate: 1 });

module.exports = mongoose.model('Assignment', assignmentSchema);
