const fs = require("fs");
const path = require("path");

// /server/data/users.json
const USERS_PATH = path.join(__dirname, "..", "..", "data", "users.json");

function ensureUsersFile() {
  // 폴더 생성 보장
  const dir = path.dirname(USERS_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  // 파일 생성 보장
  if (!fs.existsSync(USERS_PATH)) {
    fs.writeFileSync(USERS_PATH, JSON.stringify([]), "utf-8");
  }
}

function readUsers() {
  ensureUsersFile();
  const raw = fs.readFileSync(USERS_PATH, "utf-8");
  return JSON.parse(raw);
}

function writeUsers(users) {
  fs.writeFileSync(USERS_PATH, JSON.stringify(users, null, 2), "utf-8");
}

module.exports = { ensureUsersFile, readUsers, writeUsers };
