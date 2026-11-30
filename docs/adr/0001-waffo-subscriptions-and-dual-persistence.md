---
status: accepted
---

# Waffo `subscriptions` as Sole Payment Source of Truth & Staged Persistence Consolidation

This repository started from the MkSaaS template, which ships a multi-provider `src/payment/` stack (`payment` table via Drizzle) alongside BRAWLVERSE's own Waffo integration (`src/lib/brawlverse/waffo.ts`, `/api/subscription`, `/api/webhooks` → `subscriptions` table via raw SQL). We designate **BRAWLVERSE's Waffo `subscriptions` flow** as the sole monetization source of truth and mark MkSaaS's `src/payment/` as deprecated legacy code; we keep the raw-SQL `brawlverse` / `arena` tables separate from Drizzle in the short term until core Arena and identity test coverage is in place, avoiding a risky schema rewrite during active Season 1 iteration.
