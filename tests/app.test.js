const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const mongoose = require("mongoose");

const {
  calculateBookingPricing,
  normalizeCategory,
  escapeRegex,
  safeJsonForScript,
  getAverageRating,
} = require("../utils/constants.js");
const { listingSchema, reviewSchema, bookingSchema } = require("../schema.js");
const { isLoggedIn, saveRedirectUrl } = require("../middleware.js");
const app = require("../app.js");

test("calculateBookingPricing computes nights, fees, and 18% GST accurately", () => {
  const pricing = calculateBookingPricing(
    2000,
    new Date("2027-01-10"),
    new Date("2027-01-13")
  );
  assert.equal(pricing.nights, 3);
  assert.equal(pricing.basePrice, 6000);
  assert.equal(pricing.cleaningFee, 240);
  assert.equal(pricing.serviceFee, 480);
  assert.equal(pricing.taxes, Math.round((6000 + 240 + 480) * 0.18));
  assert.equal(pricing.totalPrice, 6000 + 240 + 480 + pricing.taxes);
});

test("normalizeCategory handles legacy category typos and aliases", () => {
  assert.equal(normalizeCategory("artic"), "arctic");
  assert.equal(normalizeCategory("Tample"), "temple");
  assert.equal(normalizeCategory("water"), "beach");
  assert.equal(normalizeCategory("trending"), "all");
});

test("safeJsonForScript escapes dangerous HTML characters", () => {
  const serialized = safeJsonForScript({ title: '</script><script>alert("xss")</script>' });
  assert.equal(serialized.includes("<"), false);
  assert.equal(serialized.includes(">"), false);
});

test("escapeRegex escapes special regex characters", () => {
  assert.equal(escapeRegex("Goa (Beach)?.*"), "Goa \\(Beach\\)\\?\\.\\*");
});

test("getAverageRating returns null for empty and rounded average for valid reviews", () => {
  assert.equal(getAverageRating([]), null);
  assert.equal(getAverageRating([{ rating: 4 }, { rating: 5 }]), 4.5);
});

test("Joi schemas validate valid payloads and reject invalid ones", () => {
  const validListing = listingSchema.validate({
    listing: {
      title: "Mountain View Cabin",
      description: "Cozy wooden cabin surrounded by pine trees.",
      location: "Manali",
      country: "India",
      price: 3200,
      category: "mountain",
      maxGuests: 4,
      bedrooms: 2,
      bathrooms: 1,
      amenities: ["wifi", "fireplace"],
    },
  });
  assert.equal(validListing.error, undefined);

  const invalidCategory = listingSchema.validate({
    listing: {
      title: "Mountain View Cabin",
      description: "Cozy wooden cabin surrounded by pine trees.",
      location: "Manali",
      country: "India",
      price: 3200,
      category: "spaceship",
    },
  });
  assert.ok(invalidCategory.error);

  const invalidBooking = bookingSchema.validate({
    booking: {
      checkIn: "2027-03-10",
      checkOut: "2027-03-08",
      guests: 2,
    },
  });
  assert.ok(invalidBooking.error);

  const validReview = reviewSchema.validate({
    review: { rating: 5, comment: "Clean rooms and great host!" },
  });
  assert.equal(validReview.error, undefined);
});

test("isLoggedIn and saveRedirectUrl prevent redirecting to POST action URLs", () => {
  const req = {
    method: "POST",
    originalUrl: "/listings/6b2cd8b6603c9798fe6506ad/bookings",
    isAuthenticated: () => false,
    session: {},
    flash: () => {},
  };
  let target = null;
  isLoggedIn(req, { redirect: (u) => { target = u; } }, () => {
    throw new Error("Should not call next");
  });
  assert.equal(target, "/login");
  assert.equal(req.session.redirectUrl, "/listings/6b2cd8b6603c9798fe6506ad");

  const reqSave = {
    body: { next: "/listings/6b2cd8b6603c9798fe6506ad/bookings" },
    session: {},
  };
  const resSave = { locals: {} };
  saveRedirectUrl(reqSave, resSave, () => {});
  assert.equal(resSave.locals.redirectUrl, "/listings/6b2cd8b6603c9798fe6506ad");
});

test("HTTP routes respond with expected status codes and health payload", async () => {
  const server = app.listen(0);
  const port = server.address().port;

  function request(path) {
    return new Promise((resolve, reject) => {
      http
        .get({ host: "127.0.0.1", port, path }, (res) => {
          let body = "";
          res.on("data", (chunk) => (body += chunk));
          res.on("end", () =>
            resolve({
              status: res.statusCode,
              location: res.headers.location,
              headers: res.headers,
              body,
            })
          );
        })
        .on("error", reject);
    });
  }

  try {
    const health = await request("/health");
    assert.equal(health.status, 200);
    assert.equal(health.headers["x-content-type-options"], "nosniff");
    assert.equal(health.headers["x-frame-options"], "SAMEORIGIN");
    assert.equal(health.headers["x-powered-by"], undefined);
    const healthJson = JSON.parse(health.body);
    assert.equal(healthJson.status, "ok");
    assert.equal(typeof healthJson.uptimeSeconds, "number");

    const root = await request("/");
    assert.equal(root.status, 302);
    assert.equal(root.location, "/listings");

    for (const path of ["/privacy", "/terms", "/login", "/signup"]) {
      const res = await request(path);
      assert.equal(res.status, 200, `Expected 200 for ${path}`);
    }

    const notFound = await request("/route-does-not-exist-xyz");
    assert.equal(notFound.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect().catch(() => {});
  }
});
