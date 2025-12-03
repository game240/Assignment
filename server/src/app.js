const express = require("express");
const path = require("path");
const pagesRouter = require("./routes/pages");
const authRouter = require("./routes/auth");
const roomsRouter = require("./routes/rooms");
const { ensureSchema } = require("./lib/db");

const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use("/public", express.static(path.join(__dirname, "..", "..", "client", "public")));

(async () => {
  try {
    await ensureSchema();
  } catch (e) {
    console.error("Failed to ensure DB schema", e);
  }
})();

app.use("/", pagesRouter);
app.use("/", authRouter);
app.use("/", roomsRouter);

module.exports = app;
