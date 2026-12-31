from __future__ import annotations

import os
import time
from typing import Any

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from app.nlp_vision import classify_product_image, parse_natural_language_search
from app.scoring import estimate_listing_price, rank_recommendations, rank_similar_products

app = FastAPI(title="SportX AI Service", version="1.3.0")

_BOOT_TIME = time.monotonic()
_ROUTE_COUNTS: dict[str, int] = {
    "/recommendations": 0,
    "/similar-products": 0,
    "/estimate-price": 0,
    "/parse-search": 0,
    "/classify-image": 0,
}


class CandidateProduct(BaseModel):
    id: str = Field(..., min_length=1)
    title: str = ""
    description: str = ""
    brand: str = ""
    categorySlug: str = ""
    categoryName: str = ""
    condition: str = "good"
    price: float = 0.0
    city: str = ""
    viewsCount: int = 0
    wishlistCount: int = 0


class InteractionSignal(BaseModel):
    productId: str | None = None
    categorySlug: str = ""
    eventType: str = "view"
    searchQuery: str = ""
    weight: float = 1.0


class RecommendationRequest(BaseModel):
    candidates: list[CandidateProduct] = Field(default_factory=list)
    interactions: list[InteractionSignal] = Field(default_factory=list)
    wishlistProductIds: list[str] = Field(default_factory=list)
    preferredCity: str = ""
    limit: int = Field(default=8, ge=1, le=24)


class SimilarProductsRequest(BaseModel):
    target: CandidateProduct
    candidates: list[CandidateProduct] = Field(default_factory=list)
    limit: int = Field(default=4, ge=1, le=12)


class PriceEstimateRequest(BaseModel):
    categorySlug: str = ""
    condition: str = "good"
    brand: str = ""
    title: str = ""
    comparables: list[CandidateProduct] = Field(default_factory=list)


class CategoryRef(BaseModel):
    id: str = ""
    slug: str = ""
    name: str = ""


class ParseSearchRequest(BaseModel):
    query: str = ""
    categories: list[CategoryRef] = Field(default_factory=list)


class ClassifyImageRequest(BaseModel):
    filename: str = ""
    mimeType: str = ""
    width: int = 0
    height: int = 0
    dominantRgb: list[int] = Field(default_factory=list)
    hintText: str = ""
    categories: list[CategoryRef] = Field(default_factory=list)
    imageBase64: str = ""


def _verify_service_key(provided_key: str | None) -> None:
    expected = (os.getenv("AI_SERVICE_API_KEY") or "").strip()
    if expected and provided_key != expected:
        raise HTTPException(status_code=401, detail="Invalid AI service credentials.")


def _dump_list(models: list[BaseModel]) -> list[dict[str, Any]]:
    return [item.model_dump() for item in models]


@app.get("/health")
def health():
    return {
        "service": "sportx-ai",
        "status": "ok",
        "version": app.version,
        "uptimeSeconds": max(0, int(time.monotonic() - _BOOT_TIME)),
        "authProtected": bool((os.getenv("AI_SERVICE_API_KEY") or "").strip()),
        "visionProvider": (
            "clip-external" if (os.getenv("VISION_API_URL") or "").strip() else "heuristic-vision"
        ),
        "requestCounts": dict(_ROUTE_COUNTS),
    }


@app.post("/recommendations")
def recommend(
    payload: RecommendationRequest,
    x_ai_service_key: str | None = Header(default=None),
):
    _verify_service_key(x_ai_service_key)
    _ROUTE_COUNTS["/recommendations"] += 1
    return rank_recommendations(
        candidates=_dump_list(payload.candidates),
        interactions=_dump_list(payload.interactions),
        wishlist_product_ids=payload.wishlistProductIds,
        preferred_city=payload.preferredCity,
        limit=payload.limit,
    )


@app.post("/similar-products")
def similar_products(
    payload: SimilarProductsRequest,
    x_ai_service_key: str | None = Header(default=None),
):
    _verify_service_key(x_ai_service_key)
    _ROUTE_COUNTS["/similar-products"] += 1
    items = rank_similar_products(
        target=payload.target.model_dump(),
        candidates=_dump_list(payload.candidates),
        limit=payload.limit,
    )
    return {"items": items}


@app.post("/estimate-price")
def estimate_price(
    payload: PriceEstimateRequest,
    x_ai_service_key: str | None = Header(default=None),
):
    _verify_service_key(x_ai_service_key)
    _ROUTE_COUNTS["/estimate-price"] += 1
    return estimate_listing_price(
        category_slug=payload.categorySlug,
        condition=payload.condition,
        brand=payload.brand,
        title=payload.title,
        comparables=_dump_list(payload.comparables),
    )


@app.post("/parse-search")
def parse_search(
    payload: ParseSearchRequest,
    x_ai_service_key: str | None = Header(default=None),
):
    _verify_service_key(x_ai_service_key)
    _ROUTE_COUNTS["/parse-search"] += 1
    return parse_natural_language_search(
        query=payload.query,
        categories=_dump_list(payload.categories),
    )


@app.post("/classify-image")
def classify_image(
    payload: ClassifyImageRequest,
    x_ai_service_key: str | None = Header(default=None),
):
    _verify_service_key(x_ai_service_key)
    _ROUTE_COUNTS["/classify-image"] += 1
    return classify_product_image(
        filename=payload.filename,
        mime_type=payload.mimeType,
        width=payload.width,
        height=payload.height,
        dominant_rgb=payload.dominantRgb,
        hint_text=payload.hintText,
        categories=_dump_list(payload.categories),
        image_base64=payload.imageBase64,
    )
