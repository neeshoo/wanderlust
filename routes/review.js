const express = require("express");
const router = express.Router({ mergeParams: true });
const wrapAsync = require("../utils/wrapAsyc.js");
const {
  validateReview,
  isLoggedIn,
  isReviewAuthor,
  validateObjectId,
} = require("../middleware.js");

const reviewController = require("../controllers/reviews.js");

// Post Review Route
router.post(
  "/",
  isLoggedIn,
  validateObjectId("id"),
  validateReview,
  wrapAsync(reviewController.createReview)
);

// Delete Review Route
router.delete(
  "/:reviewId",
  isLoggedIn,
  validateObjectId("id"),
  validateObjectId("reviewId"),
  isReviewAuthor,
  wrapAsync(reviewController.destroyReview)
);

module.exports = router;
