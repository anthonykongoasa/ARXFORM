import asyncio
import math
import os
from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool


MAX_IMAGE_BYTES = 8 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
CONFIDENCE_THRESHOLD = 0.2


def serialize_detections(
    image_width: int,
    image_height: int,
    detections: Any,
) -> dict[str, Any]:
    boxes = detections.xyxy
    confidences = detections.confidence
    class_names = detections.data.get("class_name")

    if confidences is None or class_names is None:
        raise RuntimeError("RF-DETR did not return confidence and class labels.")
    if len(boxes) != len(confidences) or len(boxes) != len(class_names):
        raise RuntimeError("RF-DETR returned inconsistent detection data.")

    serialized = []
    for box, confidence, class_name in zip(boxes, confidences, class_names):
        coordinates = [float(value) for value in box]
        score = float(confidence)
        name = str(class_name)
        if (
            len(coordinates) != 4
            or not all(math.isfinite(value) for value in coordinates)
            or not math.isfinite(score)
            or not 0 <= score <= 1
            or name not in {"impact_point", "target"}
        ):
            raise RuntimeError("RF-DETR returned an invalid detection.")

        left, top, right, bottom = coordinates
        if (
            left < 0
            or top < 0
            or right > image_width
            or bottom > image_height
            or right <= left
            or bottom <= top
        ):
            raise RuntimeError("RF-DETR returned a box outside the source image.")

        serialized.append({
            "className": name,
            "box": coordinates,
            "confidence": score,
        })

    return {
        "imageWidth": image_width,
        "imageHeight": image_height,
        "detections": serialized,
    }


def run_prediction(image: Image.Image, threshold: float, model: Any) -> dict[str, Any]:
    detections = model.predict(image, threshold=threshold, include_source_image=False)
    return serialize_detections(image.width, image.height, detections)


@asynccontextmanager
async def lifespan(app: FastAPI):
    checkpoint = os.environ.get("RFDETR_CHECKPOINT")
    if not checkpoint:
        raise RuntimeError("RFDETR_CHECKPOINT must point to a trained .pth checkpoint.")
    if not Path(checkpoint).is_file():
        raise RuntimeError(f"RFDETR_CHECKPOINT does not exist: {checkpoint}")

    from rfdetr import RFDETRNano

    model = RFDETRNano(
        pretrain_weights=checkpoint,
        device=os.environ.get("RFDETR_DEVICE", "cpu"),
        num_classes=2,
    )
    if not {"impact_point", "target"}.issubset(set(model.class_names or [])):
        raise RuntimeError(
            "The checkpoint must expose both 'impact_point' and 'target' class names."
        )

    app.state.model = model
    app.state.prediction_lock = asyncio.Lock()
    yield


app = FastAPI(title="ARXFORM RF-DETR inference", lifespan=lifespan)


@app.get("/health")
async def health():
    return {"ok": True, "modelLoaded": hasattr(app.state, "model")}


@app.post("/predict")
async def predict(
    image: UploadFile = File(...),
):
    if image.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=415, detail="Unsupported image format.")

    contents = await image.read(MAX_IMAGE_BYTES + 1)
    if len(contents) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds the 8 MB limit.")

    try:
        with Image.open(BytesIO(contents)) as source:
            source.load()
            rgb_image = source.convert("RGB")
            image_width, image_height = rgb_image.size
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as error:
        raise HTTPException(status_code=400, detail="Could not decode the uploaded image.") from error
    finally:
        await image.close()

    async with app.state.prediction_lock:
        result = await run_in_threadpool(
            run_prediction,
            rgb_image,
            CONFIDENCE_THRESHOLD,
            app.state.model,
        )
    if result["imageWidth"] != image_width or result["imageHeight"] != image_height:
        raise RuntimeError("RF-DETR response dimensions did not match the source image.")
    return result
