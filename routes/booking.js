const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsyc.js");
const {
  isLoggedIn,
  validateObjectId,
  isBookingGuestOrHost,
} = require("../middleware.js");
const bookingController = require("../controllers/bookings.js");

router.get("/", isLoggedIn, wrapAsync(bookingController.renderBookings));

router.delete(
  "/:bookingId",
  isLoggedIn,
  validateObjectId("bookingId"),
  isBookingGuestOrHost,
  wrapAsync(bookingController.cancelBooking)
);

module.exports = router;
