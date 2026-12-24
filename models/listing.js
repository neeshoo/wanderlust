const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const Review = require("./review.js");
const Booking = require("./booking.js");
const {
  CATEGORY_VALUES,
  DEFAULT_LISTING_IMAGE,
  DEFAULT_COORDINATES,
} = require("../utils/constants.js");

const listingSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    image: {
      url: {
        type: String,
        default: DEFAULT_LISTING_IMAGE.url,
      },
      filename: {
        type: String,
        default: DEFAULT_LISTING_IMAGE.filename,
      },
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    location: {
      type: String,
      required: true,
      trim: true,
    },
    country: {
      type: String,
      required: true,
      trim: true,
    },
    reviews: [
      {
        type: Schema.Types.ObjectId,
        ref: "Review",
      },
    ],
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    geometry: {
      type: {
        type: String,
        enum: ["Point"],
        required: true,
        default: "Point",
      },
      coordinates: {
        type: [Number],
        required: true,
        default: DEFAULT_COORDINATES,
      },
    },
    category: {
      type: String,
      enum: CATEGORY_VALUES,
      default: "room",
    },
    maxGuests: {
      type: Number,
      default: 4,
      min: 1,
      max: 24,
    },
    bedrooms: {
      type: Number,
      default: 2,
      min: 0,
      max: 30,
    },
    bathrooms: {
      type: Number,
      default: 1,
      min: 1,
      max: 30,
    },
    amenities: {
      type: [String],
      default: ["wifi", "ac", "parking"],
    },
  },
  { timestamps: true }
);

listingSchema.index({ title: "text", location: "text", country: "text", description: "text" });
listingSchema.index({ category: 1, price: 1 });

listingSchema.post("findOneAndDelete", async (listing) => {
  if (listing) {
    await Review.deleteMany({ _id: { $in: listing.reviews } });
    await Booking.deleteMany({ listing: listing._id });
  }
});

const Listing = mongoose.model("Listing", listingSchema);
module.exports = Listing;
