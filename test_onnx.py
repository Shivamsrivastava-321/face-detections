
import onnx
import onnxruntime as ort
import numpy as np
import time

model_path = "models/yolov8m.onnx"

# Check ONNX model
model = onnx.load(model_path)
onnx.checker.check_model(model)

print("ONNX model is valid!")

# Load model
session = ort.InferenceSession(
    model_path,
    providers=["CPUExecutionProvider"]
)

print("Input details:")

for item in session.get_inputs():
    print(item.name, item.shape, item.type)

print("Output details:")

for item in session.get_outputs():
    print(item.name, item.shape, item.type)

# Create test input
dummy_input = np.zeros(
    (1, 3, 640, 640),
    dtype=np.float32
)

input_name = session.get_inputs()[0].name

# Test model
start = time.perf_counter()

outputs = session.run(
    None,
    {input_name: dummy_input}
)

elapsed = time.perf_counter() - start

print("Output shape:", outputs[0].shape)
print(f"Inference time: {elapsed * 1000:.2f} ms")
print("ONNX inference successful!")
