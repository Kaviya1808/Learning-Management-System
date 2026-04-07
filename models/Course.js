// models/Course.js
// Course schema with materials, modules, and metadata

const mongoose = require('mongoose');

// Sub-schema for course materials (videos, PDFs, links)
const materialSchema = new mongoose.Schema({
  title: { type: String, required: true },
  type: { 
    type: String, 
    enum: ['video', 'pdf', 'link', 'text', 'ppt'], 
    required: true 
  },
  url: String,
  content: String, // For text-based materials
  duration: Number, // In minutes for videos
  order: { type: Number, default: 0 },
  isPublic: { type: Boolean, default: false }
}, { timestamps: true });

// Sub-schema for course modules/sections
const moduleSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  order: { type: Number, default: 0 },
  materials: [materialSchema]
});

const courseSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Course title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Course description is required'],
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  shortDescription: {
    type: String,
    maxlength: [200, 'Short description cannot exceed 200 characters']
  },
  instructor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  category: {
    type: String,
    required: true,
    enum: ['Technology', 'Business', 'Design', 'Marketing', 'Science', 'Arts', 'Language', 'Other']
  },
  level: {
    type: String,
    enum: ['Beginner', 'Intermediate', 'Advanced'],
    default: 'Beginner'
  },
  thumbnail: {
    type: String,
    default: '/images/default-course.png'
  },
  price: {
    type: Number,
    default: 0,
    min: 0
  },
  duration: {
    type: Number, // Total hours
    default: 0
  },
  modules: [moduleSchema],
  tags: [String],
  prerequisites: [String],
  objectives: [String], // What students will learn
  maxStudents: {
    type: Number,
    default: 100
  },
  enrolledCount: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['draft', 'published', 'archived'],
    default: 'draft'
  },
  rating: {
    average: { type: Number, default: 0, min: 0, max: 5 },
    count: { type: Number, default: 0 }
  },
  reviews: [{
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rating: { type: Number, min: 1, max: 5 },
    comment: String,
    createdAt: { type: Date, default: Date.now }
  }],
  certificateTemplate: {
    type: String,
    default: 'default'
  },
  passingScore: {
    type: Number,
    default: 70 // Percentage required to pass
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Index for search
courseSchema.index({ title: 'text', description: 'text', tags: 'text' });
courseSchema.index({ instructor: 1, status: 1 });
courseSchema.index({ category: 1, level: 1 });

// Virtual for total material count
courseSchema.virtual('totalMaterials').get(function() {
  return this.modules.reduce((total, mod) => total + mod.materials.length, 0);
});

module.exports = mongoose.model('Course', courseSchema);
