const Joi = require("joi");
const { CATEGORY_VALUES, AMENITY_KEYS } = require("./utils/constants.js");

module.exports.listingSchema = Joi.object({
  listing: Joi.object({
    title: Joi.string().trim().min(3).max(120).required(),
    description: Joi.string().trim().min(10).max(2000).required(),
    location: Joi.string().trim().min(2).max(120).required(),
    country: Joi.string().trim().min(2).max(100).required(),
    price: Joi.number().required().min(0),
    image: Joi.string().allow("", null),
    imageUrl: Joi.string().uri().allow("", null),
    category: Joi.string()
      .valid(...CATEGORY_VALUES)
      .default("room"),
    maxGuests: Joi.number().integer().min(1).max(24).default(4),
    bedrooms: Joi.number().integer().min(0).max(30).default(2),
    bathrooms: Joi.number().integer().min(1).max(30).default(1),
    amenities: Joi.alternatives()
      .try(
        Joi.array().items(Joi.string().valid(...AMENITY_KEYS)),
        Joi.string().valid(...AMENITY_KEYS)
      )
      .optional(),
  }).required(),
});

module.exports.reviewSchema = Joi.object({
  review: Joi.object({
    rating: Joi.number().required().min(1).max(5),
    comment: Joi.string().trim().min(2).max(1000).required(),
  }).required(),
});

module.exports.bookingSchema = Joi.object({
  booking: Joi.object({
    checkIn: Joi.date().iso().required(),
    checkOut: Joi.date().iso().greater(Joi.ref("checkIn")).required(),
    guests: Joi.number().integer().min(1).max(24).required(),
  }).required(),
});
