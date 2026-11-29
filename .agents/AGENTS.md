# Project-Specific Agent Rules & Guidelines

## 1. Zero-Assumption Debugging & Data Traceability
- **Never Infer Data Coverage from Top-Level Logic**: When validating a fix or feature, never assume underlying dictionary maps, lookup tables, or asset files are complete just because top-level conditional logic evaluates to true. You MUST trace and inspect the authoritative data source end-to-end.
- **Exhaustive Automated Auditing**: When checking assets, DB rows, or key-value mappings, write an automated script or query to audit 100% of items, rather than checking a single sample record.
- **Audit Fallback Branches**: Always inspect and test fallback branches (`if (!anchor)`, `catch`, or `default:`) to ensure fallbacks never produce invalid, degraded, or wrong-gender outputs.
- **Empirical Evidence Required**: Never declare a issue fixed or a system verified until clean, empirical runtime output or database query logs demonstrate 100% success.

## 2. Copy & Branding Preservation
- **Never Change Page Wording Without Explicit Consent**: Never alter marketing headlines, taglines, hero copy, landing page text, login/register page copy, or brand descriptions unless specifically directed and approved by the user.

## 3. Tech Stack Privacy & User-Facing Communication
- **Never Reveal Internal Tech Stack to Users**: Never mention underlying database infrastructure (e.g., PostgreSQL, Neon, Redis, SQLite), cloud providers, or backend framework names in user-facing copy, UI text, diagrams, or explanations. Always use clean, user-friendly terms (e.g. "saved as companion's permanent identity anchor" instead of "saved to PostgreSQL as companion's permanent identity anchor").

## 4. Facebook Ad Storyboard Policy
- **Strict Prohibition on Unprompted Storyboard Modifications**: Do not add, edit, reformat, or modify anything in the Facebook ad storyboards, overlays, or storyboard generation scripts (`scripts/build_facebook_ad*.js`, `assets/facebook_ads*`, etc.) unless the user explicitly instructs you to do so.

