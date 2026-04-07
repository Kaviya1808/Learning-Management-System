// models/Quiz.js
// Quiz schema with questions, options, and student attempt tracking

const mongoose = require('mongoose');

// Question sub-schema
const questionSchema = new mongoose.Schema({
  question: { type: String, required: true },
  type: {
    type: String,
    enum: ['multiple-choice', 'true-false', 'short-answer'],
    default: 'multiple-choice'
  },
  options: [{ // For multiple-choice
    text: String,
    isCorrect: Boolean
  }],
  correctAnswer: String, // For true-false and short-answer
  explanation: String, // Shown after answering
  points: { type: Number, default: 1 }
});

// Student attempt sub-schema
const attemptSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  answers: [{
    questionId: mongoose.Schema.Types.ObjectId,
    answer: String, // Student's answer
    isCorrect: Boolean,
    pointsEarned: Number
  }],
  score: { type: Number, min: 0 },
  totalPoints: Number,
  percentage: { type: Number, min: 0, max: 100 },
  passed: Boolean,
  startedAt: { type: Date, default: Date.now },
  submittedAt: Date,
  timeSpent: Number // In seconds
});

const quizSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Quiz title is required'],
    trim: true
  },
  description: String,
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
  questions: [questionSchema],
  duration: {
    type: Number, // Minutes
    default: 30
  },
  passingScore: {
    type: Number, // Percentage
    default: 70
  },
  maxAttempts: {
    type: Number,
    default: 3
  },
  shuffleQuestions: {
    type: Boolean,
    default: false
  },
  showAnswers: {
    type: Boolean,
    default: true // Show correct answers after submission
  },
  availableFrom: Date,
  availableTo: Date,
  isPublished: {
    type: Boolean,
    default: false
  },
  attempts: [attemptSchema]
}, {
  timestamps: true
});

quizSchema.index({ course: 1 });

// Virtual for total points
quizSchema.virtual('totalPoints').get(function() {
  return this.questions.reduce((sum, q) => sum + (q.points || 1), 0);
});

module.exports = mongoose.model('Quiz', quizSchema);
