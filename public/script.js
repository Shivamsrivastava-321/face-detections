async function checkStatus() {
  const status = document.getElementById("status");
  const counter = document.getElementById("frameCount");

  try {
    const response = await fetch("/api/camera/status");
    const data = await response.json();

    if (data.connected) {
      status.innerText = "Camera Connected";
      status.style.color = "#22c55e";
    } else {
      status.innerText = "Camera Disconnected";
      status.style.color = "#ef4444";
    }

    counter.innerText = `Frames received: ${data.framesReceived}`;
  } catch (error) {
    status.innerText = "Server connection failed";
    status.style.color = "#ef4444";
  }
}

function takeSnapshot() {
  window.open("/api/camera/snapshot", "_blank");
}

function reconnect() {
  document.getElementById("camera").src =
    "/api/camera/stream?t=" + Date.now();
}

checkStatus();
setInterval(checkStatus, 1000);
