"""Deterministic scoring and market-based price estimation helpers for SportX AI."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
import math
import re
from statistics import median
from typing import Any

CONDITION_FACTORS: dict[str, float] = {
    "new": 1.00,
    "like_new": 0.82,
    "good": 0.65,
    "fair": 0.48,
}

STOPWORDS = {
    "the",
    "and",
    "for",
    "with",
    "size",
    "new",
    "used",
    "original",
    "edition",
    "pro",
    "pack",
    "set",
    "item",
    "sports",
    "gear",
    "equipment",
}


def tokenize(text: str) -> list[str]:
    """Extract normalized alphanumeric keywords excluding short noise and stopwords."""
    if not text:
        return []
    raw = re.findall(r"[a-z0-9]+", text.lower())
    return [tok for tok in raw if len(tok) >= 2 and tok not in STOPWORDS]


def cosine_counter_similarity(a: Counter[str], b: Counter[str]) -> float:
    """Compute cosine similarity between two token frequency Counters."""
    if not a or not b:
        return 0.0
    common = set(a.keys()) & set(b.keys())
    if not common:
        return 0.0
    dot = sum(a[k] * b[k] for k in common)
    norm_a = math.sqrt(sum(v * v for v in a.values()))
    norm_b = math.sqrt(sum(v * v for v in b.values()))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


def _round_pkr(value: float) -> int:
    """Round PKR values cleanly to the nearest 50 above 1000 PKR, or nearest 10 otherwise."""
    if value <= 0:
        return 0
    step = 50 if value >= 1000 else 10
    return max(step, int(round(value / step) * step))


def _product_tokens(item: dict[str, Any]) -> Counter[str]:
    parts = [
        str(item.get("title") or ""),
        str(item.get("brand") or ""),
        str(item.get("categorySlug") or ""),
        str(item.get("description") or ""),
    ]
    return Counter(tokenize(" ".join(parts)))


@dataclass
class RankedRecommendation:
    id: str
    score: float
    reason: str


def rank_recommendations(
    candidates: list[dict[str, Any]],
    interactions: list[dict[str, Any]] | None = None,
    wishlist_product_ids: list[str] | None = None,
    preferred_city: str = "",
    limit: int = 8,
) -> dict[str, Any]:
    """Rank active marketplace listings using weighted user signals or trending diversity."""
    interactions = interactions or []
    wishlist_set = {str(pid) for pid in (wishlist_product_ids or []) if pid}
    city_norm = (preferred_city or "").strip().lower()

    category_weights: Counter[str] = Counter()
    brand_weights: Counter[str] = Counter()
    token_weights: Counter[str] = Counter()
    interacted_product_ids: set[str] = set()

    candidate_by_id = {str(item.get("id") or item.get("_id")): item for item in candidates}

    for ev in interactions:
        weight = max(1.0, float(ev.get("weight") or 1.0))
        cat = str(ev.get("categorySlug") or "").strip().lower()
        if cat:
            category_weights[cat] += weight
        query = str(ev.get("searchQuery") or "")
        for tok in tokenize(query):
            token_weights[tok] += weight
        pid = str(ev.get("productId") or "")
        if pid:
            interacted_product_ids.add(pid)
            matched = candidate_by_id.get(pid)
            if matched:
                matched_cat = str(matched.get("categorySlug") or "").strip().lower()
                if matched_cat:
                    category_weights[matched_cat] += weight * 0.5
                matched_brand = str(matched.get("brand") or "").strip().lower()
                if matched_brand and matched_brand != "unbranded":
                    brand_weights[matched_brand] += weight * 0.6
                for tok, count in _product_tokens(matched).items():
                    token_weights[tok] += weight * min(count, 2) * 0.35

    for pid in wishlist_set:
        matched = candidate_by_id.get(pid)
        if matched:
            cat = str(matched.get("categorySlug") or "").strip().lower()
            if cat:
                category_weights[cat] += 3.0
            matched_brand = str(matched.get("brand") or "").strip().lower()
            if matched_brand and matched_brand != "unbranded":
                brand_weights[matched_brand] += 2.5
            for tok, count in _product_tokens(matched).items():
                token_weights[tok] += 1.5 * min(count, 2)

    personalized = bool(category_weights or brand_weights or token_weights)
    scored: list[tuple[float, dict[str, Any], str]] = []

    for item in candidates:
        pid = str(item.get("id") or item.get("_id") or "")
        if not pid:
            continue
        # Avoid echoing back items the user already saved or recently inspected when personalized
        if personalized and (pid in wishlist_set or pid in interacted_product_ids):
            continue

        cat = str(item.get("categorySlug") or "").strip().lower()
        views = max(0, int(item.get("viewsCount") or 0))
        saves = max(0, int(item.get("wishlistCount") or 0))
        popularity = math.log1p(views) * 0.4 + math.log1p(saves) * 1.1

        city_match = bool(city_norm and str(item.get("city") or "").strip().lower() == city_norm)
        city_boost = 0.8 if city_match else 0.0

        if personalized:
            cat_affinity = category_weights.get(cat, 0.0)
            item_brand = str(item.get("brand") or "").strip().lower()
            brand_affinity = brand_weights.get(item_brand, 0.0) if item_brand else 0.0
            tok_sim = cosine_counter_similarity(token_weights, _product_tokens(item))
            score = cat_affinity * 1.4 + brand_affinity * 1.1 + tok_sim * 6.0 + popularity + city_boost

            if brand_affinity >= 2.0 and item.get("brand"):
                reason = f"Matches your interest in {item.get('brand')}"
            elif cat_affinity > 0:
                cat_label = str(item.get("categoryName") or cat or "this sport")
                reason = f"Matches your interest in {cat_label}"
            elif tok_sim >= 0.12:
                reason = "Matches your recent searches"
            elif city_match:
                reason = f"Listed in {item.get('city')}"
            else:
                reason = "Popular with SportX players"
        else:
            score = popularity * 1.6 + city_boost
            reason = f"Popular in {item.get('city')}" if city_match else "Trending on SportX"

        scored.append((score, item, reason))

    # Fallback if personalization filtered out every candidate
    if not scored and personalized:
        return rank_recommendations(
            candidates=candidates,
            interactions=[],
            wishlist_product_ids=[],
            preferred_city=preferred_city,
            limit=limit,
        )

    scored.sort(key=lambda entry: (-entry[0], str(entry[1].get("id") or "")))

    # Promote category diversity on trending/personalized lists when plenty of candidates exist
    selected: list[RankedRecommendation] = []
    seen_ids: set[str] = set()
    category_counts: Counter[str] = Counter()
    max_per_cat = 2 if len(scored) > limit else limit

    for score, item, reason in scored:
        pid = str(item.get("id") or item.get("_id"))
        cat = str(item.get("categorySlug") or "other").lower()
        if category_counts[cat] >= max_per_cat:
            continue
        category_counts[cat] += 1
        seen_ids.add(pid)
        selected.append(RankedRecommendation(id=pid, score=round(score, 4), reason=reason))
        if len(selected) >= limit:
            break

    if len(selected) < limit:
        for score, item, reason in scored:
            pid = str(item.get("id") or item.get("_id"))
            if pid in seen_ids:
                continue
            selected.append(RankedRecommendation(id=pid, score=round(score, 4), reason=reason))
            if len(selected) >= limit:
                break

    return {
        "mode": "personalized" if personalized else "trending",
        "items": [{"id": r.id, "score": r.score, "reason": r.reason} for r in selected],
    }


def rank_similar_products(
    target: dict[str, Any],
    candidates: list[dict[str, Any]],
    limit: int = 4,
) -> list[dict[str, Any]]:
    """Find the closest active equipment listings to a given product."""
    target_id = str(target.get("id") or target.get("_id") or "")
    target_cat = str(target.get("categorySlug") or "").strip().lower()
    target_brand = str(target.get("brand") or "").strip().lower()
    target_price = max(0.0, float(target.get("price") or 0.0))
    target_tokens = _product_tokens(target)

    scored: list[tuple[float, str, str]] = []

    for item in candidates:
        pid = str(item.get("id") or item.get("_id") or "")
        if not pid or pid == target_id:
            continue

        cat = str(item.get("categorySlug") or "").strip().lower()
        brand = str(item.get("brand") or "").strip().lower()
        price = max(0.0, float(item.get("price") or 0.0))

        same_cat = bool(target_cat and cat == target_cat)
        same_brand = bool(target_brand and brand and target_brand == brand)
        text_sim = cosine_counter_similarity(target_tokens, _product_tokens(item))

        price_sim = 0.0
        if target_price > 0 and price > 0:
            ratio = abs(price - target_price) / max(target_price, price)
            price_sim = max(0.0, 1.0 - ratio)

        score = (
            (0.45 if same_cat else 0.0)
            + (0.20 if same_brand else 0.0)
            + text_sim * 0.25
            + price_sim * 0.10
        )

        if same_cat and same_brand:
            reason = "Same sport & brand"
        elif same_cat and price_sim >= 0.65:
            reason = "Similar price in category"
        elif same_cat:
            reason = "Same sport category"
        elif text_sim >= 0.25:
            reason = "Related sports gear"
        else:
            reason = "Similar listing"

        scored.append((round(score, 4), pid, reason))

    scored.sort(key=lambda entry: (-entry[0], entry[1]))
    return [{"id": pid, "score": s, "reason": reason} for s, pid, reason in scored[:limit]]


def estimate_listing_price(
    category_slug: str,
    condition: str,
    brand: str = "",
    title: str = "",
    comparables: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Estimate fair asking range in PKR from active comparable SportX listings."""
    comparables = comparables or []
    cat_norm = (category_slug or "").strip().lower()
    cond_norm = (condition or "good").strip().lower()
    target_factor = CONDITION_FACTORS.get(cond_norm, 0.65)
    brand_norm = (brand or "").strip().lower()
    title_tokens = Counter(tokenize(title))

    valid_cat = []
    for item in comparables:
        price = float(item.get("price") or 0.0)
        if price <= 0:
            continue
        item_cat = str(item.get("categorySlug") or "").strip().lower()
        if cat_norm and item_cat and item_cat != cat_norm:
            continue
        valid_cat.append(item)

    if len(valid_cat) < 2:
        return {
            "hasEstimate": False,
            "suggestedPrice": None,
            "minPrice": None,
            "maxPrice": None,
            "sampleSize": len(valid_cat),
            "exactBrandMatches": 0,
            "confidence": "none",
            "basis": "At least 2 active listings in this sport category are needed to suggest a price range.",
        }

    brand_matches = [
        item
        for item in valid_cat
        if brand_norm and str(item.get("brand") or "").strip().lower() == brand_norm
    ]
    token_matches = [
        item
        for item in valid_cat
        if title_tokens and cosine_counter_similarity(title_tokens, _product_tokens(item)) >= 0.20
    ]

    pool = brand_matches if len(brand_matches) >= 2 else (token_matches if len(token_matches) >= 2 else valid_cat)

    # Normalize comparable prices into the seller's chosen condition
    normalized_prices: list[float] = []
    for item in pool:
        raw_price = float(item.get("price") or 0.0)
        item_cond = str(item.get("condition") or "good").strip().lower()
        item_factor = CONDITION_FACTORS.get(item_cond, 0.65)
        normalized_prices.append(raw_price * (target_factor / item_factor))

    normalized_prices.sort()

    # Trim extreme outliers when enough points are available
    trimmed = normalized_prices
    if len(normalized_prices) >= 4:
        q1_idx = len(normalized_prices) // 4
        q3_idx = (len(normalized_prices) * 3) // 4
        q1 = normalized_prices[q1_idx]
        q3 = normalized_prices[q3_idx]
        iqr = max(q3 - q1, normalized_prices[0] * 0.15)
        low_fence = q1 - 1.5 * iqr
        high_fence = q3 + 1.5 * iqr
        inliers = [p for p in normalized_prices if low_fence <= p <= high_fence]
        if len(inliers) >= 2:
            trimmed = inliers

    mid = float(median(trimmed))
    low_raw = min(trimmed[0], mid * 0.88) if len(trimmed) == 2 else max(mid * 0.82, trimmed[0])
    high_raw = max(trimmed[-1], mid * 1.12) if len(trimmed) == 2 else min(mid * 1.18, trimmed[-1])

    suggested = _round_pkr(mid)
    min_price = _round_pkr(min(low_raw, mid * 0.90))
    max_price = _round_pkr(max(high_raw, mid * 1.10))
    if max_price <= min_price:
        min_price = _round_pkr(suggested * 0.90)
        max_price = _round_pkr(suggested * 1.10)

    if len(brand_matches) >= 3 or len(trimmed) >= 5:
        confidence = "high"
    elif len(trimmed) >= 3 or len(brand_matches) >= 2:
        confidence = "medium"
    else:
        confidence = "low"

    if len(brand_matches) >= 2:
        basis = f"Based on {len(pool)} active {brand.strip()} listings adjusted for {cond_norm.replace('_', ' ')} condition."
    elif pool is token_matches:
        basis = f"Based on {len(pool)} closely matching listings in {cat_norm or 'this sport'}."
    else:
        basis = f"Based on {len(pool)} active listings in {cat_norm or 'this sport'} adjusted for condition."

    return {
        "hasEstimate": True,
        "suggestedPrice": suggested,
        "minPrice": min_price,
        "maxPrice": max_price,
        "sampleSize": len(pool),
        "exactBrandMatches": len(brand_matches),
        "confidence": confidence,
        "basis": basis,
    }
