import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import (  # noqa: E402
    CategoryRef,
    ClassifyImageRequest,
    ParseSearchRequest,
    classify_image,
    parse_search,
)


class SportXNLAndVisionTests(unittest.TestCase):
    def setUp(self):
        self.categories = [
            CategoryRef(id="c1", slug="cricket", name="Cricket"),
            CategoryRef(id="c2", slug="football", name="Football"),
            CategoryRef(id="c3", slug="badminton", name="Badminton"),
            CategoryRef(id="c4", slug="gym-fitness", name="Gym & Fitness"),
            CategoryRef(id="c5", slug="swimming", name="Swimming"),
        ]

    def test_parses_natural_language_search_with_price_city_condition_and_sport(self):
        parsed = parse_search(
            ParseSearchRequest(
                query="used cricket bat under 15k in Lahore",
                categories=self.categories,
            )
        )
        self.assertTrue(parsed["isNaturalLanguage"])
        self.assertEqual(parsed["filters"]["category"], "cricket")
        self.assertEqual(parsed["filters"]["condition"], "good")
        self.assertEqual(parsed["filters"]["maxPrice"], "15000")
        self.assertEqual(parsed["filters"]["city"], "Lahore")
        self.assertIn("bat", parsed["filters"]["q"])

    def test_parses_range_and_budget_keywords(self):
        parsed = parse_search(
            ParseSearchRequest(
                query="cheap like new yonex badminton racket between 4k and 9000",
                categories=self.categories,
            )
        )
        self.assertEqual(parsed["filters"]["category"], "badminton")
        self.assertEqual(parsed["filters"]["condition"], "like_new")
        self.assertEqual(parsed["filters"]["minPrice"], "4000")
        self.assertEqual(parsed["filters"]["maxPrice"], "9000")
        self.assertEqual(parsed["filters"]["sort"], "price_asc")

    def test_parses_city_aliases_and_extended_sort_intents(self):
        premium = parse_search(
            ParseSearchRequest(
                query="most expensive yonex badminton racket in isb",
                categories=self.categories,
            )
        )
        self.assertTrue(premium["isNaturalLanguage"])
        self.assertEqual(premium["filters"]["category"], "badminton")
        self.assertEqual(premium["filters"]["city"], "Islamabad")
        self.assertEqual(premium["filters"]["sort"], "price_desc")

        latest = parse_search(
            ParseSearchRequest(
                query="newest football cleats lhr",
                categories=self.categories,
            )
        )
        self.assertEqual(latest["filters"]["category"], "football")
        self.assertEqual(latest["filters"]["city"], "Lahore")
        self.assertEqual(latest["filters"]["sort"], "newest")

    def test_classifies_equipment_photo_with_confident_and_low_confidence_handling(self):
        cricket = classify_image(
            ClassifyImageRequest(
                filename="english-willow-cricket-bat.jpg",
                mimeType="image/jpeg",
                width=900,
                height=1200,
                dominantRgb=[46, 125, 62],
                categories=self.categories,
            )
        )
        self.assertTrue(cricket["hasSuggestion"])
        self.assertEqual(cricket["suggestedCategorySlug"], "cricket")
        self.assertGreater(len(cricket["alternatives"]), 0)
        self.assertEqual(cricket["provider"], "heuristic-vision")
        self.assertIsInstance(cricket.get("detectedSignals"), list)
        self.assertGreater(len(cricket["detectedSignals"]), 0)

        unclear = classify_image(
            ClassifyImageRequest(
                filename="IMG_20261218.jpg",
                mimeType="image/jpeg",
                width=800,
                height=800,
                dominantRgb=[140, 140, 140],
                categories=self.categories,
            )
        )
        self.assertFalse(unclear["hasSuggestion"])
        self.assertEqual(unclear["suggestedCategorySlug"], "")
        self.assertLess(unclear["confidence"], 0.4)

    def test_classifies_image_using_external_clip_vision_api_shapes(self):
        import io
        import json
        import os
        from unittest.mock import patch

        class _FakeResponse:
            status = 200

            def __init__(self, payload):
                self._raw = json.dumps(payload).encode("utf-8")

            def read(self):
                return self._raw

            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, tb):
                return False

        with patch.dict(os.environ, {"VISION_API_URL": "https://vision.example.test/clip"}):
            hf_dict_payload = {
                "labels": [
                    "sports equipment photo of a badminton racket, shuttlecock, or badminton bag",
                    "sports equipment photo of a cricket bat, cricket ball, batting pads, wicket gloves, or cricket helmet",
                    "sports equipment photo of a football, soccer ball, football cleats, shin guards, or goalkeeper gloves",
                ],
                "scores": [0.87, 0.08, 0.05],
            }
            with patch("urllib.request.urlopen", return_value=_FakeResponse(hf_dict_payload)):
                result = classify_image(
                    ClassifyImageRequest(
                        filename="IMG_9999.jpg",
                        mimeType="image/jpeg",
                        width=800,
                        height=800,
                        dominantRgb=[120, 120, 120],
                        imageBase64="/9j/4AAQSkZJRg==",
                        categories=self.categories,
                    )
                )
            self.assertTrue(result["hasSuggestion"])
            self.assertEqual(result["suggestedCategorySlug"], "badminton")
            self.assertEqual(result["provider"], "vision-api")
            self.assertIn("CLIP zero-shot visual recognition", result["detectedSignals"])

            list_payload = [
                {
                    "label": "sports equipment photo of a cricket bat, cricket ball, batting pads, wicket gloves, or cricket helmet",
                    "score": 0.91,
                },
                {
                    "label": "sports equipment photo of a football, soccer ball, football cleats, shin guards, or goalkeeper gloves",
                    "score": 0.06,
                },
            ]
            with patch("urllib.request.urlopen", return_value=_FakeResponse(list_payload)):
                result_list = classify_image(
                    ClassifyImageRequest(
                        filename="photo.png",
                        mimeType="image/png",
                        width=600,
                        height=600,
                        dominantRgb=[120, 120, 120],
                        imageBase64="/9j/4AAQSkZJRg==",
                        categories=self.categories,
                    )
                )
            self.assertTrue(result_list["hasSuggestion"])
            self.assertEqual(result_list["suggestedCategorySlug"], "cricket")
            self.assertEqual(result_list["provider"], "vision-api")


if __name__ == "__main__":
    unittest.main()
