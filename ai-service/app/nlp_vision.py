"""Natural-language search query parser and sport-equipment image classification helpers."""

from __future__ import annotations

import base64
import json
import os
import re
from typing import Any
from urllib import request as urlrequest

PAKISTAN_CITIES = [
    "lahore",
    "karachi",
    "islamabad",
    "rawalpindi",
    "faisalabad",
    "peshawar",
    "multan",
    "quetta",
    "sialkot",
    "gujranwala",
    "hyderabad",
    "abbottabad",
    "bahawalpur",
]

CITY_ALIASES: dict[str, str] = {
    "lhr": "Lahore",
    "khi": "Karachi",
    "isb": "Islamabad",
    "rwp": "Rawalpindi",
    "pindi": "Rawalpindi",
    "fsd": "Faisalabad",
    "psh": "Peshawar",
    "pew": "Peshawar",
    "mux": "Multan",
    "mlt": "Multan",
}

CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "cricket": [
        "cricket",
        "bat",
        "bats",
        "willow",
        "wicket",
        "stumps",
        "pads",
        "gloves",
        "helmet",
        "tape ball",
        "ca",
        "gray-nicolls",
        "ss",
        "kookaburra",
    ],
    "football": [
        "football",
        "soccer",
        "futsal",
        "cleats",
        "studs",
        "shin",
        "goalkeeper",
        "predator",
    ],
    "badminton": [
        "badminton",
        "shuttle",
        "shuttlecock",
        "yonex",
        "astrox",
        "nanoray",
        "racquet",
        "racket",
    ],
    "tennis": [
        "tennis",
        "wilson",
        "babolat",
        "squash",
        "overgrip",
        "tennis ball",
    ],
    "gym-fitness": [
        "gym",
        "fitness",
        "dumbbell",
        "dumbbells",
        "barbell",
        "kettlebell",
        "weights",
        "weight",
        "bench",
        "treadmill",
        "yoga",
        "resistance",
        "pullup",
        "protein",
    ],
    "basketball": [
        "basketball",
        "hoop",
        "spalding",
        "nba",
        "backboard",
    ],
    "cycling": [
        "cycling",
        "bicycle",
        "bike",
        "mtb",
        "cycle",
        "road bike",
        "bike helmet",
    ],
    "running-footwear": [
        "running",
        "jogging",
        "sneakers",
        "trainers",
        "footwear",
        "shoes",
        "shoe",
        "marathon",
        "pegasus",
        "track",
    ],
    "swimming": [
        "swimming",
        "swim",
        "goggles",
        "swimsuit",
        "fins",
        "kickboard",
        "pool",
        "speedo",
    ],
    "other-sports": [
        "hockey",
        "volleyball",
        "table tennis",
        "ping pong",
        "boxing",
        "archery",
        "skate",
    ],
}

FILLER_TOKENS = {
    "a",
    "an",
    "the",
    "in",
    "at",
    "near",
    "around",
    "for",
    "with",
    "under",
    "below",
    "max",
    "upto",
    "above",
    "over",
    "min",
    "between",
    "and",
    "to",
    "rs",
    "pkr",
    "rupees",
    "price",
    "less",
    "than",
    "more",
    "from",
    "used",
    "second",
    "hand",
    "secondhand",
    "preowned",
    "pre",
    "owned",
    "new",
    "brand",
    "like",
    "good",
    "fair",
    "condition",
    "mint",
    "cheap",
    "budget",
    "affordable",
    "best",
    "find",
    "looking",
    "want",
    "buy",
    "show",
    "me",
}


def _parse_amount(num_str: str, suffix: str | None) -> int:
    clean = num_str.replace(",", "").strip()
    value = float(clean)
    if suffix and suffix.lower() == "k":
        value *= 1000
    return max(0, int(round(value)))


