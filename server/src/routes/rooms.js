const express = require("express");
const { getRooms, createRoom, getRoom } = require("../lib/rooms");
const jwt = require("jsonwebtoken");

const router = express.Router();

// 인증 미들웨어
function requireAuth(req, res, next) {
  const auth = req.headers["authorization"] || "";
  const parts = auth.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") {
    return res.status(401).json({ ok: false, message: "Unauthorized" });
  }
  try {
    const payload = jwt.verify(parts[1], process.env.JWT_SECRET || "dev_secret");
    req.userId = payload.sub;
    next();
  } catch (e) {
    return res.status(401).json({ ok: false, message: "Unauthorized" });
  }
}

// 방 목록 조회
router.get("/api/rooms", requireAuth, async (req, res) => {
  try {
    const rooms = await getRooms();
    res.json({ ok: true, rooms });
  } catch (e) {
    console.error("Error getting rooms:", e);
    res.status(500).json({ ok: false, message: "Server error" });
  }
});

// 방 생성
router.post("/api/rooms", requireAuth, async (req, res) => {
  const { title } = req.body;
  if (!title || typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ ok: false, message: "Room title is required" });
  }
  try {
    const room = await createRoom(title.trim(), req.userId);
    res.json({ ok: true, room });
  } catch (e) {
    console.error("Error creating room:", e);
    res.status(500).json({ ok: false, message: "Server error" });
  }
});

// 방 정보 조회
router.get("/api/rooms/:roomId", requireAuth, async (req, res) => {
  try {
    const room = await getRoom(req.params.roomId);
    if (!room) {
      return res.status(404).json({ ok: false, message: "Room not found" });
    }
    res.json({ ok: true, room });
  } catch (e) {
    console.error("Error getting room:", e);
    res.status(500).json({ ok: false, message: "Server error" });
  }
});

module.exports = router;

