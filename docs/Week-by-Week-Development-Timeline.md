# SportX Week-by-Week Development Timeline

**Plan type:** Proposed 12-week delivery baseline  
**Scope:** Responsive web marketplace v1  
**Calendar dates:** Relative weeks; assign start and finish dates after approval

This is a forward-looking schedule for a web-only v1. It is not a record of work already completed, and it does not infer completion from the current repository. The existing branded development plan proposes 12 weeks, while the technical specification proposes 14 weeks and includes deferred Android/AI scope. This document recommends a single 12-week web v1 baseline; the earlier PDFs remain historical references. It assumes one full-time developer, one project manager, timely product decisions, and access to an isolated test database and deployment environment.

## Scope boundary

The schedule covers the implemented marketplace direction: buyer/seller accounts, listings and image handling, catalog search, wishlist, messaging, cash-arrangement orders, reviews, moderation, administration, QA, deployment readiness, and handover documentation.

Android delivery, AI recommendations, AI image classification, natural-language search, used-item price estimation, online payment processing, and third-party notification delivery are outside this v1 schedule. The AI service remains health-only. If these items are reactivated, estimate and schedule them as a separate follow-up phase.

## Weekly plan

| Week | Focus | Work items | Exit deliverable / acceptance |
|---:|---|---|---|
| 1 | Scope and project setup | Confirm v1 scope, buyer/seller/admin roles, core user journeys, acceptance criteria, exclusions, risks, repository workflow, and demo/test data policy. | Approved v1 backlog, acceptance checklist, working repository and local setup. |
| 2 | Architecture and data design | Confirm web/API/database boundaries, environment configuration, security baseline, category and listing fields, order states, API contracts, and media-storage approach. | Reviewed architecture, schema/API notes, environment setup, and security decisions. |
| 3 | Accounts and access control | Implement registration, login, profile, JWT sessions, password hashing, session revocation, role checks, and account-status handling. | Buyer and seller can authenticate; protected routes enforce identity and role rules. |
| 4 | Categories, listings, and images | Implement category administration, listing create/edit/status workflows, condition rules, image upload validation, media storage, and seller ownership checks. | Sellers can publish/manage listings with validated photos; public category/listing reads work. |
| 5 | Marketplace discovery | Implement responsive catalog, keyword search, sport/condition/price/location filters, sorting, pagination, empty/loading/error states, and product image cards. | Buyers can find and compare listings; search/filter acceptance cases pass on the web client and API. |
| 6 | Listing details and wishlist | Complete product detail view/gallery, seller information, save/unsave behavior, wishlist page, and sign-in prompts for protected actions. | Buyer can inspect listings, save items, and revisit saved listings. |
| 7 | Buyer-seller messaging | Implement product-linked conversations, message history, participant access checks, unread indicators, and conversation navigation from a listing. | Buyer and seller can communicate in a listing context; unrelated users cannot read the thread. |
| 8 | Orders and reviews | Implement order submission, recipient/handover details, meetup cash and COD recording, atomic stock reservation, status transitions/cancellation, order history, and eligible post-order reviews. | Order lifecycle is traceable; stock is reserved/restored correctly; reviews require an eligible completed order. |
| 9 | Seller and admin operations | Complete seller hub/storefront, user/category management, reports, listing moderation, platform overview/analytics, and trust/safety guidance. | Admin actions are role-protected; seller and report workflows are usable end to end. |
| 10 | Integration and quality review | Run API and UI regression suites, verify cross-role workflows, responsive layouts, keyboard/accessibility basics, error handling, and upload/order edge cases. Fix release-blocking defects. | QA evidence and resolved critical/high-severity defects; documented known limitations. |
| 11 | Deployment readiness | Prepare staging/production configuration, CORS/API URLs, persistent media storage, database backup and restore checks, monitoring/health checks, operational access, and a bounded performance review. | Deployment runbook, validated configuration, backup/recovery evidence, and release candidate. |
| 12 | User acceptance and handover | Conduct buyer/seller/admin acceptance walkthrough, close agreed release blockers, finalize technical/API/operations documents, prepare demo data/screenshots, and record deferred scope. | Approved v1 acceptance record, release/handover package, and prioritized post-v1 backlog. |

## Milestones

| Target | Milestone | Required evidence |
|---|---|---|
| End of Week 2 | Scope and architecture approved | Signed-off scope, architecture, data/API contracts, environment and security decisions |
| End of Week 4 | Marketplace foundation complete | Working authentication, categories, listing management, and image upload |
| End of Week 6 | Buyer discovery complete | Search/filter catalog, product details, and wishlist workflows |
| End of Week 8 | Transaction workflows complete | Messaging, order lifecycle, stock controls, and reviews |
| End of Week 10 | Feature and QA gate | Cross-role regression results, responsive acceptance, and defect status |
| End of Week 11 | Release candidate ready | Deployment configuration, storage/backup review, monitoring, and recovery evidence |
| End of Week 12 | Web v1 handover | Acceptance record, release notes, current documentation, and post-v1 backlog |

## Dependencies and schedule controls

- Product decisions and acceptance criteria are agreed before the relevant implementation week begins.
- A disposable test database and dedicated test accounts are available. Do not use shared demo/production data for write-flow tests; orders reserve inventory.
- Hosting, domain, database, media-storage, and monitoring credentials are provisioned through approved secret storage before Week 11.
- Media storage is selected and verified for persistence and backup before production release.
- Scope changes are logged with impact on work, acceptance criteria, dependencies, and delivery date before being added to the committed schedule.
- Each week ends with a short demonstration, acceptance review, risk/dependency update, and next-week commitment.

## Deferred post-v1 work

Candidate follow-up tracks require separate estimates and data/dependency review:

1. Android client using the existing API contracts.
2. AI recommendation, image classification, and used-item pricing services; natural-language search if separately prioritized.
3. Online payment gateway, if approved and supported in the target region.
4. Email/SMS/push notifications and additional operational tooling.

These are not included in the 12-week v1 exit criteria above.
