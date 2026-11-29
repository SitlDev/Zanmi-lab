# Zanmi Design Lab

A sandbox for trying new designs and features on the real app before they reach `main`.

## How it works

- Set `NEXT_PUBLIC_DESIGN_LAB=1` on the lab deployment only. Without it, nothing in this file has any effect.
- A floating **🎨 Design Lab** button (bottom-left) switches between the current look and five candidate designs. You can also link straight to one with `?design=<id>` (e.g. `/landing?design=morning-letter`).
- Each design only overrides the existing CSS design tokens (`apps/web/src/app/lab-designs.css`), so every page — landing, chat, pricing, settings, admin — restyles at once. **No copy is changed.**
- With the flag on, the site is set to `noindex` so search engines don't pick up the lab.

## Designs (concept mockups generated in Higgsfield)

| id | Name | Idea | Closest competitor pattern |
|---|---|---|---|
| `midnight-velvet` | 1 · Midnight Velvet | Today's brand, refined: oxblood, rose, gold, Cormorant serif, cinematic portrait hero | Candy AI (visual premium) |
| `morning-letter` | 2 · Morning Letter | Warm cream "journal" — memory shown as notes and dated entries; trust-first | Nomi / Replika (warmth, memory) |
| `signal-glass` | 3 · Signal Glass | Product-led: hero is a live chat + voice call; aurora glass, modern sans | Kindroid / Pi (show the product) |
| `the-roster` | 4 · The Roster | Curated companion gallery; pick a face first, dating-app flow | Kupid / Candy (roster conversion) |
| `phase-journey` | 5 · Phase Journey | Narrative scroll through Zanmi's 4 relationship phases; dusk gradient, bond meter | Unique to Zanmi |

Token swaps are step 1. Once a direction is picked, its layout changes (hero, roster grid, phase timeline, etc.) get built here as lab-only components, then ported to `main`.

## Promoting a design to main

1. Pick the winner; copy its token block from `lab-designs.css` into `globals.css` `:root`.
2. Port any lab-only components that were approved.
3. Remove `DesignLabSwitcher` and `lab-designs.css` from the PR to `main`.

## Concept mockups (Higgsfield, Nov 29 2026)

| Design | Desktop landing | Mobile |
|---|---|---|
| 1 · Midnight Velvet | [view](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152317_134ba1bf-f7d5-4fed-8d2e-5f3314c2f7d3.png) | [chat](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152316_6e14550a-010a-45aa-8f71-00cb89f3f942.png) |
| 2 · Morning Letter | [view](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152419_71f5d0d7-b09c-4caa-840c-a0e3967b1407.png) | [chat](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152317_cf3709cc-ad49-4f27-9429-666df0249193.png) |
| 3 · Signal Glass | [view](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152315_433e063f-80d4-4d1b-aa8f-3fea9cdb3972.png) | [voice call](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152317_8b3b0c3f-4136-4edb-b324-5fefe311e652.png) |
| 4 · The Roster | [view](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152317_0000c315-f86b-4826-9c10-34c5ca1cae74.png) | [profile card](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152315_4bab101e-13da-4450-92f3-2177b1fa5bb3.png) |
| 5 · Phase Journey | [view](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152419_c671b3c7-2f0d-4efc-ac15-7dd20c65ef59.png) | [bond screen](https://d8j0ntlcm91z4.cloudfront.net/user_3EY8NrvXDNk5t1ReiNudzaHg7Ql/hf_20261129_152316_d8f90f6b-f247-49c8-abc7-412f72e6052a.png) |

Mockups use real headline copy; any other text in them is placeholder for layout only.
