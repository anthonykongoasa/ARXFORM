import asyncio
from io import BytesIO
import unittest
from types import SimpleNamespace

from fastapi import UploadFile
from PIL import Image
from starlette.datastructures import Headers

from main import app, predict, serialize_detections


class SerializeDetectionsTests(unittest.TestCase):
    def test_preserves_class_names_and_image_space_boxes(self):
        detections = SimpleNamespace(
            xyxy=[[10, 20, 30, 40], [100, 50, 500, 450]],
            confidence=[0.87, 0.94],
            data={"class_name": ["impact_point", "target"]},
        )

        result = serialize_detections(640, 480, detections)

        self.assertEqual(result["imageWidth"], 640)
        self.assertEqual(result["imageHeight"], 480)
        self.assertEqual(
            result["detections"],
            [
                {
                    "className": "impact_point",
                    "box": [10.0, 20.0, 30.0, 40.0],
                    "confidence": 0.87,
                },
                {
                    "className": "target",
                    "box": [100.0, 50.0, 500.0, 450.0],
                    "confidence": 0.94,
                },
            ],
        )

    def test_rejects_unknown_class_names(self):
        detections = SimpleNamespace(
            xyxy=[[10, 20, 30, 40]],
            confidence=[0.87],
            data={"class_name": ["unexpected"]},
        )

        with self.assertRaisesRegex(RuntimeError, "invalid detection"):
            serialize_detections(640, 480, detections)


class PredictEndpointTests(unittest.IsolatedAsyncioTestCase):
    async def test_upload_is_decoded_and_inference_preserves_source_dimensions(self):
        image_bytes = BytesIO()
        Image.new("RGB", (640, 480), "white").save(image_bytes, format="PNG")
        image_bytes.seek(0)

        class FakeModel:
            def predict(self, image, threshold, include_source_image):
                self.image_size = image.size
                self.threshold = threshold
                return SimpleNamespace(
                    xyxy=[[10, 20, 30, 40]],
                    confidence=[0.87],
                    data={"class_name": ["impact_point"]},
                )

        model = FakeModel()
        app.state.model = model
        app.state.prediction_lock = asyncio.Lock()
        upload = UploadFile(
            filename="target.png",
            file=image_bytes,
            headers=Headers({"content-type": "image/png"}),
        )

        result = await predict(upload)

        self.assertEqual(model.image_size, (640, 480))
        self.assertEqual(model.threshold, 0.2)
        self.assertEqual(result["imageWidth"], 640)
        self.assertEqual(result["imageHeight"], 480)
        self.assertEqual(result["detections"][0]["className"], "impact_point")


if __name__ == "__main__":
    unittest.main()
