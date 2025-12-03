(function () {
  const userInfoEl = document.getElementById("userInfo");
  const logoutBtn = document.getElementById("logout");
  const roomsListEl = document.getElementById("roomsList");
  const createRoomBtn = document.getElementById("createRoomBtn");

  let token = null;
  let userId = null;

  async function init() {
    token = sessionStorage.getItem("access_token");
    if (!token) {
      window.location.href = "/login";
      return;
    }

    try {
      // 사용자 정보 가져오기
      const { data } = await axios.get("/api/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      userId = data.id;
      if (userInfoEl) {
        userInfoEl.textContent = `접속 ID: ${data.id}`;
      }

      // 방 목록 로드
      await loadRooms();

      // 주기적으로 방 목록 새로고침 (5초마다)
      setInterval(loadRooms, 5000);
    } catch (error) {
      console.error("Init error:", error);
      window.location.href = "/login";
      return;
    }
  }

  async function loadRooms() {
    try {
      const { data } = await axios.get("/api/rooms", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (data.ok && data.rooms) {
        renderRooms(data.rooms);
      } else {
        roomsListEl.innerHTML = "<div class='loading'>방 목록을 불러올 수 없습니다.</div>";
      }
    } catch (error) {
      console.error("Error loading rooms:", error);
      roomsListEl.innerHTML = "<div class='loading'>방 목록을 불러올 수 없습니다.</div>";
    }
  }

  function renderRooms(rooms) {
    if (rooms.length === 0) {
      roomsListEl.innerHTML = "<div class='loading'>생성된 방이 없습니다.</div>";
      return;
    }

    roomsListEl.innerHTML = rooms
      .map((room) => {
        const isFull = room.participantCount >= 3;
        const canJoin = !isFull;

        return `
          <div class="room-card">
            <div class="room-info">
              <div class="room-title">${escapeHtml(room.title)}</div>
              <div class="room-meta">
                참여 인원: ${room.participantCount}/3
                ${isFull ? '<span class="full-badge">만원</span>' : ""}
              </div>
            </div>
            <div class="room-actions">
              ${
                canJoin
                  ? `<button class="join-btn" onclick="joinRoom('${room.id}')">접속</button>`
                  : `<button class="join-btn" disabled>접속 불가</button>`
              }
            </div>
          </div>
        `;
      })
      .join("");
  }

  window.joinRoom = function (roomId) {
    window.location.href = `/room?roomId=${roomId}`;
  };

  // 방 만들기
  if (createRoomBtn) {
    createRoomBtn.addEventListener("click", async () => {
      const title = prompt("방 제목을 입력하세요:");
      if (!title || !title.trim()) {
        return;
      }

      try {
        const { data } = await axios.post(
          "/api/rooms",
          { title: title.trim() },
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        if (data.ok && data.room) {
          // 방 생성 성공 시 해당 방으로 이동
          window.location.href = `/room?roomId=${data.room.id}`;
        } else {
          alert("방 생성에 실패했습니다.");
        }
      } catch (error) {
        console.error("Error creating room:", error);
        alert("방 생성에 실패했습니다.");
      }
    });
  }

  // 로그아웃
  if (logoutBtn) {
    logoutBtn.addEventListener("click", function () {
      try {
        sessionStorage.removeItem("access_token");
      } catch (_) {}
      window.location.href = "/login";
    });
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  document.addEventListener("DOMContentLoaded", init);
})();
