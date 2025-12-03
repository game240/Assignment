const { pool } = require("./db");
const { v4: uuid } = require("uuid");

// 방 목록 조회
async function getRooms() {
  try {
    const result = await pool.query(`
      SELECT 
        r.id,
        r.title,
        r.created_at,
        COUNT(DISTINCT pr.user_id) as participant_count
      FROM rooms r
      LEFT JOIN room_participants pr ON r.id = pr.room_id
      GROUP BY r.id, r.title, r.created_at
      ORDER BY r.created_at DESC
    `);
    return result.rows.map((row) => ({
      id: row.id,
      title: row.title,
      participantCount: parseInt(row.participant_count) || 0,
      createdAt: row.created_at,
    }));
  } catch (e) {
    console.error("Error getting rooms:", e);
    return [];
  }
}

// 방 생성
async function createRoom(title, creatorId) {
  try {
    const roomId = uuid();
    await pool.query("INSERT INTO rooms (id, title, created_by) VALUES ($1, $2, $3)", [
      roomId,
      title,
      creatorId,
    ]);
    return { id: roomId, title, participantCount: 0 };
  } catch (e) {
    console.error("Error creating room:", e);
    throw e;
  }
}

// 방 정보 조회
async function getRoom(roomId) {
  try {
    const result = await pool.query("SELECT id, title, created_at FROM rooms WHERE id = $1", [
      roomId,
    ]);
    if (result.rows.length === 0) {
      return null;
    }
    const room = result.rows[0];

    // 참여자 수 조회
    const participantResult = await pool.query(
      "SELECT COUNT(*) as count FROM room_participants WHERE room_id = $1",
      [roomId]
    );
    room.participantCount = parseInt(participantResult.rows[0].count) || 0;

    return room;
  } catch (e) {
    console.error("Error getting room:", e);
    return null;
  }
}

// 방 참여자 추가
async function addParticipant(roomId, userId) {
  try {
    await pool.query(
      "INSERT INTO room_participants (room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [roomId, userId]
    );
  } catch (e) {
    console.error("Error adding participant:", e);
  }
}

// 방 참여자 제거
async function removeParticipant(roomId, userId) {
  try {
    await pool.query("DELETE FROM room_participants WHERE room_id = $1 AND user_id = $2", [
      roomId,
      userId,
    ]);
  } catch (e) {
    console.error("Error removing participant:", e);
  }
}

// 방 참여자 목록 조회
async function getParticipants(roomId) {
  try {
    const result = await pool.query("SELECT user_id FROM room_participants WHERE room_id = $1", [
      roomId,
    ]);
    return result.rows.map((row) => row.user_id);
  } catch (e) {
    console.error("Error getting participants:", e);
    return [];
  }
}

module.exports = {
  getRooms,
  createRoom,
  getRoom,
  addParticipant,
  removeParticipant,
  getParticipants,
};

