const ort = require("onnxruntime-node");
const sharp = require("sharp");
const path = require("path");
const { performance } = require("perf_hooks");

const {
    getLatestFrame
} = require("./rtsp.service");

const MODEL_SIZE = 640;
const CONFIDENCE = 0.5;
const IOU_THRESHOLD = 0.45;

let session = null;
let running = false;
let loopTask = null;
let annotatedFrame = null;
let lastProcessedFrame = null;
let lastResultTime = 0;

let detectionStatus = {
    modelLoaded: false,
    humanCount: 0,
    humanDetected: false,
    inferenceTime: 0,
    inferenceFPS: 0,
    detections: [],
    error: null
};

const sleep = (ms) =>
    new Promise(resolve => setTimeout(resolve, ms));

// Calculate overlap between two bounding boxes
function calculateIoU(a, b) {

    const x1 = Math.max(a.x1, b.x1);
    const y1 = Math.max(a.y1, b.y1);
    const x2 = Math.min(a.x2, b.x2);
    const y2 = Math.min(a.y2, b.y2);

    const intersection =
        Math.max(0, x2 - x1) *
        Math.max(0, y2 - y1);

    const areaA =
        (a.x2 - a.x1) * (a.y2 - a.y1);

    const areaB =
        (b.x2 - b.x1) * (b.y2 - b.y1);

    const union = areaA + areaB - intersection;

    return union > 0 ? intersection / union : 0;
}

// Remove overlapping duplicate detections
function nonMaxSuppression(boxes) {

    boxes.sort((a, b) =>
        b.confidence - a.confidence
    );

    const selected = [];

    while (boxes.length > 0) {

        const best = boxes.shift();

        selected.push(best);

        boxes = boxes.filter(box =>
            calculateIoU(best, box) < IOU_THRESHOLD
        );
    }

    return selected;
}

// Preprocess JPEG image for YOLO
async function preprocess(frame) {

    const metadata = await sharp(frame).metadata();

    const width = metadata.width;
    const height = metadata.height;

    const scale = Math.min(
        MODEL_SIZE / width,
        MODEL_SIZE / height
    );

    const resizedWidth = Math.round(width * scale);
    const resizedHeight = Math.round(height * scale);

    const padX = Math.floor(
        (MODEL_SIZE - resizedWidth) / 2
    );

    const padY = Math.floor(
        (MODEL_SIZE - resizedHeight) / 2
    );

    const image = await sharp(frame)
        .resize(resizedWidth, resizedHeight, {
            fit: "fill"
        })
        .extend({
            top: padY,
            bottom: MODEL_SIZE - resizedHeight - padY,
            left: padX,
            right: MODEL_SIZE - resizedWidth - padX,
            background: {
                r: 114,
                g: 114,
                b: 114
            }
        })
        .toColourspace("srgb")
        .removeAlpha()
        .raw()
        .toBuffer();

    const pixels = MODEL_SIZE * MODEL_SIZE;

    const input = new Float32Array(pixels * 3);

    // RGB HWC to CHW, normalized to 0–1
    for (let i = 0; i < pixels; i++) {

        input[i] = image[i * 3] / 255;

        input[i + pixels] =
            image[i * 3 + 1] / 255;

        input[i + pixels * 2] =
            image[i * 3 + 2] / 255;
    }

    return {
        tensor: new ort.Tensor(
            "float32",
            input,
            [1, 3, MODEL_SIZE, MODEL_SIZE]
        ),
        width,
        height,
        scaleX: resizedWidth / width,
        scaleY: resizedHeight / height,
        padX,
        padY
    };
}

// Process YOLO output: [1, 84, 8400]
function postprocess(output, info) {

    const data = output.data;

    const candidates = output.dims[2];

    const boxes = [];

    const clamp = (value, max) =>
        Math.max(0, Math.min(value, max));

    for (let i = 0; i < candidates; i++) {

        // Person is class 0
        // First four channels contain box coordinates
        const confidence =
            data[4 * candidates + i];

        if (!Number.isFinite(confidence) ||
            confidence < CONFIDENCE) {
            continue;
        }

        const cx = data[i];

        const cy =
            data[candidates + i];

        const w =
            data[2 * candidates + i];

        const h =
            data[3 * candidates + i];

        if (![cx, cy, w, h].every(Number.isFinite)) {
            continue;
        }

        // Convert center coordinates to corner coordinates
        // Remove letterbox padding and restore original size

        const x1 = clamp(
            (cx - w / 2 - info.padX) / info.scaleX,
            info.width
        );

        const y1 = clamp(
            (cy - h / 2 - info.padY) / info.scaleY,
            info.height
        );

        const x2 = clamp(
            (cx + w / 2 - info.padX) / info.scaleX,
            info.width
        );

        const y2 = clamp(
            (cy + h / 2 - info.padY) / info.scaleY,
            info.height
        );

        if (x2 <= x1 || y2 <= y1) continue;

        boxes.push({
            x1,
            y1,
            x2,
            y2,
            confidence,
            className: "person"
        });
    }

    return nonMaxSuppression(boxes);
}

