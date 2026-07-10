import express from "express";
import session from "express-session";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

// ── הגדרות ──────────────────────────────────────────────
// הסיסמה המשותפת לחברי הלהקה. שנו אותה כאן (או דרך משתנה סביבה BAND_PASSWORD).
const BAND_PASSWORD = process.env.BAND_PASSWORD || "petziot2026";
const SESSION_SECRET = process.env.SESSION_SECRET || "change-this-secret-in-production";

// מיקום קבצי המידע. בענן אפשר להצביע על דיסק קבוע דרך DATA_DIR.
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const SEED_DIR = path.join(__dirname, "data");

// יצירת תיקיית המידע וזריעת ברירות מחדל אם חסרות (חשוב בדיסק ריק בענן)
function ensureData() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  for (const file of ["news.json", "schedule.json"]) {
    const dest = path.join(DATA_DIR, file);
    if (!fs.existsSync(dest)) {
      const seed = path.join(SEED_DIR, file);
      fs.writeFileSync(dest, fs.existsSync(seed) ? fs.readFileSync(seed) : "[]");
    }
  }
}
ensureData();

// מאחורי פרוקסי של ספק הענן (Render וכו') — נדרש כדי שעוגיית secure תעבוד
if (IS_PROD) app.set("trust proxy", 1);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: IS_PROD, // HTTPS בלבד בסביבת ייצור
      maxAge: 1000 * 60 * 60 * 24 * 7, // שבוע
    },
  })
);

// ── עוזרי מידע ───────────────────────────────────────────
function readJSON(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), "utf8"));
  } catch {
    return fallback;
  }
}
function writeJSON(name, data) {
  fs.writeFileSync(path.join(DATA_DIR, name), JSON.stringify(data, null, 2), "utf8");
}

// ── מידלוור אימות ────────────────────────────────────────
function requireAuth(req, res, next) {
  if (req.session && req.session.authed) return next();
  return res.status(401).json({ error: "נדרשת התחברות" });
}

// ── עמודים פתוחים (מגישים לפני static כדי לשלוט בגישה) ────
app.get("/band.html", (req, res) => {
  if (req.session && req.session.authed) {
    return res.sendFile(path.join(__dirname, "private", "band.html"));
  }
  return res.redirect("/login.html");
});

app.use(express.static(path.join(__dirname, "public")));

// ── ממשק API ────────────────────────────────────────────

// חדשות (פתוח לכולם)
app.get("/api/news", (req, res) => {
  res.json(readJSON("news.json", []));
});

// מצב התחברות
app.get("/api/session", (req, res) => {
  res.json({ authed: !!(req.session && req.session.authed) });
});

// התחברות עם סיסמה משותפת
app.post("/api/login", (req, res) => {
  const { password } = req.body || {};
  if (password === BAND_PASSWORD) {
    req.session.authed = true;
    return res.json({ ok: true });
  }
  return res.status(401).json({ ok: false, error: "סיסמה שגויה" });
});

// התנתקות
app.post("/api/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// לוח הופעות/חזרות (מוגן)
app.get("/api/schedule", requireAuth, (req, res) => {
  res.json(readJSON("schedule.json", []));
});

// הוספת אירוע ללוח (מוגן)
app.post("/api/schedule", requireAuth, (req, res) => {
  const { date, time, title, location, type, notes } = req.body || {};
  if (!date || !title) {
    return res.status(400).json({ error: "חובה למלא תאריך וכותרת" });
  }
  const list = readJSON("schedule.json", []);
  const item = {
    id: Date.now().toString(),
    date,
    time: time || "",
    title,
    location: location || "",
    type: type || "הופעה",
    notes: notes || "",
  };
  list.push(item);
  list.sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  writeJSON("schedule.json", list);
  res.json({ ok: true, item });
});

// מחיקת אירוע (מוגן)
app.delete("/api/schedule/:id", requireAuth, (req, res) => {
  const list = readJSON("schedule.json", []).filter((x) => x.id !== req.params.id);
  writeJSON("schedule.json", list);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`\n🎸  זמן פציעות — האתר עלה בפורט ${PORT}`);
  if (!IS_PROD) console.log(`    מקומי: http://localhost:${PORT}  ·  סיסמת הלהקה: ${BAND_PASSWORD}`);
  if (IS_PROD && SESSION_SECRET === "change-this-secret-in-production")
    console.warn("    ⚠️  הגדירו SESSION_SECRET אקראי במשתני הסביבה!");
  console.log("");
});
