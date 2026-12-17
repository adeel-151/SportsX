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


if __name__ == "__main__":
    unittest.main()
