if (process.env.NODE_ENV !== "production") {
  require("dotenv").config();
}

const mongoose = require("mongoose");
const initData = require("./data.js");
const Listing = require("../models/listing.js");
const Review = require("../models/review.js");
const Booking = require("../models/booking.js");
const User = require("../models/user.js");

const MONGO_URL =
  process.env.ATLASDB_URL ||
  process.env.MONGO_URL ||
  "mongodb://127.0.0.1:27017/wanderlust";

async function initDB() {
  await mongoose.connect(MONGO_URL);
  console.log("Connected to DB");

  // Ensure a valid demo host user exists so seeded listings never have a dangling owner
  let hostUser = await User.findOne({ username: "wanderlust_host" });
  if (!hostUser) {
    const newHost = new User({
      username: "wanderlust_host",
      email: "host@wanderlust.local",
    });
    hostUser = await User.register(newHost, "wanderlust123");
    console.log("Created demo host user: wanderlust_host (password: wanderlust123)");
  }

  await Review.deleteMany({});
  await Booking.deleteMany({});
  await Listing.deleteMany({});

  const listingsWithOwner = initData.data.map((obj) => ({
    ...obj,
    owner: hostUser._id,
  }));

  await Listing.insertMany(listingsWithOwner);
  console.log(`Initialized ${listingsWithOwner.length} sample listings.`);
}

initDB()
  .catch((err) => {
    console.error("Failed to initialize DB:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.connection.close();
  });
