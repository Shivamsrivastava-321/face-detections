require("dotenv").config();

const express = require("express");
const path = require("path");

const cameraRoutes =
    require("./routes/camera.routes");

const detectionRoutes =
    require("./routes/detection.routes");

const {
    startRTSP,
    stopRTSP
} = require("./services/rtsp.service");

const {
    startDetection,
    stopDetection
} = require("./services/detection.service");

const app = express();

const PORT = process.env.PORT || 3000;

app.use(express.json());

app.use(express.static(
    path.join(__dirname, "public")
));

// Existing camera APIs
app.use("/api/camera", cameraRoutes);

// New human detection APIs
app.use("/api/detection", detectionRoutes);

const server = app.listen(
    PORT,
    "127.0.0.1",
    () => {

        console.log(`Server running on port ${PORT}`);

        console.log(`Open http://localhost:${PORT}`);

        // Start live camera
        startRTSP();

        // Start YOLO human detection
        startDetection();
    }
);

let shuttingDown = false;

async function shutdown() {

    if (shuttingDown) return;

    shuttingDown = true;

    console.log("Stopping services...");

    server.close();
    server.closeAllConnections();

    stopRTSP();

    await stopDetection();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
