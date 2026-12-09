const express = require("express");
const router = express.Router();

const {
    getAnnotatedFrame,
    getDetectionStatus
} = require("../services/detection.service");

// Human detection status API
router.get("/status", (req, res) => {

    res.setHeader("Cache-Control", "no-store");

    res.json(getDetectionStatus());
});

// Detection snapshot API
router.get("/snapshot", (req, res) => {

    const frame = getAnnotatedFrame();

    if (!frame) {
        return res.status(503).json({
            message: "Detection frame not available"
        });
    }

    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Cache-Control", "no-store");

    res.send(frame);
});

// Live human detection stream
router.get("/stream", (req, res) => {

    res.writeHead(200, {
        "Content-Type":
            "multipart/x-mixed-replace; boundary=frame",
        "Cache-Control": "no-cache, no-store",
        "Connection": "keep-alive"
    });

    let previousFrame = null;

    const interval = setInterval(() => {

        const frame = getAnnotatedFrame();

        if (!frame || frame === previousFrame) {
            return;
        }

        if (res.writableNeedDrain) return;

        previousFrame = frame;

        res.write(Buffer.concat([
            Buffer.from(
                "--frame\r\n" +
                "Content-Type: image/jpeg\r\n" +
                `Content-Length: ${frame.length}\r\n\r\n`
            ),
            frame,
            Buffer.from("\r\n")
        ]));

    }, 80);

    res.on("close", () => {
        clearInterval(interval);
    });
});

module.exports = router;
