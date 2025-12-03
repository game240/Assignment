const express = require("express");
const path = require("path");

const router = express.Router();

router.get("/", (_req, res) => res.redirect("/login"));

router.get("/login", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "..", "..", "client", "views", "login.html"));
});

router.get("/register", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "..", "..", "client", "views", "register.html"));
});

router.get("/home", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "..", "..", "client", "views", "home.html"));
});

router.get("/room", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "..", "..", "client", "views", "room.html"));
});

router.get("/logout", (_req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Logout</title></head><body><script>try{sessionStorage.removeItem('access_token');}catch(e){}window.location.href='/login';</script></body></html>`
  );
});

module.exports = router;
