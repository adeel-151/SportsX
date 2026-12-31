import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import (  # noqa: E402
    CandidateProduct,
    InteractionSignal,
    PriceEstimateRequest,
    RecommendationRequest,
    SimilarProductsRequest,
    estimate_price,
    health,
    recommend,
    similar_products,
)


class SportXAIServiceTests(unittest.TestCase):
    def setUp(self):
        self.candidates = [
            CandidateProduct(
                id="p1",
                title="Gray-Nicolls English Willow Cricket Bat",
                brand="Gray-Nicolls",
                categorySlug="cricket",
                categoryName="Cricket",
                condition="good",
                price=18000,
                city="Lahore",
                viewsCount=30,
                wishlistCount=5,
            ),
            CandidateProduct(
                id="p2",
                title="CA Plus 15000 Cricket Bat",
                brand="CA",
                categorySlug="cricket",
                categoryName="Cricket",
                condition="like_new",
                price=24000,
                city="Karachi",
                viewsCount=20,
                wishlistCount=3,
            ),
            CandidateProduct(
                id="p3",
                title="Yonex Astrox Carbon Badminton Racket",
                brand="Yonex",
                categorySlug="badminton",
                categoryName="Badminton",
                condition="new",
                price=14000,
                city="Lahore",
                viewsCount=55,
                wishlistCount=9,
            ),
            CandidateProduct(
                id="p4",
                title="Adidas Match Football Size 5",
                brand="Adidas",
                categorySlug="football",
                categoryName="Football",
                condition="good",
                price=6500,
                city="Islamabad",
                viewsCount=15,
                wishlistCount=2,
            ),
        ]

    def test_health_endpoint_contract(self):
        before = health()
        self.assertEqual(before["service"], "sportx-ai")
        self.assertEqual(before["status"], "ok")
        self.assertIn("version", before)
        self.assertIsInstance(before["uptimeSeconds"], int)
        self.assertIn(before["visionProvider"], ("clip-external", "heuristic-vision"))
        self.assertIsInstance(before["requestCounts"], dict)
        prev_rec = before["requestCounts"]["/recommendations"]
        recommend(RecommendationRequest(candidates=self.candidates, limit=2))
        after = health()
        self.assertEqual(after["requestCounts"]["/recommendations"], prev_rec + 1)

    def test_personalized_recommendations_prioritize_user_affinity(self):
        result = recommend(
            RecommendationRequest(
                candidates=self.candidates,
                interactions=[
                    InteractionSignal(
                        categorySlug="cricket",
                        eventType="search",
                        searchQuery="willow cricket bat",
                        weight=2,
                    ),
                    InteractionSignal(
                        categorySlug="cricket",
                        eventType="order",
                        weight=5,
                    ),
                ],
                preferredCity="Lahore",
                limit=3,
            )
        )
        self.assertEqual(result["mode"], "personalized")
        top_ids = [item["id"] for item in result["items"]]
        self.assertIn("p1", top_ids[:2])
        self.assertIn("Cricket", result["items"][0]["reason"])

    def test_cold_start_trending_recommendations_work_without_history(self):
        result = recommend(RecommendationRequest(candidates=self.candidates, limit=3))
        self.assertEqual(result["mode"], "trending")
        self.assertEqual(len(result["items"]), 3)
        self.assertEqual(result["items"][0]["id"], "p3")

    def test_similar_products_excludes_target_and_prefers_same_sport(self):
        result = similar_products(
            SimilarProductsRequest(
                target=self.candidates[0],
                candidates=self.candidates,
                limit=2,
            )
        )
        ids = [item["id"] for item in result["items"]]
        self.assertNotIn("p1", ids)
        self.assertEqual(ids[0], "p2")

    def test_estimate_price_adjusts_for_condition_and_handles_sparse_catalog(self):
        comparables = [
            CandidateProduct(id="c1", title="Pro Cricket Bat", brand="CA", categorySlug="cricket", condition="new", price=30000),
            CandidateProduct(id="c2", title="Match Cricket Bat", brand="CA", categorySlug="cricket", condition="like_new", price=24600),
            CandidateProduct(id="c3", title="Club Cricket Bat", brand="Gray-Nicolls", categorySlug="cricket", condition="good", price=18000),
        ]
        res = estimate_price(
            PriceEstimateRequest(
                categorySlug="cricket",
                condition="good",
                brand="CA",
                title="CA Cricket Bat",
                comparables=comparables,
            )
        )
        self.assertTrue(res["hasEstimate"])
        self.assertGreater(res["suggestedPrice"], 15000)
        self.assertLess(res["suggestedPrice"], 25000)
        self.assertLessEqual(res["minPrice"], res["suggestedPrice"])
        self.assertGreaterEqual(res["maxPrice"], res["suggestedPrice"])

        sparse = estimate_price(
            PriceEstimateRequest(
                categorySlug="swimming",
                condition="good",
                comparables=[comparables[0]],
            )
        )
        self.assertFalse(sparse["hasEstimate"])
        self.assertEqual(sparse["confidence"], "none")

    def test_personalized_recommendations_capture_brand_affinity(self):
        candidates = list(self.candidates) + [
            CandidateProduct(
                id="p5",
                title="CA Gold Tape Ball Cricket Bat",
                brand="CA",
                categorySlug="cricket",
                categoryName="Cricket",
                condition="new",
                price=19000,
                city="Karachi",
                viewsCount=10,
                wishlistCount=1,
            ),
        ]
        result = recommend(
            RecommendationRequest(
                candidates=candidates,
                wishlistProductIds=["p2"],
                limit=3,
            )
        )
        self.assertEqual(result["mode"], "personalized")
        ca_match = next((item for item in result["items"] if item["id"] == "p5"), None)
        self.assertIsNotNone(ca_match)
        self.assertEqual(ca_match["reason"], "Matches your interest in CA")


if __name__ == "__main__":
    unittest.main()
