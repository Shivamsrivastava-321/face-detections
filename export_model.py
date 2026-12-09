
from ultralytics import YOLO
from pathlib import Path

model_path = Path("models/yolov8m.pt")

if not model_path.exists():
    raise FileNotFoundError("YOLO model not found!")

print("Loading YOLOv8m model...")

model = YOLO(str(model_path))

print("Converting PyTorch model to ONNX...")

exported_path = model.export(
    format="onnx",
    imgsz=640,
    opset=17,
    dynamic=False,
    simplify=False,
    nms=False,
    half=False,
    batch=1,
    device="cpu"
)

print("\nONNX conversion completed!")
print("Exported model:", exported_path)