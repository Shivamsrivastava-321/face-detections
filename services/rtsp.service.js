const { spawn } = require("child_process");
const { rtspUrl } = require("../config/camera");

let ffmpegProcess = null;
let latestFrame = null;
let lastFrameTime = 0;
let frameCount = 0;

function startRTSP() {
  if (ffmpegProcess) return;

  console.log("Connecting to RTSP camera...");

  ffmpegProcess = spawn("ffmpeg", [
    "-hide_banner",
    "-loglevel", "error",
    "-rtsp_transport", "tcp",
    "-i", rtspUrl,
    "-an",
    "-vf", "fps=10,scale=960:-2",
    "-c:v", "mjpeg",
    "-q:v", "5",
    "-f", "image2pipe",
    "pipe:1"
  ]);

  let buffer = Buffer.alloc(0);

  ffmpegProcess.stdout.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);

    while (true) {
      const start = buffer.indexOf(
        Buffer.from([0xff, 0xd8])
      );

      if (start === -1) {
        buffer = buffer.subarray(-1);
        break;
      }

      const end = buffer.indexOf(
        Buffer.from([0xff, 0xd9]),
        start + 2
      );

      if (end === -1) {
        buffer = buffer.subarray(start);
        if (buffer.length > 16 * 1024 * 1024) {
          buffer = Buffer.alloc(0);
        }
        break;
      }

      latestFrame = Buffer.from(
        buffer.subarray(start, end + 2)
      );

      lastFrameTime = Date.now();
      frameCount++;

      if (frameCount === 1) {
        console.log("RTSP connected successfully!");
        console.log("Receiving live camera frames...");
      }

      buffer = buffer.subarray(end + 2);
    }
  });

  ffmpegProcess.stderr.on("data", (data) => {
    console.error(
      data.toString().replace(
        /rtsp:\/\/[^\s]+/g,
        "[RTSP URL]"
      )
    );
  });

  ffmpegProcess.on("error", (error) => {
    console.error("FFmpeg error:", error.message);
  });

  ffmpegProcess.on("close", () => {
    console.log("RTSP connection closed.");
    ffmpegProcess = null;
    latestFrame = null;
    lastFrameTime = 0;
  });
}

function isConnected() {
  return lastFrameTime > 0 && Date.now() - lastFrameTime < 5000;
}

function getLatestFrame() {
  return isConnected() ? latestFrame : null;
}

function getStatus() {
  return {
    connected: isConnected(),
    framesReceived: frameCount,
    lastFrame: lastFrameTime ? new Date(lastFrameTime).toISOString() : null
  };
}

function stopRTSP() {
  if (ffmpegProcess) {
    ffmpegProcess.kill();
  }
}

module.exports = {
  startRTSP,
  stopRTSP,
  getLatestFrame,
  getStatus
};
