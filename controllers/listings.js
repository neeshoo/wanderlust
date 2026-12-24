const Listing = require("../models/listing");
const Booking = require("../models/booking");
const User = require("../models/user");
const mbxGeocoding = require("@mapbox/mapbox-sdk/services/geocoding");
const {
  CATEGORY_VALUES,
  DEFAULT_LISTING_IMAGE,
  DEFAULT_COORDINATES,
  escapeRegex,
  normalizeCategory,
  getAverageRating,
} = require("../utils/constants.js");

let geocodingClient = null;
function getGeocodingClient() {
  if (geocodingClient) return geocodingClient;
  const mapToken = process.env.MAP_TOKEN;
  if (!mapToken) return null;
  try {
    geocodingClient = mbxGeocoding({ accessToken: mapToken });
    return geocodingClient;
  } catch (err) {
    console.warn("Mapbox geocoding client unavailable:", err.message);
    return null;
  }
}

async function geocodeWithNominatim(query) {
  if (typeof fetch !== "function" || !query) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "WanderLust-App/1.0" },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data) && data[0] && data[0].lon && data[0].lat) {
      const lng = Number(data[0].lon);
      const lat = Number(data[0].lat);
      if (Number.isFinite(lng) && Number.isFinite(lat)) {
        return { type: "Point", coordinates: [lng, lat] };
      }
    }
  } catch (err) {
    // Ignore network/timeout errors and fall through to default coordinates
  } finally {
    clearTimeout(timeout);
  }
  return null;
}

async function geocodeLocation(location, country) {
  const query = [location, country].filter(Boolean).join(", ");
  const client = getGeocodingClient();
  if (client && query) {
    try {
      const response = await client
        .forwardGeocode({
          query,
          limit: 1,
        })
        .send();
      const feature = response && response.body && response.body.features && response.body.features[0];
      if (feature && feature.geometry && Array.isArray(feature.geometry.coordinates)) {
        return feature.geometry;
      }
    } catch (err) {
      console.warn("Mapbox geocoding failed, trying OpenStreetMap fallback:", err.message);
    }
  }

  const osmResult = await geocodeWithNominatim(query);
  if (osmResult) return osmResult;

  return { type: "Point", coordinates: DEFAULT_COORDINATES };
}

function enrichListingsWithRatings(listings) {
  return listings.map((doc) => {
    const avgRating = getAverageRating(doc.reviews);
    const reviewCount = Array.isArray(doc.reviews) ? doc.reviews.length : 0;
    return {
      listing: doc,
      avgRating,
      reviewCount,
    };
  });
}

// Index route (shows all listings with search, category filter, price filter, and sorting)
module.exports.index = async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const rawCategory = typeof req.query.category === "string" ? req.query.category : "";
  const activeCategory = normalizeCategory(rawCategory);
  const sort = typeof req.query.sort === "string" ? req.query.sort : "newest";
  const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== "" ? Number(req.query.minPrice) : null;
  const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== "" ? Number(req.query.maxPrice) : null;
  const minGuests = req.query.minGuests !== undefined && req.query.minGuests !== "" ? Number(req.query.minGuests) : null;

  const query = {};

  if (activeCategory && activeCategory !== "all" && CATEGORY_VALUES.includes(activeCategory)) {
    query.category = activeCategory;
  }

  if (q) {
    const regex = new RegExp(escapeRegex(q), "i");
    query.$or = [
      { title: regex },
      { location: regex },
      { country: regex },
      { description: regex },
      { category: regex },
    ];
  }

  if (minPrice !== null && Number.isFinite(minPrice) && minPrice >= 0) {
    query.price = { ...(query.price || {}), $gte: minPrice };
  }
  if (maxPrice !== null && Number.isFinite(maxPrice) && maxPrice >= 0) {
    query.price = { ...(query.price || {}), $lte: maxPrice };
  }
  if (minGuests !== null && Number.isFinite(minGuests) && minGuests >= 1) {
    query.maxGuests = { $gte: minGuests };
  }

  let sortOption = { createdAt: -1 };
  if (sort === "price_asc") sortOption = { price: 1 };
  else if (sort === "price_desc") sortOption = { price: -1 };
  else if (sort === "newest") sortOption = { createdAt: -1 };

  const allListings = await Listing.find(query)
    .populate("reviews", "rating")
    .sort(sortOption);

  let enriched = enrichListingsWithRatings(allListings);

  if (sort === "rating") {
    enriched.sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0));
  }

  const wishlistIds = new Set(
    req.user && Array.isArray(req.user.wishlist)
      ? req.user.wishlist.map((id) => id.toString())
      : []
  );

  res.render("listings/index.ejs", {
    allListings: enriched.map((e) => e.listing),
    listingStats: enriched.reduce((acc, e) => {
      acc[e.listing._id.toString()] = { avgRating: e.avgRating, reviewCount: e.reviewCount };
      return acc;
    }, {}),
    searchQuery: q,
    activeCategory: activeCategory && activeCategory !== "all" ? activeCategory : "all",
    activeSort: sort,
    minPrice: req.query.minPrice || "",
    maxPrice: req.query.maxPrice || "",
    minGuests: req.query.minGuests || "",
    wishlistIds,
  });
};

