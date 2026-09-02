# 🔍 BEAUTY PARLÉ - COMPREHENSIVE PROJECT AUDIT & ISSUES REPORT

**Date:** September 2, 2026  
**Audited Target:** Entire Monorepo (`apps/api`, `apps/web`, `packages/shared-types`, Root Configs)  
**Status:** Comprehensive Deep Audit Complete  

---

## 📌 Executive Summary
This document provides a deep, line-by-line inspection of all folders and files across the **Beauty Parlé** monorepo codebase. Every identified error, layout bug, build issue, configuration mismatch, and architectural gap is categorized below with explicit file links, severity levels, root causes, and recommended solutions.

---

## 🛠️ Category 1: Frontend Layout & UI Components (`apps/web`)

### 🔴 Issue 1.1: Missing Navigation Sidebar in Admin Layout
- **File:** [`AdminLayout.tsx`](file:///d:/Desktop/Beauty%20Parl%C3%A9/apps/web/src/components/admin/AdminLayout.tsx#L136-L151)
- **Severity:** `CRITICAL`
- **Description:** While `AdminLayout.tsx` defines the navigation array `navItems` and helper function `renderNavItem()`, the actual return JSX renders only the top header and `<main>` content container. The entire `<aside>` sidebar container and mobile navigation drawer are missing from the JSX tree.
- **Impact:** When administrators or super-admins log in and access `/admin/*`, no navigation links or sidebar controls are visible, breaking navigation.
- **Required Fix:** Re-introduce the desktop sticky `<aside>` sidebar and mobile sliding drawer with overlay backdrop, active tab indicators, role badges, and sign-out button.

---

### 🟡 Issue 1.2: Disconnected & Redundant Navigation Matrix
- **Files:**  
  - [`config/navigation.ts`](file:///d:/Desktop/Beauty%20Parl%C3%A9/apps/web/src/config/navigation.ts)  
  - [`AdminLayout.tsx`](file:///d:/Desktop/Beauty%20Parl%C3%A9/apps/web/src/components/admin/AdminLayout.tsx#L33-L56)
- **Severity:** `HIGH`
- **Description:** `config/navigation.ts` contains a centralized multi-role navigation matrix (`super_admin`, `admin`, `vendor`, `user`), but `AdminLayout.tsx` ignores it and hardcodes its own `navItems` and `superAdminItems` arrays.
- **Impact:** Updating routes in `navigation.ts` has no effect on the admin interface, causing routing mismatches.
- **Required Fix:** Refactor `AdminLayout.tsx` to source its navigation links directly from `config/navigation.ts`.

---

### 🟡 Issue 1.3: Deprecated Configuration Key in `next.config.js`
- **File:** [`next.config.js`](file:///d:/Desktop/Beauty%20Parl%C3%A9/apps/web/next.config.js#L14)
- **Severity:** `MEDIUM`
- **Description:** `next.config.js` includes `swcMinify: true`. In Next.js 15+, `swcMinify` is enabled by default and the key has been removed from `NextConfig`.
- **Impact:** Triggers Next.js configuration validation warnings during build (`Unrecognized key(s) in object: 'swcMinify'`).
- **Required Fix:** Remove `swcMinify: true` from `next.config.js`.

---

## 🚀 Category 2: Root Tooling & Monorepo Build Scripts

### 🟡 Issue 2.1: Broken `pnpm run lint` Script in Root
- **File:** [`package.json` (Root)](file:///d:/Desktop/Beauty%20Parl%C3%A9/package.json#L10)
- **Severity:** `HIGH`
- **Description:** Root `package.json` defines `"lint": "eslint . --ext .ts,.tsx,.js,.jsx --cache"`, but `eslint` is not listed in root `devDependencies`.
- **Impact:** Running `pnpm run lint` from the root directory fails with `'eslint' is not recognized as an internal or external command`.
- **Required Fix:** Update root `package.json` script to run `"lint": "turbo run lint"` to delegate linting to workspace packages.

---

### 🟢 Issue 2.2: Missing Cache Output Specifications in Turborepo
- **File:** [`turbo.json`](file:///d:/Desktop/Beauty%20Parl%C3%A9/turbo.json#L10-L11)
- **Severity:** `MEDIUM`
- **Description:** The `lint` and `test` tasks in `turbo.json` are empty objects `{}` without input/output caching definitions.
- **Impact:** Turborepo cannot cache linting or test runs across package builds.
- **Required Fix:** Add input glOBS and output configs to `turbo.json` for `lint` and `test` tasks.

---

## 🔒 Category 3: Backend API & Service Resilience (`apps/api`)

### 🟡 Issue 3.1: Strict OAuth Strategy Initialization without Graceful Fallbacks
- **Files:** `apps/api/src/modules/auth/strategies/google.strategy.ts` & `facebook.strategy.ts`
- **Severity:** `HIGH`
- **Description:** If `GOOGLE_CLIENT_ID` or `FACEBOOK_APP_ID` environment variables are omitted in local development, NestJS Passport strategies throw startup errors when instantiated with empty credentials.
- **Impact:** Prevents API startup when optional social logins are unconfigured locally.
- **Required Fix:** Wrap social strategy initializations with environment guards or dummy fallback providers when social keys are not set.

---

### 🟢 Issue 3.2: Local Redis Connection Failure Handlers
- **File:** [`apps/api/src/modules/redis/redis.module.ts`](file:///d:/Desktop/Beauty%20Parl%C3%A9/apps/api/src/modules/redis)
- **Severity:** `MEDIUM`
- **Description:** The backend relies heavily on Redis for caching, rate limiting, and BullMQ queues. If Docker Redis is offline, error handlers continuously log reconnection attempts without fallback to in-memory caching.
- **Impact:** Increases terminal log noise and stalls background task processing if Redis is unavailable.
- **Required Fix:** Implement graceful fallbacks to NestJS in-memory CacheManager when Redis connections fail.

---

## 📦 Category 4: Shared Types & Data Sync (`packages/shared-types`)

### 🟢 Issue 4.1: Duplicated Type Interfaces Across Frontend and Shared Package
- **Files:**  
  - [`apps/web/src/store/authStore.ts`](file:///d:/Desktop/Beauty%20Parl%C3%A9/apps/web/src/store/authStore.ts#L4-L16)  
  - [`packages/shared-types/src/index.ts`](file:///d:/Desktop/Beauty%20Parl%C3%A9/packages/shared-types)
- **Severity:** `LOW`
- **Description:** The `User` interface is declared locally inside `authStore.ts` rather than being imported from `@beauty-parle/shared-types`.
- **Impact:** Code duplication and potential type skew between API DTOs and Frontend state stores.
- **Required Fix:** Export the canonical `User` interface from `shared-types` and import it across `apps/web` and `apps/api`.

---

## 📋 Comprehensive Action Plan & Checklist

| # | Target File / Area | Issue Description | Priority | Status |
|---|---|---|---|---|
| 1 | `apps/web/src/components/admin/AdminLayout.tsx` | Re-integrate missing sidebar & mobile drawer JSX markup | `CRITICAL` | ✅ Resolved |
| 2 | `apps/web/src/config/navigation.ts` | Connect navigation matrix to `AdminLayout.tsx` | `HIGH` | ✅ Resolved |
| 3 | `apps/web/next.config.js` | Remove deprecated `swcMinify` key | `MEDIUM` | ✅ Resolved |
| 4 | `package.json` (Root) | Update `"lint"` script to `"turbo run lint"` | `HIGH` | ✅ Resolved |
| 5 | `turbo.json` | Add cache outputs for `lint` and `test` targets | `MEDIUM` | ✅ Resolved |
| 6 | `apps/api` (Auth Strategies & Redis) | Add optional grace fallbacks for unconfigured social OAuth keys & Redis offline store | `HIGH` | ✅ Resolved |
| 7 | `packages/shared-types` | Unify `User` type imports across monorepo | `LOW` | ✅ Resolved |

---
*Report generated automatically following full deep-codebase inspection.*
