require("dotenv").config();
const { createServer } = require("http");
const { Server } = require("socket.io");
const app = require("./app");

// env 추가 예정
const PORT = process.env.PORT || 3004;

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

// Socket.IO를 app에 전달
app.set("io", io);

// Socket.IO 이벤트 핸들러
require("./socket")(io);

httpServer.listen(PORT, () => {
  console.log(`Server running on port: ${PORT}`);
});
