(function () {
  const idInput = document.getElementById("id");
  const checkBtn = document.getElementById("checkBtn");
  const idStatus = document.getElementById("idStatus");

  const pw1 = document.getElementById("pw1");
  const pw2 = document.getElementById("pw2");
  const pwStatus = document.getElementById("pwStatus");

  const submitBtn = document.getElementById("submitBtn");
  const form = document.getElementById("form");
  const submitStatus = document.getElementById("submitStatus");

  let idChecked = false;
  let idAvailable = false;
  let pwMatched = false;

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

  function updateSubmitState() {
    submitBtn.disabled = !(idChecked && idAvailable && pwMatched);
  }

  idInput.addEventListener("input", () => {
    idChecked = false;
    idAvailable = false;
    idStatus.textContent = "";
    updateSubmitState();
  });

  checkBtn.addEventListener("click", async () => {
    const idVal = idInput.value.trim();
    if (!idVal) {
      idStatus.textContent = "ID를 입력하세요.";
      idChecked = false;
      idAvailable = false;
      updateSubmitState();
      return;
    }
    try {
      const { data } = await axios.get("/api/check-id", {
        params: { id: idVal },
      });
      if (data.ok && data.available) {
        idStatus.textContent = "사용 가능한 ID입니다.";
        idChecked = true;
        idAvailable = true;
      } else {
        idStatus.textContent = "이미 존재하는 ID입니다.";
        idChecked = true;
        idAvailable = false;
      }
    } catch (error) {
      idStatus.textContent = "중복 체크 중 오류가 발생했습니다.";
      idChecked = false;
      idAvailable = false;
    } finally {
      updateSubmitState();
    }
  });

  function validatePwMatch() {
    if (pw1.value && pw2.value && pw1.value === pw2.value) {
      pwStatus.textContent = "비밀번호가 일치합니다.";
      pwMatched = true;
    } else if (pw1.value || pw2.value) {
      pwStatus.textContent = "비밀번호가 일치하지 않습니다.";
      pwMatched = false;
    } else {
      pwStatus.textContent = "";
      pwMatched = false;
    }
    updateSubmitState();
  }

  pw1.addEventListener("blur", validatePwMatch);
  pw2.addEventListener("blur", validatePwMatch);
  pw1.addEventListener("input", validatePwMatch);
  pw2.addEventListener("input", validatePwMatch);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitBtn.disabled) {
      alert("중복 체크 및 비밀번호 일치 여부를 확인하세요.");
      return;
    }
    try {
      if (submitStatus) submitStatus.textContent = "제출 중...";
      const payload = {
        id: idInput.value.trim(),
        pw1: pw1.value,
        pw2: pw2.value,
      };
      const response = await axios.post("/api/register", payload, {
        headers: { "Content-Type": "application/json" },
      });

      if (response.data.ok) {
        window.location.href = "/login";
      } else {
        if (submitStatus) {
          submitStatus.textContent = response.data.message || "회원가입 실패";
        }
      }
    } catch (error) {
      if (submitStatus) {
        const errorMessage =
          error.response?.data?.message ||
          error.response?.statusText ||
          error.message ||
          "회원가입 실패";
        submitStatus.textContent = `회원가입 실패: ${errorMessage}`;
        console.error("Registration error:", error.response?.data || error.message);
      }
    }
  });

  idStatus.textContent = "";
  updateSubmitState();
})();
