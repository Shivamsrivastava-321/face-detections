async function updateDashboard() {

    const cameraStatus =
        document.getElementById("cameraStatus");

    const modelStatus =
        document.getElementById("modelStatus");

    const humanCount =
        document.getElementById("humanCount");

    const fps =
        document.getElementById("fps");

    const alertBox =
        document.getElementById("alertBox");

    const camera =
        document.getElementById("camera");

    const inferenceTime =
        document.getElementById("inferenceTime");

    try {

        const [cameraResponse, detectionResponse] =
            await Promise.all([

                fetch("/api/camera/status", {
                    cache: "no-store"
                }),

                fetch("/api/detection/status", {
                    cache: "no-store"
                })

            ]);

        if (!cameraResponse.ok ||
            !detectionResponse.ok) {
            throw new Error("API request failed");
        }

        const cameraData =
            await cameraResponse.json();

        const detectionData =
            await detectionResponse.json();

        cameraStatus.innerText =
            cameraData.connected
                ? "Connected"
                : "Disconnected";

        cameraStatus.style.color =
            cameraData.connected
                ? "#22c55e"
                : "#ef4444";

        modelStatus.innerText =
            detectionData.modelLoaded
                ? "Loaded"
                : "Not ready";

        modelStatus.style.color =
            detectionData.modelLoaded
                ? "#22c55e"
                : "#f59e0b";

        const active =
            cameraData.connected &&
            detectionData.active;

        camera.style.visibility =
            active ? "visible" : "hidden";

        if (!active) {

            humanCount.innerText = "--";
            fps.innerText = "--";

            inferenceTime.innerText =
                "Inference time: --";

            alertBox.innerText =
                "Detection unavailable - check camera/model";

            alertBox.className = "alert warning";

        } else {

            humanCount.innerText =
                detectionData.humanCount;

            fps.innerText =
                detectionData.inferenceFPS;

            inferenceTime.innerText =
                `Inference time: ` +
                `${detectionData.inferenceTime} ms`;

            if (detectionData.humanDetected) {

                humanCount.style.color = "#ef4444";

                alertBox.innerText =
                    `WARNING: ${detectionData.humanCount} ` +
                    `human(s) detected!`;

                alertBox.className = "alert danger";

            } else {

                humanCount.style.color = "#22c55e";

                alertBox.innerText =
                    "No humans detected";

                alertBox.className = "alert safe";
            }
        }

    } catch (error) {

        cameraStatus.innerText = "Unavailable";
        cameraStatus.style.color = "#ef4444";

        modelStatus.innerText = "Unavailable";

        humanCount.innerText = "--";
        fps.innerText = "--";

        inferenceTime.innerText =
            "Inference time: --";

        camera.style.visibility = "hidden";

        alertBox.innerText =
            "Server connection failed";

        alertBox.className = "alert warning";

    } finally {

        setTimeout(updateDashboard, 500);
    }
}

function takeSnapshot() {

    window.open(
        "/api/detection/snapshot",
        "_blank"
    );
}

function reconnect() {

    document.getElementById("camera").src =
        "/api/detection/stream?t=" + Date.now();
}

updateDashboard();
