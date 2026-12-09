
import os
import cv2
import time
from ultralytics import YOLO
from dotenv import load_dotenv
from urllib.parse import quote

load_dotenv()

# Camera configuration
username = quote(os.environ["CAMERA_USERNAME"], safe="")
password = quote(os.environ["CAMERA_PASSWORD"], safe="")
ip = os.environ["CAMERA_IP"]
port = os.getenv("CAMERA_PORT", "554")
channel = os.getenv("CAMERA_CHANNEL", "1")
subtype = os.getenv("CAMERA_SUBTYPE", "0")

rtsp_url = (
    f"rtsp://{username}:{password}@{ip}:{port}"
    f"/video/live?channel={channel}&subtype={subtype}"
)

# Use TCP for RTSP
os.environ["OPENCV_FFMPEG_CAPTURE_OPTIONS"] = "rtsp_transport;tcp"

# Load YOLO model
print("Loading YOLOv8m model...")
model = YOLO("models/yolov8m.pt")

print("Model loaded successfully!")
print("Connecting to CP PLUS camera...")

# Connect to camera
cap = cv2.VideoCapture(rtsp_url, cv2.CAP_FFMPEG)

if not cap.isOpened():
    print("Unable to connect to camera")
    cap.release()
    raise SystemExit(1)

print("Camera connected successfully!")
print("Starting human detection...")
print("Press Q to exit")

try:
    while True:

        ret, frame = cap.read()

        if not ret:
            print("Unable to receive camera frame")
            break

        start_time = time.perf_counter()

        # Detect only humans
        results = model.predict(
            source=frame,
            classes=[0],
            conf=0.5,
            imgsz=640,
            device="cpu",
            verbose=False
        )

        result = results[0]

        # Count detected humans
        human_count = len(result.boxes)

        # Draw bounding boxes
        annotated_frame = result.plot()

        elapsed = time.perf_counter() - start_time
        fps = 1 / elapsed if elapsed > 0 else 0

        # Display human count
        cv2.putText(
            annotated_frame,
            f"Humans Detected: {human_count}",
            (20, 40),
            cv2.FONT_HERSHEY_SIMPLEX,
            1,
            (0, 255, 0),
            2
        )

        # Display inference FPS
        cv2.putText(
            annotated_frame,
            f"Inference FPS: {fps:.1f}",
            (20, 80),
            cv2.FONT_HERSHEY_SIMPLEX,
            1,
            (0, 255, 255),
            2
        )

        print(f"Humans detected: {human_count}")

        # Resize for display
        display_frame = cv2.resize(
            annotated_frame, (960, 540)
        )

        cv2.imshow(
            "CP PLUS - Live Human Detection",
            display_frame
        )

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

finally:
    cap.release()
    cv2.destroyAllWindows()