def parse_natural_language_search(
    query: str,
    categories: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Parse free-text search into SportX filter fields plus cleaned keyword query."""
    original = (query or "").strip()
    if not original:
        return {
            "originalQuery": "",
            "filters": {
                "q": "",
                "category": "",
                "condition": "",
                "city": "",
                "minPrice": "",
                "maxPrice": "",
                "sort": "newest",
            },
            "summary": [],
            "isNaturalLanguage": False,
        }

    text = original.lower()
    summary: list[str] = []
    consumed_spans: list[tuple[int, int]] = []

    min_price = ""
    max_price = ""
    condition = ""
    city = ""
    category = ""
    sort = "relevance"

    # 1. Price range: "between 4000 and 9000", "from 5k to 12k", "4k - 10k"
    between_match = re.search(
        r"\b(?:between|from)?\s*(?:pkr|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*(?:and|to|-)\s*(?:pkr|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\b",
        text,
    )
    if between_match and (
        re.search(r"\b(?:between|from)\b", between_match.group(0))
        or between_match.group(2)
        or between_match.group(4)
        or "-" in between_match.group(0)
        or " to " in between_match.group(0)
    ):
        v1 = _parse_amount(between_match.group(1), between_match.group(2))
        v2 = _parse_amount(between_match.group(3), between_match.group(4))
        lo, hi = min(v1, v2), max(v1, v2)
        if hi > 0:
            min_price = str(lo)
            max_price = str(hi)
            summary.append(f"PKR {lo:,}–{hi:,}")
            consumed_spans.append(between_match.span())
    else:
        max_match = re.search(
            r"\b(?:under|below|less than|up to|upto|max|within|<=?)\s*(?:pkr|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\b",
            text,
        )
        if max_match:
            val = _parse_amount(max_match.group(1), max_match.group(2))
            if val > 0:
                max_price = str(val)
                summary.append(f"Under PKR {val:,}")
                consumed_spans.append(max_match.span())

        min_match = re.search(
            r"\b(?:above|over|more than|min|at least|>=?)\s*(?:pkr|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\b",
            text,
        )
        if min_match:
            val = _parse_amount(min_match.group(1), min_match.group(2))
            if val > 0:
                min_price = str(val)
                summary.append(f"Above PKR {val:,}")
                consumed_spans.append(min_match.span())

    # Guard against inverted bounds if both matched independently
    if min_price and max_price and int(min_price) > int(max_price):
        min_price, max_price = max_price, min_price

    # 2. Condition detection (most specific phrase first)
    condition_rules = [
        (r"\b(?:like\s+new|almost\s+new|barely\s+used|mint)\b", "like_new", "Like New"),
        (r"\b(?:brand\s+new|unused|sealed|box\s+packed)\b", "new", "Brand New"),
        (r"\b(?:heavy\s+wear|fair\s+condition|worn)\b", "fair", "Fair"),
        (r"\b(?:used|second\s*-?\s*hand|pre\s*-?\s*owned|good\s+condition)\b", "good", "Good"),
    ]
    for pattern, cond_value, cond_label in condition_rules:
        m = re.search(pattern, text)
        if m:
            condition = cond_value
            summary.append(cond_label)
            consumed_spans.append(m.span())
            break

    # 3. Intent sorting
    if re.search(r"\b(?:cheap|cheapest|budget|affordable|lowest\s+price)\b", text):
        sort = "price_asc"
        summary.append("Lowest price first")
    elif re.search(r"\b(?:highest\s+price|most\s+expensive|premium)\b", text):
        sort = "price_desc"
        summary.append("Highest price first")
    elif re.search(r"\b(?:popular|trending|top\s+viewed)\b", text):
        sort = "popular"
        summary.append("Most popular")
    elif re.search(r"\b(?:featured)\b", text):
        sort = "featured"
        summary.append("Featured first")
    elif re.search(r"\b(?:newest|latest|recent|fresh)\b", text):
        sort = "newest"
        summary.append("Newest first")

    # 4. City detection (full names + Pakistani city abbreviations)
    for known_city in PAKISTAN_CITIES:
        m = re.search(rf"\b(?:in|near|from|at)?\s*\b({re.escape(known_city)})\b", text)
        if m:
            city = known_city.title()
            summary.append(city)
            consumed_spans.append(m.span())
            break
    if not city:
        for alias, canonical in CITY_ALIASES.items():
            m = re.search(rf"\b(?:in|near|from|at)?\s*\b({re.escape(alias)})\b", text)
            if m:
                city = canonical
                summary.append(canonical)
                consumed_spans.append(m.span())
                break

    # 5. Sport category detection against active categories + synonyms
    active_slugs = {
        str(cat.get("slug") or "").strip().lower(): str(cat.get("name") or cat.get("slug") or "")
        for cat in (categories or [])
        if cat.get("slug")
    }
    candidate_map = CATEGORY_KEYWORDS if not active_slugs else {
        slug: CATEGORY_KEYWORDS.get(slug, [slug.replace("-", " ")])
        for slug in active_slugs
    }

    # Add dynamic category names for custom categories not in static synonym list
    for cat in categories or []:
        slug = str(cat.get("slug") or "").strip().lower()
        name = str(cat.get("name") or "").strip().lower()
        if slug and name:
            terms = list(candidate_map.get(slug, []))
            if name not in terms:
                terms.append(name)
            candidate_map[slug] = terms

    best_slug = ""
    best_hits = 0
    for slug, terms in candidate_map.items():
        hits = 0
        for term in terms:
            if re.search(rf"\b{re.escape(term.lower())}\b", text):
                hits += 2 if " " in term or term == slug.replace("-", " ") else 1
        if hits > best_hits:
            best_hits = hits
            best_slug = slug

    if best_slug:
        category = best_slug
        summary.append(active_slugs.get(best_slug, best_slug.replace("-", " ").title()))

    # 6. Build residual keywords cleanly without price/city/filler noise
    residual_chars = list(text)
    for start, end in consumed_spans:
        for idx in range(start, min(end, len(residual_chars))):
            residual_chars[idx] = " "
    residual_text = "".join(residual_chars)
    raw_tokens = re.findall(r"[a-z0-9-]+", residual_text)

    # Keep tokens not purely filler, avoiding dropping brand/item nouns
    kept_tokens = [
        tok
        for tok in raw_tokens
        if len(tok) >= 2 and tok not in FILLER_TOKENS
    ]
    # Remove single token if it equals exact detected category slug words and other structured filters were extracted
    if category and kept_tokens:
        cat_words = set(category.split("-"))
        without_cat = [tok for tok in kept_tokens if tok not in cat_words]
        if without_cat:
            kept_tokens = without_cat

    cleaned_q = " ".join(kept_tokens).strip()
    is_nl = bool(min_price or max_price or condition or city or category or sort != "relevance")
    if not is_nl:
        cleaned_q = original

    return {
        "originalQuery": original,
        "filters": {
            "q": cleaned_q,
            "category": category,
            "condition": condition,
            "city": city,
            "minPrice": min_price,
            "maxPrice": max_price,
            "sort": sort,
        },
        "summary": summary,
        "isNaturalLanguage": is_nl,
    }


VISION_PROMPT_DESCRIPTORS: dict[str, str] = {
    "cricket": "sports equipment photo of a cricket bat, cricket ball, batting pads, wicket gloves, or cricket helmet",
    "football": "sports equipment photo of a football, soccer ball, football cleats, shin guards, or goalkeeper gloves",
    "badminton": "sports equipment photo of a badminton racket, shuttlecock, or badminton bag",
    "tennis": "sports equipment photo of a tennis racket, squash racket, or tennis balls",
    "gym-fitness": "sports equipment photo of gym dumbbells, barbell plates, kettlebell, resistance bands, or fitness bench",
    "basketball": "sports equipment photo of a basketball, basketball hoop, or backboard",
    "cycling": "sports equipment photo of a bicycle, road bike, mountain bike, or cycling helmet",
    "running-footwear": "sports equipment photo of running shoes, athletic sneakers, or training footwear",
    "swimming": "sports equipment photo of swimming goggles, swim fins, kickboard, or swimwear",
    "other-sports": "sports equipment photo of hockey stick, volleyball, table tennis paddle, or boxing gloves",
}


def _classify_via_external_vision(
    image_base64: str,
    categories: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """Call external zero-shot CLIP vision endpoint with descriptive sport prompts when configured."""
    vision_url = (os.getenv("VISION_API_URL") or "").strip()
    if not vision_url or not image_base64:
        return None
    vision_key = (os.getenv("VISION_API_KEY") or "").strip()

    prompt_to_cat: dict[str, dict[str, Any]] = {}
    candidate_prompts: list[str] = []
    for cat in categories:
        slug = str(cat.get("slug") or "").strip().lower()
        if not slug:
            continue
        name = str(cat.get("name") or slug)
        prompt = VISION_PROMPT_DESCRIPTORS.get(
            slug,
            f"sports equipment photo for {name}",
        )
        prompt_to_cat[prompt.lower()] = cat
        prompt_to_cat[name.lower()] = cat
        prompt_to_cat[slug] = cat
        candidate_prompts.append(prompt)

    if not candidate_prompts:
        return None

    try:
        payload = json.dumps(
            {
                "inputs": image_base64,
                "parameters": {"candidate_labels": candidate_prompts},
            }
        ).encode("utf-8")
        headers = {"Content-Type": "application/json"}
        if vision_key:
            headers["Authorization"] = f"Bearer {vision_key}"
        req = urlrequest.Request(vision_url, data=payload, headers=headers, method="POST")
        with urlrequest.urlopen(req, timeout=6.0) as resp:
            if resp.status != 200:
                return None
            parsed = json.loads(resp.read().decode("utf-8"))

        ranked: list[dict[str, Any]] = []
        if isinstance(parsed, list):
            ranked = [item for item in parsed if isinstance(item, dict) and item.get("label")]
        elif isinstance(parsed, dict) and isinstance(parsed.get("labels"), list) and isinstance(parsed.get("scores"), list):
            for lbl, scr in zip(parsed["labels"], parsed["scores"]):
                ranked.append({"label": lbl, "score": scr})

        mapped_ranked: list[dict[str, Any]] = []
        for entry in ranked:
            cat_match = prompt_to_cat.get(str(entry.get("label") or "").strip().lower())
            if cat_match:
                mapped_ranked.append(
                    {
                        "category": cat_match,
                        "score": float(entry.get("score") or 0.0),
                    }
                )
        if mapped_ranked:
            return {
                "category": mapped_ranked[0]["category"],
                "score": mapped_ranked[0]["score"],
                "candidates": mapped_ranked[:3],
            }
    except Exception:
        return None
    return None


def classify_product_image(
    filename: str = "",
    mime_type: str = "",
    width: int = 0,
    height: int = 0,
    dominant_rgb: list[int] | None = None,
    hint_text: str = "",
    categories: list[dict[str, Any]] | None = None,
    image_base64: str = "",
) -> dict[str, Any]:
    """Classify uploaded sports equipment photo into a SportX category with manual-override safety."""
    cats = [
        {
            "_id": str(c.get("_id") or c.get("id") or ""),
            "slug": str(c.get("slug") or "").strip().lower(),
            "name": str(c.get("name") or c.get("slug") or ""),
        }
        for c in (categories or [])
        if c.get("slug")
    ]
    if not cats:
        cats = [
            {"_id": "", "slug": slug, "name": slug.replace("-", " ").title()}
            for slug in CATEGORY_KEYWORDS
        ]

    # Validate optional base64 payload integrity if sent directly
    if image_base64 and not width:
        try:
            raw_bytes = base64.b64decode(image_base64, validate=True)
            if len(raw_bytes) < 16:
                image_base64 = ""
        except Exception:
            image_base64 = ""

    # 1. Try external CLIP / Vision API if explicitly configured
    external = _classify_via_external_vision(image_base64, cats)
    if external and external.get("category"):
        matched = external["category"]
        conf = round(min(0.99, max(0.1, external["score"])), 2)
        alts = [
            {
                "categoryId": cand["category"]["_id"],
                "slug": cand["category"]["slug"],
                "name": cand["category"]["name"],
                "confidence": round(min(0.99, max(0.01, float(cand["score"]))), 2),
            }
            for cand in external.get("candidates", [])
        ]
        return {
            "hasSuggestion": conf >= 0.35,
            "suggestedCategoryId": matched["_id"] if conf >= 0.35 else "",
            "suggestedCategorySlug": matched["slug"] if conf >= 0.35 else "",
            "suggestedCategoryName": matched["name"] if conf >= 0.35 else "",
            "confidence": conf,
            "alternatives": alts[:3],
            "detectedSignals": ["CLIP zero-shot visual recognition"],
            "reason": "Predicted by configured CLIP vision model. Review and switch categories anytime.",
            "provider": "vision-api",
        }

    # 2. Lightweight deterministic visual-palette + aspect + filename/hint fusion
    combined_text = f"{filename} {hint_text}".lower().replace("_", " ").replace("-", " ")
    rgb = dominant_rgb if dominant_rgb and len(dominant_rgb) >= 3 else [128, 128, 128]
    r, g, b = int(rgb[0]), int(rgb[1]), int(rgb[2])
    aspect = (width / height) if (width > 0 and height > 0) else 1.0

    scores: list[tuple[float, dict[str, Any], list[str]]] = []
    for cat in cats:
        slug = cat["slug"]
        keywords = list(CATEGORY_KEYWORDS.get(slug, [])) + [cat["name"].lower(), slug.replace("-", " ")]
        score = 0.08  # Base prior
        reasons: list[str] = []

        kw_hits = sum(1 for kw in keywords if re.search(rf"\b{re.escape(kw.lower())}\b", combined_text))
        if kw_hits > 0:
            score += min(0.68, 0.42 + (kw_hits - 1) * 0.14)
            reasons.append("photo filename & listing keywords")

        # Soft visual cues (aspect ratio + dominant color context)
        if slug == "swimming" and b > r + 20 and b >= g:
            score += 0.22
            reasons.append("pool-blue color profile")
        elif slug in ("football", "cricket") and g > r + 12 and g > b + 12:
            score += 0.18
            reasons.append("pitch/turf green tones")
        elif slug in ("badminton", "tennis", "cricket") and (aspect < 0.78 or aspect > 1.45):
            score += 0.12
            reasons.append("elongated equipment aspect ratio")
        elif slug == "gym-fitness" and abs(r - g) < 18 and abs(g - b) < 18 and r < 110:
            score += 0.15
            reasons.append("metallic/dark gym equipment palette")

        scores.append((min(0.95, score), cat, reasons))

    scores.sort(key=lambda item: (-item[0], item[1]["slug"]))
    top_score, top_cat, top_reasons = scores[0]
    total_top3 = sum(s for s, _, _ in scores[:3]) or 1.0
    confidence = round(min(0.94, top_score / max(total_top3 * 0.65, 1.0)), 2)

    if top_score < 0.25:
        confidence = min(confidence, 0.34)
        reason = "Low visual certainty from photo metadata alone — please verify or choose the sport category manually."
    else:
        reason_text = ", ".join(top_reasons) if top_reasons else "general visual similarity"
        reason = f"Suggested from {reason_text}. Review and override manually if needed."

    alternatives = [
        {
            "categoryId": c["_id"],
            "slug": c["slug"],
            "name": c["name"],
            "confidence": round(min(0.95, s / max(total_top3 * 0.65, 1.0)), 2),
        }
        for s, c, _ in scores[:3]
    ]

    return {
        "hasSuggestion": top_score >= 0.25,
        "suggestedCategoryId": top_cat["_id"] if top_score >= 0.25 else "",
        "suggestedCategorySlug": top_cat["slug"] if top_score >= 0.25 else "",
        "suggestedCategoryName": top_cat["name"] if top_score >= 0.25 else "",
        "confidence": confidence,
        "alternatives": alternatives,
        "detectedSignals": [r.capitalize() for r in top_reasons] if top_reasons else ["General color & ratio check"],
        "reason": reason,
        "provider": "heuristic-vision",
    }
