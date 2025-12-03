const jwt = require("jsonwebtoken");
const { getRoom, addParticipant, removeParticipant, getParticipants } = require("./lib/rooms");

function verifyToken(socket, next) {
  const token = socket.handshake.auth.token;
  if (!token) {
    return next(new Error("Authentication error"));
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || "dev_secret");
    socket.userId = payload.sub;
    next();
  } catch (e) {
    next(new Error("Authentication error"));
  }
}

module.exports = function (io) {
  io.use(verifyToken);

  // 사용자 ID와 소켓 ID 매핑
  const userSocketMap = {};

  io.on("connection", async (socket) => {
    const userId = socket.userId;
    socket.currentRoomId = null;
    userSocketMap[userId] = socket.id;

    console.log(`User ${userId} connected`);

    // 방 참여
    socket.on("join-room", async (roomId) => {
      try {
        const room = await getRoom(roomId);
        if (!room) {
          socket.emit("error", { message: "Room not found" });
          return;
        }

        // 현재 방에서 나가기
        if (socket.currentRoomId) {
          socket.leave(socket.currentRoomId);
          await removeParticipant(socket.currentRoomId, userId);
          socket.to(socket.currentRoomId).emit("user-left", { userId });
        }

        // 참여자 수 확인 (최대 3명)
        const participants = await getParticipants(roomId);
        if (participants.length >= 3) {
          socket.emit("error", { message: "Room is full (max 3 participants)" });
          return;
        }

        // 새 방 참여
        socket.currentRoomId = roomId;
        socket.join(roomId);
        await addParticipant(roomId, userId);

        // 다른 사용자들에게 알림
        socket.to(roomId).emit("user-joined", { userId });

        // 현재 참여자 목록 전송
        const currentParticipants = await getParticipants(roomId);
        socket.emit("room-joined", {
          roomId,
          participants: currentParticipants,
        });

        // 다른 참여자들에게 새 참여자 알림
        socket.to(roomId).emit("participant-list", {
          participants: currentParticipants,
        });
      } catch (e) {
        console.error("Error joining room:", e);
        socket.emit("error", { message: "Failed to join room" });
      }
    });

    // WebRTC 시그널링
    socket.on("offer", (data) => {
      // 특정 사용자에게만 offer 전송
      if (data.to && userSocketMap[data.to]) {
        io.to(userSocketMap[data.to]).emit("offer", {
          offer: data.offer,
          from: userId,
          roomId: data.roomId,
        });
      } else {
        // to가 없으면 방의 모든 사용자에게 전송 (fallback)
        socket.to(data.roomId).emit("offer", {
          offer: data.offer,
          from: userId,
          roomId: data.roomId,
        });
      }
    });

    socket.on("answer", (data) => {
      // 특정 사용자에게만 answer 전송
      if (data.to && userSocketMap[data.to]) {
        io.to(userSocketMap[data.to]).emit("answer", {
          answer: data.answer,
          from: userId,
          roomId: data.roomId,
        });
      } else {
        // to가 없으면 방의 모든 사용자에게 전송 (fallback)
        socket.to(data.roomId).emit("answer", {
          answer: data.answer,
          from: userId,
          roomId: data.roomId,
        });
      }
    });

    socket.on("ice-candidate", (data) => {
      // 특정 사용자에게만 ICE candidate 전송
      if (data.to && userSocketMap[data.to]) {
        io.to(userSocketMap[data.to]).emit("ice-candidate", {
          candidate: data.candidate,
          from: userId,
          roomId: data.roomId,
        });
      } else {
        // to가 없으면 방의 모든 사용자에게 전송 (fallback)
        socket.to(data.roomId).emit("ice-candidate", {
          candidate: data.candidate,
          from: userId,
          roomId: data.roomId,
        });
      }
    });

    // 채팅 메시지
    socket.on("chat-message", (data) => {
      const message = {
        userId,
        message: data.message,
        timestamp: new Date().toISOString(),
      };
      io.to(data.roomId).emit("chat-message", message);
    });

    // 연결 해제
    socket.on("disconnect", async () => {
      if (socket.currentRoomId) {
        await removeParticipant(socket.currentRoomId, userId);
        socket.to(socket.currentRoomId).emit("user-left", { userId });
      }
      delete userSocketMap[userId];
      console.log(`User ${userId} disconnected`);
    });
  });
};
