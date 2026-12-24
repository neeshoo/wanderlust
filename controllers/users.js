const User = require("../models/user");
const Listing = require("../models/listing");
const { getAverageRating } = require("../utils/constants.js");

module.exports.renderSignupForm = (req, res) => {
  res.render("users/signup.ejs");
};

module.exports.signup = async (req, res, next) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      req.flash("error", "All fields are required.");
      return res.redirect("/signup");
    }
    const newUser = new User({ email: email.trim(), username: username.trim() });
    const registeredUser = await User.register(newUser, password);
    req.login(registeredUser, (err) => {
      if (err) {
        return next(err);
      }
      req.flash("success", `Welcome to WanderLust, ${registeredUser.username}!`);
      res.redirect("/listings");
    });
  } catch (e) {
    req.flash("error", e.message);
    res.redirect("/signup");
  }
};

// Keep backwards compatibility alias in case anything references the old spelling
module.exports.singup = module.exports.signup;

module.exports.renderLoginForm = (req, res) => {
  const nextParam = typeof req.query.next === "string" ? req.query.next : "";
  const safeNext =
    nextParam.startsWith("/") && !nextParam.startsWith("//") && !nextParam.startsWith("/\\")
      ? nextParam
      : (req.session && req.session.redirectUrl) || "";
  if (safeNext && req.session) {
    req.session.redirectUrl = safeNext;
  }
  res.render("users/login.ejs", { nextUrl: safeNext });
};

module.exports.login = async (req, res) => {
  req.flash("success", `Welcome back to WanderLust, ${req.user.username}!`);
  const redirectUrl = res.locals.redirectUrl || "/listings";
  res.redirect(redirectUrl);
};

module.exports.logout = (req, res, next) => {
  req.logout((err) => {
    if (err) {
      return next(err);
    }
    req.flash("success", "You are logged out!");
    res.redirect("/listings");
  });
};

module.exports.renderWishlist = async (req, res) => {
  const user = await User.findById(req.user._id).populate({
    path: "wishlist",
    populate: { path: "reviews", select: "rating" },
  });

  const savedListings = (user && user.wishlist ? user.wishlist : []).filter(Boolean);
  const listingStats = savedListings.reduce((acc, listing) => {
    acc[listing._id.toString()] = {
      avgRating: getAverageRating(listing.reviews),
      reviewCount: Array.isArray(listing.reviews) ? listing.reviews.length : 0,
    };
    return acc;
  }, {});

  res.render("users/wishlist.ejs", { savedListings, listingStats });
};

module.exports.renderMyListings = async (req, res) => {
  const myListings = await Listing.find({ owner: req.user._id })
    .populate("reviews", "rating")
    .sort({ createdAt: -1 });

  const listingStats = myListings.reduce((acc, listing) => {
    acc[listing._id.toString()] = {
      avgRating: getAverageRating(listing.reviews),
      reviewCount: Array.isArray(listing.reviews) ? listing.reviews.length : 0,
    };
    return acc;
  }, {});

  res.render("users/my-listings.ejs", { myListings, listingStats });
};
