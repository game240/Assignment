(function () {
  const form = document.getElementById("form");
  const idInput = document.getElementById("id");
  const pwInput = document.getElementById("pw");
  const status = document.getElementById("status");

  function setStatus(msg) {
    if (status) status.textContent = msg || "";
  }

  async function checkAuthAndRedirect() {
    const token = sessionStorage.getItem("access_token");
    if (!token) {
      return;
    }
    try {
      await axios.get("/api/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      window.location.href = "/home";
    } catch (_) {}
  }

  document.addEventListener("DOMContentLoaded", checkAuthAndRedirect);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus("로그인 중...");
    try {
      const payload = { id: idInput.value.trim(), pw: pwInput.value };
      const { data } = await axios.post("/api/login", payload, {
        headers: { "Content-Type": "application/json" },
      });
      if (data && data.token) {
        sessionStorage.setItem("access_token", data.token);
        window.location.href = "/home";
      } else {
        setStatus("로그인 실패");
      }
    } catch (error) {
      setStatus("아이디 혹은 비밀번호가 일치하지 않습니다.");
    }
  });
})();
