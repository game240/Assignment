const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { pool } = require("../lib/db");

const router = express.Router();

router.get("/api/check-id", async (req, res) => {
  const { id } = req.query;
  if (!id || typeof id !== "string" || !id.trim()) {
    return res.status(400).json({ ok: false, message: "Invalid id" });
  }
  try {
    const q = await pool.query("SELECT 1 FROM users WHERE username = $1", [id.trim()]);
    const exists = q.rowCount > 0;
    return res.json({ ok: true, available: !exists });
  } catch (e) {
    return res.status(500).json({ ok: false });
  }
});

router.post("/api/register", async (req, res) => {
  const { id, pw1, pw2 } = req.body;
  if (!id || !pw1 || !pw2) {
    return res.status(400).json({ ok: false, message: "Missing fields." });
  }
  if (pw1 !== pw2) {
    return res.status(400).json({ ok: false, message: "Passwords do not match." });
  }
  try {
    const q = await pool.query("SELECT 1 FROM users WHERE username = $1", [id]);
    if (q.rowCount > 0) {
      return res.status(409).json({ ok: false, message: "ID already exists." });
    }
    const hash = await bcrypt.hash(pw1, 10);
    // id 컬럼은 GENERATED ALWAYS AS IDENTITY로 자동 생성되므로 INSERT에서 제외
    await pool.query("INSERT INTO users (username, password) VALUES ($1, $2)", [id, hash]);
    return res.json({ ok: true, message: "Registration successful." });
  } catch (e) {
    console.error("Registration error:", e);
    return res.status(500).json({ ok: false, message: e.message || "Server error" });
  }
});

router.post("/api/login", async (req, res) => {
  const { id, pw } = req.body;
  if (!id || !pw) {
    return res.status(400).send("Missing credentials.");
  }
  try {
    const q = await pool.query("SELECT username, password FROM users WHERE username = $1", [id]);
    if (q.rowCount === 0) {
      return res.status(401).send("Invalid ID or password.");
    }
    const user = q.rows[0];
    const ok = await bcrypt.compare(pw, user.password);
    if (!ok) {
      return res.status(401).send("Invalid ID or password.");
    }
    const token = jwt.sign({ sub: user.username }, process.env.JWT_SECRET || "dev_secret", {
      expiresIn: "1h",
    });
    return res.json({ token });
  } catch (e) {
    return res.status(500).send("Server error");
  }
});

router.get("/api/me", (req, res) => {
  const auth = req.headers["authorization"] || "";
  const parts = auth.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") {
    return res.status(401).send("Unauthorized");
  }
  try {
    const payload = jwt.verify(parts[1], process.env.JWT_SECRET || "dev_secret");
    return res.json({ id: payload.sub });
  } catch (_e) {
    return res.status(401).send("Unauthorized");
  }
});

module.exports = router;
