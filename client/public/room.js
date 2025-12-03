(function () {
  const videoGrid = document.getElementById("videoGrid");
  const chatMessages = document.getElementById("chatMessages");
  const chatInput = document.getElementById("chatInput");
  const sendBtn = document.getElementById("sendBtn");
  const leaveBtn = document.getElementById("leaveBtn");
  const toggleCameraBtn = document.getElementById("toggleCamera");
  const toggleMicBtn = document.getElementById("toggleMic");
  const settingsBtn = document.getElementById("settingsBtn");
  const settingsPanel = document.getElementById("settingsPanel");
  const cameraSelect = document.getElementById("cameraSelect");
  const micSelect = document.getElementById("micSelect");

  let token = null;
  let userId = null;
  let roomId = null;
  let socket = null;
  let localStream = null;
  let peerConnections = {};
  let cameras = [];
  let microphones = [];
  let currentCameraId = null;
  let currentMicId = null;
  let isCameraOn = true;
  let isMicOn = true;

  const configuration = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
    ],
  };

  async function init() {
    // URL에서 roomId 가져오기
    const urlParams = new URLSearchParams(window.location.search);
    roomId = urlParams.get("roomId");

    if (!roomId) {
      alert("방 ID가 없습니다.");
      window.location.href = "/home";
      return;
    }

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

      // Socket.IO 연결
      socket = io({
        auth: { token },
      });

      setupSocketEvents();
      await startLocalVideo(); // 먼저 미디어 접근 권한 획득
      await loadMediaDevices(); // 권한 획득 후 디바이스 목록 로드
      await joinRoom();
    } catch (error) {
      console.error("Init error:", error);
      alert("초기화에 실패했습니다.");
      window.location.href = "/home";
    }
  }

  function setupSocketEvents() {
    socket.on("connect", () => {
      console.log("Socket connected");
    });

    socket.on("error", (error) => {
      console.error("Socket error:", error);
      alert("연결 오류가 발생했습니다.");
      window.location.href = "/home";
    });

    socket.on("room-joined", async (data) => {
      console.log("Room joined:", data);
      // 기존 참여자들과 연결 설정
      for (const participantId of data.participants) {
        if (participantId !== userId) {
          await createPeerConnection(participantId);
        }
      }
    });

    socket.on("user-joined", async (data) => {
      console.log("User joined:", data);
      if (data.userId !== userId) {
        await createPeerConnection(data.userId);
      }
    });

    socket.on("user-left", (data) => {
      console.log("User left:", data);
      if (peerConnections[data.userId]) {
        peerConnections[data.userId].close();
        delete peerConnections[data.userId];
      }
      removeVideoElement(data.userId);
    });

    socket.on("offer", async (data) => {
      console.log("Received offer from:", data.from);
      if (!peerConnections[data.from]) {
        await createPeerConnection(data.from);
      }
      const pc = peerConnections[data.from];
      await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit("answer", {
        roomId,
        answer: pc.localDescription,
        to: data.from,
      });
    });

    socket.on("answer", async (data) => {
      console.log("Received answer from:", data.from);
      const pc = peerConnections[data.from];
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
      }
    });

    socket.on("ice-candidate", async (data) => {
      console.log("Received ICE candidate from:", data.from);
      const pc = peerConnections[data.from];
      if (pc) {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
      }
    });

    socket.on("chat-message", (data) => {
      addChatMessage(data.userId, data.message, data.timestamp, data.userId === userId);
    });
  }

  async function loadMediaDevices() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      cameras = devices.filter((device) => device.kind === "videoinput");
      microphones = devices.filter((device) => device.kind === "audioinput");

      // 카메라 선택 옵션
      cameraSelect.innerHTML = '<option value="">기본 카메라</option>';
      cameras.forEach((camera, index) => {
        const option = document.createElement("option");
        option.value = camera.deviceId;
        option.textContent = camera.label || `카메라 ${index + 1}`;
        cameraSelect.appendChild(option);
      });

      // 마이크 선택 옵션
      micSelect.innerHTML = '<option value="">기본 마이크</option>';
      microphones.forEach((mic, index) => {
        const option = document.createElement("option");
        option.value = mic.deviceId;
        option.textContent = mic.label || `마이크 ${index + 1}`;
        micSelect.appendChild(option);
      });
    } catch (error) {
      console.error("Error loading media devices:", error);
    }
  }

  async function startLocalVideo() {
    try {
      const constraints = {
        video: {
          deviceId: currentCameraId ? { exact: currentCameraId } : undefined,
        },
        audio: {
          deviceId: currentMicId ? { exact: currentMicId } : undefined,
        },
      };

      localStream = await navigator.mediaDevices.getUserMedia(constraints);
      addVideoElement(userId, localStream, true);

      if (toggleCameraBtn) {
        toggleCameraBtn.textContent = isCameraOn ? "카메라 끄기" : "카메라 켜기";
        toggleCameraBtn.title = isCameraOn ? "카메라 끄기" : "카메라 켜기";
      }
      if (toggleMicBtn) {
        toggleMicBtn.textContent = isMicOn ? "마이크 끄기" : "마이크 켜기";
        toggleMicBtn.title = isMicOn ? "마이크 끄기" : "마이크 켜기";
      }
    } catch (error) {
      console.error("Error accessing media devices:", error);
      alert("카메라/마이크 접근 권한이 필요합니다.");
    }
  }

  async function createPeerConnection(remoteUserId) {
    if (peerConnections[remoteUserId]) {
      return;
    }

    const pc = new RTCPeerConnection(configuration);

    // 로컬 스트림 추가
    if (localStream) {
      localStream.getTracks().forEach((track) => {
        pc.addTrack(track, localStream);
      });
    }

    // 원격 스트림 처리
    pc.ontrack = (event) => {
      console.log("Received remote stream from:", remoteUserId);
      const remoteStream = event.streams[0];
      addVideoElement(remoteUserId, remoteStream, false);
    };

    // ICE candidate 처리
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("ice-candidate", {
          roomId,
          candidate: event.candidate,
          to: remoteUserId,
        });
      }
    };

    peerConnections[remoteUserId] = pc;

    // Offer 생성 및 전송
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit("offer", {
      roomId,
      offer: pc.localDescription,
      to: remoteUserId,
    });
  }

  function addVideoElement(userId, stream, isLocal) {
    // 기존 요소가 있으면 제거
    removeVideoElement(userId);

    const container = document.createElement("div");
    container.className = "video-container";
    container.id = `video-${userId}`;

    const video = document.createElement("video");
    video.srcObject = stream;
    video.autoplay = true;
    video.playsInline = true;
    if (isLocal) {
      video.muted = true; // 로컬 비디오는 음소거
    }

    const label = document.createElement("div");
    label.className = "video-label";
    label.textContent = userId;

    container.appendChild(video);
    container.appendChild(label);
    videoGrid.appendChild(container);
  }

  function removeVideoElement(userId) {
    const element = document.getElementById(`video-${userId}`);
    if (element) {
      element.remove();
    }
  }

  async function joinRoom() {
    socket.emit("join-room", roomId);
  }

  function addChatMessage(userId, message, timestamp, isOwn) {
    const messageEl = document.createElement("div");
    messageEl.className = `chat-message ${isOwn ? "own" : ""}`;

    const header = document.createElement("div");
    header.className = "message-header";
    const date = new Date(timestamp);
    header.textContent = `${userId} • ${date.toLocaleTimeString("ko-KR", {
      hour: "2-digit",
      minute: "2-digit",
    })}`;

    const content = document.createElement("div");
    content.className = "message-content";
    content.textContent = message;

    messageEl.appendChild(header);
    messageEl.appendChild(content);
    chatMessages.appendChild(messageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  // 채팅 전송
  if (sendBtn) {
    sendBtn.addEventListener("click", sendMessage);
  }

  if (chatInput) {
    chatInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        sendMessage();
      }
    });
  }

  function sendMessage() {
    const message = chatInput.value.trim();
    if (!message || !socket) return;

    socket.emit("chat-message", {
      roomId,
      message,
    });

    chatInput.value = "";
  }

  // 카메라 토글
  if (toggleCameraBtn) {
    toggleCameraBtn.addEventListener("click", async () => {
      if (!localStream) return;

      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        isCameraOn = !isCameraOn;
        videoTrack.enabled = isCameraOn;
        // 상태 표시: 이모지와 배경색 변경
        toggleCameraBtn.textContent = isCameraOn ? "카메라 끄기" : "카메라 켜기";
        toggleCameraBtn.title = isCameraOn ? "카메라 끄기" : "카메라 켜기";
      }
    });
  }

  // 마이크 토글
  if (toggleMicBtn) {
    toggleMicBtn.addEventListener("click", async () => {
      if (!localStream) return;

      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        isMicOn = !isMicOn;
        audioTrack.enabled = isMicOn;
        // 상태 표시: 이모지와 배경색 변경
        toggleMicBtn.textContent = isMicOn ? "마이크 끄기" : "마이크 켜기";
        toggleMicBtn.title = isMicOn ? "마이크 끄기" : "마이크 켜기";
      }
    });
  }

  // 설정 패널 토글
  if (settingsBtn) {
    settingsBtn.addEventListener("click", () => {
      const isVisible = settingsPanel.style.display === "block";
      settingsPanel.style.display = isVisible ? "none" : "block";
    });
  }

  // 카메라 변경
  if (cameraSelect) {
    cameraSelect.addEventListener("change", async (e) => {
      currentCameraId = e.target.value;
      if (localStream) {
        const videoTrack = localStream.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.stop();
        }
        await startLocalVideo();
        // 모든 peer connection에 새 트랙 전송
        Object.keys(peerConnections).forEach((userId) => {
          const pc = peerConnections[userId];
          const newVideoTrack = localStream.getVideoTracks()[0];
          const sender = pc.getSenders().find((s) => s.track && s.track.kind === "video");
          if (sender) {
            sender.replaceTrack(newVideoTrack);
          }
        });
      }
    });
  }

  // 마이크 변경
  if (micSelect) {
    micSelect.addEventListener("change", async (e) => {
      currentMicId = e.target.value;
      if (localStream) {
        const audioTrack = localStream.getAudioTracks()[0];
        if (audioTrack) {
          audioTrack.stop();
        }
        await startLocalVideo();
        // 모든 peer connection에 새 트랙 전송
        Object.keys(peerConnections).forEach((userId) => {
          const pc = peerConnections[userId];
          const newAudioTrack = localStream.getAudioTracks()[0];
          const sender = pc.getSenders().find((s) => s.track && s.track.kind === "audio");
          if (sender) {
            sender.replaceTrack(newAudioTrack);
          }
        });
      }
    });
  }

  // 나가기
  if (leaveBtn) {
    leaveBtn.addEventListener("click", () => {
      if (confirm("방을 나가시겠습니까?")) {
        // 모든 연결 종료
        if (localStream) {
          localStream.getTracks().forEach((track) => track.stop());
        }
        Object.values(peerConnections).forEach((pc) => pc.close());
        if (socket) {
          socket.disconnect();
        }
        window.location.href = "/home";
      }
    });
  }

  // 페이지 떠날 때 정리
  window.addEventListener("beforeunload", () => {
    if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
    }
    Object.values(peerConnections).forEach((pc) => pc.close());
    if (socket) {
      socket.disconnect();
    }
  });

  document.addEventListener("DOMContentLoaded", init);
})();
