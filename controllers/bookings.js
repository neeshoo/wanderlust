const Booking = require("../models/booking");
const Listing = require("../models/listing");
const { calculateBookingPricing } = require("../utils/constants.js");

module.exports.createBooking = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id);

  if (!listing) {
    req.flash("error", "Listing does not exist.");
    return res.redirect("/listings");
  }

  if (listing.owner && listing.owner.equals(req.user._id)) {
    req.flash("error", "You cannot reserve your own listing.");
    return res.redirect(`/listings/${id}`);
  }

  const checkIn = new Date(req.body.booking.checkIn);
  const checkOut = new Date(req.body.booking.checkOut);
  const guests = Number(req.body.booking.guests);

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (checkIn < today) {
    req.flash("error", "Check-in date cannot be in the past.");
    return res.redirect(`/listings/${id}`);
  }

  if (listing.maxGuests && guests > listing.maxGuests) {
    req.flash(
      "error",
      `This stay accommodates up to ${listing.maxGuests} guests.`
    );
    return res.redirect(`/listings/${id}`);
  }

  const pricing = calculateBookingPricing(listing.price, checkIn, checkOut);
  if (pricing.nights < 1) {
    req.flash("error", "Check-out date must be at least 1 night after check-in.");
    return res.redirect(`/listings/${id}`);
  }

  // Prevent overlapping confirmed bookings
  const conflict = await Booking.findOne({
    listing: listing._id,
    status: "confirmed",
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn },
  });

  if (conflict) {
    req.flash("error", "Those dates are already reserved. Please pick different dates.");
    return res.redirect(`/listings/${id}`);
  }

  const booking = new Booking({
    listing: listing._id,
    guest: req.user._id,
    checkIn,
    checkOut,
    guests,
    nights: pricing.nights,
    nightlyRate: pricing.nightlyRate,
    cleaningFee: pricing.cleaningFee,
    serviceFee: pricing.serviceFee,
    taxes: pricing.taxes,
    totalPrice: pricing.totalPrice,
    status: "confirmed",
  });

  await booking.save();
  req.flash(
    "success",
    `Reservation confirmed for ${pricing.nights} night${pricing.nights > 1 ? "s" : ""}! Total: ₹${pricing.totalPrice.toLocaleString("en-IN")}.`
  );
  res.redirect("/bookings");
};

module.exports.renderBookings = async (req, res) => {
  const myBookings = await Booking.find({ guest: req.user._id })
    .populate("listing")
    .sort({ createdAt: -1 });

  const myListings = await Listing.find({ owner: req.user._id }).select("_id");
  const myListingIds = myListings.map((l) => l._id);

  const hostBookings =
    myListingIds.length > 0
      ? await Booking.find({ listing: { $in: myListingIds } })
          .populate("listing")
          .populate("guest", "username email")
          .sort({ checkIn: 1 })
      : [];

  res.render("bookings/index.ejs", {
    myBookings,
    hostBookings,
  });
};

module.exports.cancelBooking = async (req, res) => {
  const { bookingId } = req.params;
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    req.flash("error", "Booking not found.");
    return res.redirect("/bookings");
  }
  booking.status = "cancelled";
  await booking.save();
  req.flash("success", "Reservation cancelled.");
  res.redirect("/bookings");
};
