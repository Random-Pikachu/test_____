const mongoose = require('mongoose');

const connectionString = 'mongodb+srv://randomPikachu:sangam123@cluster0.cvlp5es.mongodb.net/';
const dbName = 'splitTrip';

async function connectDB() {
  await mongoose.connect(connectionString, {
    dbName,
  });

  console.log(`MongoDB connected to database: ${dbName}`);
}

module.exports = connectDB;
