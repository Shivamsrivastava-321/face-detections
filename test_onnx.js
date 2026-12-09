
const ort = require("onnxruntime-node");
const sharp = require("sharp");
const path = require("path");
const { performance } = require("perf_hooks");

async function testModel() {

    try {

        console.log("Loading YOLOv8m ONNX model...");

        const modelPath = path.join(
            __dirname,
            "models",
            "yolov8m.onnx"
        );

        const session = await ort.InferenceSession.create(
            modelPath,
            {
                executionProviders: ["cpu"],
                graphOptimizationLevel: "all"
            }
        );

        console.log("Model loaded successfully!");

        console.log("Input names:", session.inputNames);
        console.log("Output names:", session.outputNames);

        // Create a test image
        const image = await sharp({
            create: {
                width: 640,
                height: 640,
                channels: 3,
                background: {
                    r: 0,
                    g: 0,
                    b: 0
                }
            }
        })
            .raw()
            .toBuffer();

        console.log("Sharp image processing successful!");

        // Convert image into model input format
        const inputData = new Float32Array(
            3 * 640 * 640
        );

        const pixels = 640 * 640;

        for (let i = 0; i < pixels; i++) {

            inputData[i] =
                image[i * 3] / 255.0;

            inputData[i + pixels] =
                image[i * 3 + 1] / 255.0;

            inputData[i + pixels * 2] =
                image[i * 3 + 2] / 255.0;

        }

        const tensor = new ort.Tensor(
            "float32",
            inputData,
            [1, 3, 640, 640]
        );

        const feeds = {
            [session.inputNames[0]]: tensor
        };

        // Warm up the model
        await session.run(feeds);

        // Test inference
        const start = performance.now();

        const results = await session.run(feeds);

        const elapsed = performance.now() - start;

        const output = results[
            session.outputNames[0]
        ];

        console.log("Output shape:", output.dims);

        console.log(
            "Inference time:",
            elapsed.toFixed(2),
            "ms"
        );

        console.log(
            "Inference FPS:",
            (1000 / elapsed).toFixed(2)
        );

        console.log(
            "ONNX inference successful in Node.js!"
        );

        await session.release();

    } catch (error) {

        console.error("ERROR:", error.message);
        process.exitCode = 1;

    }

}

testModel();
