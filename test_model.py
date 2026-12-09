
from ultralytics import YOLO
from pathlib import Path
import torch

model_path = Path("models/yolov8m.pt")

if not model_path.exists():
    raise FileNotFoundError("YOLO model file not found!")

print("Loading YOLOv8m model...")

model = YOLO(str(model_path))

print("\nModel loaded successfully!")

model.info()

print("\nModel task:", model.task)
print("Total classes:", len(model.names))
print("Person class:", model.names.get(0))
print("PyTorch version:", torch.__version__)
print("GPU available:", torch.cuda.is_available())

print("\nAll model checks completed successfully!")
