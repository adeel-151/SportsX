from __future__ import annotations

import os
from typing import Any

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from app.scoring import estimate_listing_price, rank_recommendations, rank_similar_products

app = FastAPI(title="SportX AI Service", version="1.1.0")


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


def _verify_service_key(provided_key: str | None) -> None:
    expected = (os.getenv("AI_SERVICE_API_KEY") or "").strip()
    if expected and provided_key != expected:
        raise HTTPException(status_code=401, detail="Invalid AI service credentials.")


def _dump_list(models: list[BaseModel]) -> list[dict[str, Any]]:
    return [item.model_dump() for item in models]


@app.get("/health")
def health():
    return {"service": "sportx-ai", "status": "ok"}


@app.post("/recommendations")
def recommend(
    payload: RecommendationRequest,
    x_ai_service_key: str | None = Header(default=None),
):
    _verify_service_key(x_ai_service_key)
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
    return estimate_listing_price(
        category_slug=payload.categorySlug,
        condition=payload.condition,
        brand=payload.brand,
        title=payload.title,
        comparables=_dump_list(payload.comparables),
    )
