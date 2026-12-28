if (process.env.NODE_ENV !== "production") {
  require("dotenv").config();
}

const express = require("express");
const app = express();
const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");
const ExpressError = require("./utils/ExpressError.js");
const session = require("express-session");
const flash = require("connect-flash");
const passport = require("passport");
const LocalStrategy = require("passport-local");
const User = require("./models/user.js");
const {
  CATEGORIES,
  CATEGORY_LABEL_MAP,
  AMENITIES,
  safeJsonForScript,
} = require("./utils/constants.js");

const listingRouter = require("./routes/listing.js");
const reviewRouter = require("./routes/review.js");
const userRouter = require("./routes/user.js");
const bookingRouter = require("./routes/booking.js");

const MONGO_URL =
  process.env.ATLASDB_URL ||
  process.env.MONGO_URL ||
  (process.env.NODE_ENV === "production" ? null : "mongodb://127.0.0.1:27017/wanderlust");

if (!MONGO_URL) {
  throw new Error("ATLASDB_URL or MONGO_URL must be set in production");
}
if (process.env.NODE_ENV === "production" && !process.env.SECRET) {
  throw new Error("SECRET must be set in production");
}

async function main() {
  await mongoose.connect(MONGO_URL);
  if (process.env.NODE_ENV === "production" && process.env.SEED_DEMO_LISTINGS === "true") {
    const Listing = require("./models/listing.js");
    const { data } = require("./init/data.js");
    const { randomBytes } = require("node:crypto");
    let host = await User.findOne({ username: "wanderlust_demo_host" });
    if (!host) {
      host = await User.register(new User({
        username: "wanderlust_demo_host",
        email: "demo-host@wanderlust.invalid",
      }), randomBytes(32).toString("hex"));
    }
    for (const item of data) {
      await Listing.updateOne(
        { title: item.title, owner: host._id },
        { $setOnInsert: { ...item, description: "Demo property for portfolio testing. " + item.description, owner: host._id } },
        { upsert: true, runValidators: true, setDefaultsOnInsert: true }
      );
    }
    console.log("Demo listings initialized without deleting existing data");
  }
}



app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride("_method"));
app.engine("ejs", ejsMate);
app.use(express.static(path.join(__dirname, "/public")));

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

const sessionOptions = {
  secret: process.env.SECRET || "wanderlust-dev-secret-change-in-production",
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 7 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  },
};

app.use(session(sessionOptions));
app.use(flash());

app.use(passport.initialize());
app.use(passport.session());
passport.use(new LocalStrategy(User.authenticate()));

passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

app.use((req, res, next) => {
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  res.locals.currUser = req.user;
  res.locals.searchQuery = typeof req.query.q === "string" ? req.query.q : "";
  res.locals.CATEGORIES = CATEGORIES;
  res.locals.CATEGORY_LABEL_MAP = CATEGORY_LABEL_MAP;
  res.locals.AMENITIES = AMENITIES;
  res.locals.safeJsonForScript = safeJsonForScript;
  next();
});

app.get("/healthz", (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ status: ready ? "ok" : "unavailable" });
});

// Root route -> redirect cleanly to listings explore page
app.get("/", (req, res) => {
  res.redirect("/listings");
});

// Legal / info pages
app.get("/privacy", (req, res) => {
  res.render("info/privacy.ejs");
});

app.get("/terms", (req, res) => {
  res.render("info/terms.ejs");
});

// Feature routers
app.use("/listings", listingRouter);
app.use("/listings/:id/reviews", reviewRouter);
app.use("/bookings", bookingRouter);
app.use("/", userRouter);

// 404 handler
app.all("*", (req, res, next) => {
  next(new ExpressError(404, "Page Not Found!"));
});

// Error handler
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  let { statusCode = 500, message = "Something went wrong!" } = err;
  if (err.name === "CastError") {
    statusCode = 404;
    message = "The requested resource could not be found.";
  } else if (err.name === "ValidationError") {
    statusCode = 400;
  }
  res.status(statusCode).render("error.ejs", { statusCode, message });
});

const PORT = process.env.PORT || 8080;
if (require.main === module) {
  main()
    .then(() => {
      console.log("Connected to DB");
      app.listen(PORT, "0.0.0.0", () => {
        console.log(`Server listening on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error("MongoDB startup connection error:", err.message);
      process.exit(1);
    });
}

module.exports = app;
