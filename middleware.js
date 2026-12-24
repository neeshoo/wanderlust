const mongoose = require("mongoose");
const Listing = require("./models/listing");
const Review = require("./models/review");
const Booking = require("./models/booking");
const ExpressError = require("./utils/ExpressError.js");
const { listingSchema, reviewSchema, bookingSchema } = require("./schema.js");

function isSafeRelativeUrl(url) {
  return (
    typeof url === "string" &&
    url.startsWith("/") &&
    !url.startsWith("//") &&
    !url.startsWith("/\\")
  );
}

module.exports.isLoggedIn = (req, res, next) => {
  if (!req.isAuthenticated()) {
    if (req.method === "GET" && isSafeRelativeUrl(req.originalUrl)) {
      req.session.redirectUrl = req.originalUrl;
    } else if (req.originalUrl) {
      // Never redirect back to a POST/PUT/DELETE action URL after login
      const parentMatch = String(req.originalUrl).match(/^(\/listings\/[a-fA-F0-9]{24})/);
      req.session.redirectUrl = parentMatch ? parentMatch[1] : "/listings";
    }
    req.flash("error", "You must be logged in to continue!");
    return res.redirect("/login");
  }
  next();
};

module.exports.saveRedirectUrl = (req, res, next) => {
  const fromBody = req.body && req.body.next;
  const fromSession = req.session && req.session.redirectUrl;
  const candidate = isSafeRelativeUrl(fromBody)
    ? fromBody
    : isSafeRelativeUrl(fromSession)
      ? fromSession
      : null;

  if (candidate) {
    // Safety net: strip action suffixes so login always lands on a GET page
    res.locals.redirectUrl = candidate.replace(/\/(bookings|reviews|wishlist)(\?.*)?$/, "");
  }
  if (req.session) {
    delete req.session.redirectUrl;
  }
  next();
};

module.exports.validateObjectId = (paramName = "id") => {
  return (req, res, next) => {
    const id = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(id)) {
      req.flash("error", "The requested resource could not be found.");
      return res.redirect("/listings");
    }
    next();
  };
};

module.exports.isOwner = async (req, res, next) => {
  let { id } = req.params;
  let listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Listing you requested for does not exist!");
    return res.redirect("/listings");
  }
  if (!listing.owner || !listing.owner.equals(res.locals.currUser._id)) {
    req.flash("error", "You are not the owner of this listing.");
    return res.redirect(`/listings/${id}`);
  }
  next();
};

module.exports.validateListing = (req, res, next) => {
  let { error, value } = listingSchema.validate(req.body, {
    abortEarly: false,
  });
  if (error) {
    let errMsg = error.details.map((el) => el.message).join(", ");
    throw new ExpressError(400, errMsg);
  }
  if (value.listing.amenities && !Array.isArray(value.listing.amenities)) {
    value.listing.amenities = [value.listing.amenities];
  } else if (!value.listing.amenities) {
    value.listing.amenities = [];
  }
  req.body = value;
  next();
};

module.exports.validateReview = (req, res, next) => {
  let { error, value } = reviewSchema.validate(req.body, {
    abortEarly: false,
  });
  if (error) {
    let errMsg = error.details.map((el) => el.message).join(", ");
    throw new ExpressError(400, errMsg);
  }
  req.body = value;
  next();
};

module.exports.validateBooking = (req, res, next) => {
  let { error, value } = bookingSchema.validate(req.body, {
    abortEarly: false,
  });
  if (error) {
    let errMsg = error.details.map((el) => el.message).join(", ");
    req.flash("error", `Invalid booking details: ${errMsg}`);
    return res.redirect(`/listings/${req.params.id}`);
  }
  req.body = value;
  next();
};

module.exports.isReviewAuthor = async (req, res, next) => {
  let { id, reviewId } = req.params;
  let review = await Review.findById(reviewId);
  if (!review) {
    req.flash("error", "Review not found.");
    return res.redirect(`/listings/${id}`);
  }
  if (!review.author || !review.author.equals(res.locals.currUser._id)) {
    req.flash("error", "You are not the author of this review.");
    return res.redirect(`/listings/${id}`);
  }
  next();
};

module.exports.isBookingGuestOrHost = async (req, res, next) => {
  const { bookingId } = req.params;
  const booking = await Booking.findById(bookingId).populate("listing");
  if (!booking) {
    req.flash("error", "Booking not found.");
    return res.redirect("/bookings");
  }
  const userId = res.locals.currUser._id;
  const isGuest = booking.guest && booking.guest.equals(userId);
  const isHost =
    booking.listing && booking.listing.owner && booking.listing.owner.equals(userId);
  if (!isGuest && !isHost) {
    req.flash("error", "You are not authorized to manage this booking.");
    return res.redirect("/bookings");
  }
  next();
};
