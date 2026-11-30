# In the Bank design system

The November 29, 2026 guide in `design/` is now the visual authority for the application. This supersedes the older green-and-cream v0.1 skin while retaining its calm botanical character. The app remains vanilla HTML/CSS/JavaScript, with the existing catalog, serving engine and household/private data boundaries.

## Tokens and typography

`design/tokens/design-tokens.css` and `.json` supply the exact palette. Production CSS aliases these tokens rather than sampling colors from screenshots.

| Color | Hex | Role |
| --- | --- | --- |
| Background | `#F5F4F9` | Canvas and neutral surfaces |
| Surface | `#FFFFFF` | Cards, ingredient panel, shopping and dock |
| Ink | `#131313` | Text, line icons and primary actions |
| Warm blush | `#EEDBD1` | Daily reflection |
| Soft olive | `#8E9867` | Supporting botanical accents and painting palette |
| Periwinkle | `#BEC8F9` | Featured meals and recipe emphasis |
| Sea glass | `#C9E0DD` | Cookup and positive progress surfaces |
| Butter yellow | `#F3DE8A` | Milestones and notices |
| Dusty coral | `#E29480` | Future storage/freshness concerns and supporting accents |
| Cornflower | `#7DA3D6` | Artwork and supporting accents |

Plus Jakarta Sans is bundled locally with its SIL Open Font License at `design/fonts/OFL.txt`; system sans-serif is the fallback. Titles use medium weights and tight tracking, quantities use tabular numerals and semibold weight, and essential text wraps instead of being truncated. Cards use 28–32px corners; primary controls 20–24px; layout spacing follows the 4/8/12/16/24/32px scale. Ink provides contrast on pastel fills. Do not use soft olive as small text on white.

The logo and install icon use the guide's four pastel tiles. Keep line icons visually consistent and provide text for actions; decorative icons are hidden from screen readers. Focus rings, touch-sized controls, safe-area padding and reduced-motion behavior are required. Status must never rely on color alone.

## Surfaces and navigation

Today prioritizes dinner, tomorrow's actual planned lunch, Cookup, groceries and reflection. Its periwinkle meal card, sea-glass prep shortcut, white grocery shortcut and blush check-in card use real planner state. Following the user's correction, it has a compact date label, no large greeting, and a quiet 14px daily habit quotation below the interactive controls. The floating dock is Today / Plan / Cook / Shop / Bank. Recipes and Weekly Cookup share the Cook destination. Plan retains date navigation, meal exceptions, portions and neutral calendar cards. Shared grocery lists remain compact and white.

Following the user's November 29 corrections and approved Matching panels mockup, Cook mode lets its title and controls scroll away. Instructions use the remaining screen beside a sticky ingredient rail, approximately 34/66 on phones and 30/70 on wider screens. Ingredient names/quantities use 13–14px type on compact white tiles in their original order. Ingredient rows have no independent checkboxes. The narrow-screen and optional drawer use the approved Ingredients above layout: a collapsible two-column ingredient grid above full-width instructions, with component links spanning the grid.

The selected unfinished step and its corresponding ingredients/components use the same sea-glass background, with no left stripe or selection outline. A Selected label and distinct completion checkbox make the state explicit. Completed steps use muted grey (`#E9E7ED`), secondary ink and a Done label, without strikethrough. Completing a step clears its selection and ingredient highlights. Selecting a completed step reveals its undo checkbox while keeping it grey. Component navigation preserves parent selection, checklist and pane positions. Checkmarks are a device-local cooking aid, not stock consumption.

## Painting mosaic

The user's requested departure from the static guide is implemented as a bank of real public-domain paintings. One of 26 tiles is revealed for each specific completed date, using the same 4/5/4/5/4/4 row geometry at every completion level. Undoing a date hides that tile only. Elapsed days and banked days remain separate; no streak reset removes earlier work.

The painting chooser preserves earned tiles and stores only the artwork preference on this device. Paintings keep their original colors, with a small crop to fill the mosaic. Visible credits link to the museum record. See `ARTWORK.md` and `artwork-provenance.json` for sources, rights checks and the two-color selection criterion.

## Scope boundaries

The guide's inventory batches, freshness dates, time-saved estimates and prep-aware instructions are conceptual AC-11/v0.4 work. This release does not show fictional inventory or infer readiness from a checked prep task. Household synchronization is described in `AUTHENTICATION.md`. Component links open actual recipes. Completing a cooking checklist never deducts ingredients or prepared stock.

The third-party image in the supplied kit's `private-reference/` was not copied into this checkout. The build publishes only reviewed font/token/icon assets and the verified museum paintings; the remaining design kit is reference documentation.