// Draw bounding boxes onto the actual JPEG image
async function drawDetections(frame, boxes, info) {

    let drawings = "";

    for (const box of boxes) {

        const width = box.x2 - box.x1;
        const height = box.y2 - box.y1;

        const label =
            `Person ${(box.confidence * 100).toFixed(1)}%`;

        const labelY = Math.max(22, box.y1);

        drawings += `
            <rect
                x="${box.x1}"
                y="${box.y1}"
                width="${width}"
                height="${height}"
                fill="none"
                stroke="#00ff00"
                stroke-width="3"
            />

            <rect
                x="${box.x1}"
                y="${labelY - 22}"
                width="150"
                height="22"
                fill="#00aa00"
            />

            <text
                x="${box.x1 + 5}"
                y="${labelY - 6}"
                font-size="15"
                font-family="Arial"
                fill="white"
            >${label}</text>
        `;
    }

    const svg = `
        <svg
            width="${info.width}"
            height="${info.height}"
            xmlns="http://www.w3.org/2000/svg"
        >

            ${drawings}

            <rect
                x="10"
                y="10"
                width="220"
                height="35"
                rx="5"
                fill="#000000"
                opacity="0.8"
            />

            <text
                x="20"
                y="34"
                font-size="20"
                font-family="Arial"
                fill="#00ff00"
            >Humans: ${boxes.length}</text>

        </svg>
    `;

    return sharp(frame)
        .composite([
            {
                input: Buffer.from(svg),
                top: 0,
                left: 0
            }
        ])
        .jpeg({ quality: 85 })
        .toBuffer();
}

// Process a single camera frame
async function detectFrame(frame) {

    const start = performance.now();

    const info = await preprocess(frame);

    const inferenceStart = performance.now();

    const results = await session.run({
        [session.inputNames[0]]: info.tensor
    });

    const inferenceTime =
        performance.now() - inferenceStart;

    const output =
        results[session.outputNames[0]];

    if (output.dims.join(",") !== "1,84,8400") {
        throw new Error("Unexpected YOLO output shape");
    }

    const boxes = postprocess(output, info);

    annotatedFrame = await drawDetections(
        frame,
        boxes,
        info
    );

    const totalTime = performance.now() - start;

    lastResultTime = Date.now();

    detectionStatus = {
        modelLoaded: true,
        humanCount: boxes.length,
        humanDetected: boxes.length > 0,
        inferenceTime: Number(
            inferenceTime.toFixed(2)
        ),
        inferenceFPS: Number(
            (1000 / totalTime).toFixed(2)
        ),
        detections: boxes,
        lastDetection: new Date().toISOString(),
        error: null
    };

    console.log(
        `Humans: ${boxes.length} | ` +
        `Inference: ${inferenceTime.toFixed(1)} ms`
    );
}

// Continuously process the latest RTSP frames
async function detectionLoop() {

    while (running) {

        try {

            const frame = getLatestFrame();

            if (!frame ||
                frame === lastProcessedFrame) {

                await sleep(30);
                continue;
            }

            lastProcessedFrame = frame;

            await detectFrame(frame);

        } catch (error) {

            console.error(
                "Detection error:",
                error.message
            );

            detectionStatus.error = error.message;

            annotatedFrame = null;
            lastResultTime = 0;

            await sleep(500);
        }
    }
}

// Start detection service
async function startDetection() {

    if (running) return;

    running = true;

    try {

        console.log("Loading YOLOv8m ONNX model...");

        const modelPath = path.join(
            __dirname,
            "..",
            "models",
            "yolov8m.onnx"
        );

        session = await ort.InferenceSession.create(
            modelPath,
            {
                executionProviders: ["cpu"],
                graphOptimizationLevel: "all"
            }
        );

        if (!running) {
            await session.release();
            session = null;
            return;
        }

        detectionStatus.modelLoaded = true;

        console.log("YOLOv8m model loaded!");
        console.log("Human detection started!");

        loopTask = detectionLoop();

    } catch (error) {

        running = false;

        detectionStatus.modelLoaded = false;
        detectionStatus.error = error.message;

        console.error(
            "Model loading failed:",
            error.message
        );
    }
}

function isDetectionActive() {

    return running &&
        detectionStatus.modelLoaded &&
        lastResultTime > 0 &&
        Date.now() - lastResultTime < 3000 &&
        Boolean(getLatestFrame());
}

// Return latest annotated frame
function getAnnotatedFrame() {

    return isDetectionActive()
        ? annotatedFrame
        : null;
}

// Return detection results
function getDetectionStatus() {

    const active = isDetectionActive();

    return {
        ...detectionStatus,
        active,
        humanCount: active
            ? detectionStatus.humanCount
            : null,
        humanDetected: active
            ? detectionStatus.humanDetected
            : null,
        detections: active
            ? detectionStatus.detections
            : []
    };
}

// Stop detection
async function stopDetection() {

    running = false;

    if (loopTask) {
        await loopTask;
        loopTask = null;
    }

    if (session) {
        await session.release();
        session = null;
    }

    annotatedFrame = null;
    lastResultTime = 0;
    detectionStatus.modelLoaded = false;
}

module.exports = {
    startDetection,
    stopDetection,
    getAnnotatedFrame,
    getDetectionStatus
};
