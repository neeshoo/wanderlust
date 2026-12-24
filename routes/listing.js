const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsyc.js");
const {
  isLoggedIn,
  isOwner,
  validateListing,
  validateObjectId,
  validateBooking,
} = require("../middleware.js");

const listingController = require("../controllers/listings.js");
const bookingController = require("../controllers/bookings.js");
const multer = require("multer");
const { storage, isCloudinaryConfigured } = require("../cloudConfig.js");

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

function handleOptionalUpload(req, res, next) {
  if (!isCloudinaryConfigured) {
    return next();
  }
  upload.single("listing[image]")(req, res, (err) => {
    if (err) {
      req.flash("error", `Image upload failed: ${err.message}`);
      const fallback = req.params.id ? `/listings/${req.params.id}/edit` : "/listings/new";
      return res.redirect(fallback);
    }
    next();
  });
}

// Category path filter aliases
const categoryAliases = [
  "/room",
  "/iconic",
  "/arctic",
  "/artic",
  "/castle",
  "/mountain",
  "/pool",
  "/water",
  "/beach",
  "/farm",
  "/dome",
  "/camping",
  "/temple",
  "/tample",
  "/other",
  "/recently-added",
  "/trending",
  "/new",
];

// Keep /new form route BEFORE /:slug aliases
router.get("/new", isLoggedIn, listingController.renderNewForm);

categoryAliases.forEach((slug) => {
  if (slug !== "/new") {
    router.get(slug, wrapAsync(listingController.filter));
  }
});

router
  .route("/")
  .get(wrapAsync(listingController.index))
  .post(
    isLoggedIn,
    handleOptionalUpload,
    validateListing,
    wrapAsync(listingController.createListing)
  );

router.get("/:id/bookings", validateObjectId("id"), (req, res) => {
  res.redirect(`/listings/${req.params.id}`);
});

router.get("/:id/reviews", validateObjectId("id"), (req, res) => {
  res.redirect(`/listings/${req.params.id}`);
});

router.get("/:id/wishlist", validateObjectId("id"), (req, res) => {
  res.redirect(`/listings/${req.params.id}`);
});

router.post(
  "/:id/wishlist",
  isLoggedIn,
  validateObjectId("id"),
  wrapAsync(listingController.toggleWishlist)
);

router.post(
  "/:id/bookings",
  isLoggedIn,
  validateObjectId("id"),
  validateBooking,
  wrapAsync(bookingController.createBooking)
);

router
  .route("/:id")
  .get(validateObjectId("id"), wrapAsync(listingController.showListing))
  .put(
    isLoggedIn,
    validateObjectId("id"),
    isOwner,
    handleOptionalUpload,
    validateListing,
    wrapAsync(listingController.updateListing)
  )
  .delete(
    isLoggedIn,
    validateObjectId("id"),
    isOwner,
    wrapAsync(listingController.destroyListing)
  );

// Edit Route
router.get(
  "/:id/edit",
  isLoggedIn,
  validateObjectId("id"),
  isOwner,
  wrapAsync(listingController.renderEditForm)
);

module.exports = router;
