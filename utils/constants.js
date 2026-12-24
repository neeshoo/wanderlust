const CATEGORIES = [
  { key: "room", label: "Rooms", icon: "fa-solid fa-bed" },
  { key: "iconic", label: "Iconic Cities", icon: "fa-solid fa-mountain-city" },
  { key: "mountain", label: "Mountains", icon: "fa-solid fa-mountain" },
  { key: "castle", label: "Castles", icon: "fa-brands fa-fort-awesome" },
  { key: "pool", label: "Amazing Pools", icon: "fa-solid fa-person-swimming" },
  { key: "camping", label: "Camping", icon: "fa-solid fa-campground" },
  { key: "farm", label: "Farms", icon: "fa-solid fa-tractor" },
  { key: "arctic", label: "Arctic", icon: "fa-regular fa-snowflake" },
  { key: "beach", label: "Beachfront", icon: "fa-solid fa-umbrella-beach" },
  { key: "dome", label: "Domes", icon: "fa-solid fa-igloo" },
  { key: "temple", label: "Temple", icon: "fa-solid fa-om" },
  { key: "other", label: "Unique Stays", icon: "fa-solid fa-compass" },
];

const CATEGORY_VALUES = CATEGORIES.map((c) => c.key);

const CATEGORY_LABEL_MAP = CATEGORIES.reduce((acc, c) => {
  acc[c.key] = c.label;
  return acc;
}, {});

const AMENITIES = [
  { key: "wifi", label: "Wi-Fi", icon: "fa-solid fa-wifi" },
  { key: "ac", label: "Air Conditioning", icon: "fa-regular fa-snowflake" },
  { key: "kitchen", label: "Kitchen", icon: "fa-solid fa-utensils" },
  { key: "parking", label: "Free Parking", icon: "fa-solid fa-square-parking" },
  { key: "pool", label: "Pool", icon: "fa-solid fa-water-ladder" },
  { key: "workspace", label: "Workspace", icon: "fa-solid fa-laptop" },
  { key: "tv", label: "TV", icon: "fa-solid fa-tv" },
  { key: "washer", label: "Washer", icon: "fa-solid fa-shirt" },
  { key: "pets", label: "Pet Friendly", icon: "fa-solid fa-paw" },
  { key: "breakfast", label: "Breakfast", icon: "fa-solid fa-mug-hot" },
  { key: "fireplace", label: "Fireplace", icon: "fa-solid fa-fire" },
  { key: "view", label: "Scenic View", icon: "fa-solid fa-binoculars" },
];

const AMENITY_KEYS = AMENITIES.map((a) => a.key);

const DEFAULT_LISTING_IMAGE = {
  url: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80",
  filename: "default-listing",
};

const DEFAULT_COORDINATES = [75.7873, 26.9124]; // Jaipur, India fallback [lng, lat]

function escapeRegex(value = "") {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function safeJsonForScript(obj) {
  return JSON.stringify(obj)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function normalizeCategory(value) {
  if (!value) return "";
  const cleaned = String(value).trim().toLowerCase();
  if (cleaned === "artic") return "arctic";
  if (cleaned === "tample") return "temple";
  if (cleaned === "water") return "beach";
  if (cleaned === "recently-added" || cleaned === "new" || cleaned === "trending" || cleaned === "all") {
    return "all";
  }
  return cleaned;
}

function getAverageRating(reviews = []) {
  if (!Array.isArray(reviews) || reviews.length === 0) return null;
  const valid = reviews.filter((r) => r && typeof r.rating === "number");
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, r) => acc + r.rating, 0);
  return Number((sum / valid.length).toFixed(1));
}

function calculateBookingPricing(nightlyRate, checkInDate, checkOutDate) {
  const msPerDay = 24 * 60 * 60 * 1000;
  const startUtc = Date.UTC(
    checkInDate.getUTCFullYear(),
    checkInDate.getUTCMonth(),
    checkInDate.getUTCDate()
  );
  const endUtc = Date.UTC(
    checkOutDate.getUTCFullYear(),
    checkOutDate.getUTCMonth(),
    checkOutDate.getUTCDate()
  );
  const nights = Math.round((endUtc - startUtc) / msPerDay);
  const rate = Number(nightlyRate) || 0;
  const basePrice = nights * rate;
  const cleaningFee = nights > 0 ? Math.round(rate * 0.12) : 0;
  const serviceFee = Math.round(basePrice * 0.08);
  const taxes = Math.round((basePrice + cleaningFee + serviceFee) * 0.18);
  const totalPrice = basePrice + cleaningFee + serviceFee + taxes;

  return { nights, nightlyRate: rate, basePrice, cleaningFee, serviceFee, taxes, totalPrice };
}

module.exports = {
  CATEGORIES,
  CATEGORY_VALUES,
  CATEGORY_LABEL_MAP,
  AMENITIES,
  AMENITY_KEYS,
  DEFAULT_LISTING_IMAGE,
  DEFAULT_COORDINATES,
  escapeRegex,
  safeJsonForScript,
  normalizeCategory,
  getAverageRating,
  calculateBookingPricing,
};
