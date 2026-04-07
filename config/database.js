// config/database.js
// MongoDB connection configuration using Mongoose v8

const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);

    // Drop all stale unique indexes that cause null duplicate key errors
    const stalIndexes = [
      { collection: 'enrollments', index: 'certificateId_1' },
      { collection: 'certificates', index: 'certificateId_1' }
    ];

    for (const { collection, index } of stalIndexes) {
      try {
        await conn.connection.collection(collection).dropIndex(index);
        console.log(`🧹 Dropped stale index: ${collection}.${index}`);
      } catch (e) {
        // Index does not exist — safe to ignore
      }
    }

  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

mongoose.connection.on('disconnected', () => {
  console.log('⚠️  MongoDB disconnected');
});

mongoose.connection.on('error', (err) => {
  console.error(`MongoDB error: ${err}`);
});

module.exports = connectDB;