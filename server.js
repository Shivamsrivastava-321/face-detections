require("dotenv").config();
const express = require("express");
const path = require("path");
const cameraRoutes = require("./routes/camera.routes");
const { startRTSP, stopRTSP } = require("./services/rtsp.service");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(
  path.join(__dirname, "public")
));
app.use("/api/camera", cameraRoutes);

const server = app.listen(PORT, "127.0.0.1", () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Open http://localhost:${PORT}`);
  startRTSP();
});

function shutdown() {
  stopRTSP();
  server.close();
  server.closeAllConnections();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