// Category path alias handler (e.g. /listings/mountain -> /listings?category=mountain)
module.exports.filter = async (req, res) => {
  const slug = req.path.replace(/^\/+/, "");
  const normalized = normalizeCategory(slug);
  if (normalized && normalized !== "all") {
    return res.redirect(`/listings?category=${encodeURIComponent(normalized)}`);
  }
  return res.redirect("/listings");
};

// New route (new listing form render)
module.exports.renderNewForm = (req, res) => {
  res.render("listings/new.ejs");
};

// Show route (show one listing in detail)
module.exports.showListing = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id)
    .populate({
      path: "reviews",
      options: { sort: { createdAt: -1 } },
      populate: { path: "author" },
    })
    .populate("owner");

  if (!listing) {
    req.flash("error", "Listing you requested for does not exist!");
    return res.redirect("/listings");
  }

  const avgRating = getAverageRating(listing.reviews);
  const reviewCount = listing.reviews.length;
  const isSaved = Boolean(
    req.user &&
      Array.isArray(req.user.wishlist) &&
      req.user.wishlist.some((itemId) => itemId.toString() === listing._id.toString())
  );

  // Upcoming booked date ranges to show availability notice
  const upcomingBookings = await Booking.find({
    listing: listing._id,
    status: "confirmed",
    checkOut: { $gte: new Date() },
  })
    .select("checkIn checkOut")
    .sort({ checkIn: 1 })
    .limit(10);

  res.render("listings/show.ejs", {
    listing,
    avgRating,
    reviewCount,
    isSaved,
    upcomingBookings,
  });
};

// Create route (create new listing)
module.exports.createListing = async (req, res) => {
  const data = req.body.listing;
  const geometry = await geocodeLocation(data.location, data.country);

  const newListing = new Listing(data);
  newListing.owner = req.user._id;
  newListing.geometry = geometry;

  if (req.file && req.file.path) {
    newListing.image = {
      url: req.file.path,
      filename: req.file.filename || "uploaded-image",
    };
  } else if (data.imageUrl) {
    newListing.image = {
      url: data.imageUrl,
      filename: "external-image",
    };
  } else {
    newListing.image = { ...DEFAULT_LISTING_IMAGE };
  }

  await newListing.save();
  req.flash("success", "New listing created successfully!");
  res.redirect(`/listings/${newListing._id}`);
};

// Edit route (render edit form)
module.exports.renderEditForm = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Listing you requested for does not exist!");
    return res.redirect("/listings");
  }

  let originalImageUrl = listing.image && listing.image.url ? listing.image.url : DEFAULT_LISTING_IMAGE.url;
  if (originalImageUrl.includes("res.cloudinary.com") && originalImageUrl.includes("/upload/")) {
    originalImageUrl = originalImageUrl.replace("/upload/", "/upload/w_400/");
  }

  res.render("listings/edit.ejs", { listing, originalImageUrl });
};

// Update route (update listing)
module.exports.updateListing = async (req, res) => {
  const { id } = req.params;
  const existing = await Listing.findById(id);
  if (!existing) {
    req.flash("error", "Listing you requested for does not exist!");
    return res.redirect("/listings");
  }

  const updates = { ...req.body.listing };
  const locationChanged =
    updates.location !== existing.location || updates.country !== existing.country;

  if (locationChanged) {
    updates.geometry = await geocodeLocation(updates.location, updates.country);
  }

  if (req.file && req.file.path) {
    updates.image = {
      url: req.file.path,
      filename: req.file.filename || "uploaded-image",
    };
  } else if (updates.imageUrl) {
    updates.image = {
      url: updates.imageUrl,
      filename: "external-image",
    };
  }

  delete updates.imageUrl;

  await Listing.findByIdAndUpdate(id, updates, { runValidators: true });
  req.flash("success", "Listing updated successfully!");
  res.redirect(`/listings/${id}`);
};

// Delete route
module.exports.destroyListing = async (req, res) => {
  const { id } = req.params;
  const deletedListing = await Listing.findByIdAndDelete(id);
  if (!deletedListing) {
    req.flash("error", "Listing not found.");
    return res.redirect("/listings");
  }
  req.flash("success", "Listing deleted!");
  res.redirect("/listings");
};

// Toggle wishlist item
module.exports.toggleWishlist = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id);
  if (!listing) {
    if (req.headers.accept && req.headers.accept.includes("application/json")) {
      return res.status(404).json({ error: "Listing not found" });
    }
    req.flash("error", "Listing not found.");
    return res.redirect("/listings");
  }

  const user = await User.findById(req.user._id);
  const alreadySaved = user.wishlist.some((itemId) => itemId.toString() === id);

  if (alreadySaved) {
    user.wishlist = user.wishlist.filter((itemId) => itemId.toString() !== id);
  } else {
    user.wishlist.push(listing._id);
  }
  await user.save();

  if (req.headers.accept && req.headers.accept.includes("application/json")) {
    return res.json({ saved: !alreadySaved });
  }

  req.flash(
    "success",
    alreadySaved ? "Removed from your wishlist." : "Saved to your wishlist!"
  );
  const returnTo = req.get("Referer");
  if (returnTo && returnTo.includes(req.get("host"))) {
    return res.redirect(returnTo);
  }
  return res.redirect(`/listings/${id}`);
};
