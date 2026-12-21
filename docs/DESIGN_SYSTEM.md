# In the Bank design system

The application follows the November 29, 2026 guide in `design/` with the December 21 palette update below. This supersedes the older green-and-cream v0.1 skin while retaining its calm botanical character. The app remains vanilla HTML/CSS/JavaScript, with the existing catalog, serving engine and household/private data boundaries.

## Tokens and typography

`design/tokens/design-tokens.css` and `.json` supply the exact palette. Production CSS aliases these tokens rather than sampling colors from screenshots.

| Color | Hex | Role |
| --- | --- | --- |
| Background | `#F5F4F9` | Canvas and neutral surfaces |
| Surface | `#FFFFFF` | Cards, ingredient panel, shopping and dock |
| Ink | `#131313` | Text, line icons and primary actions |
| Pistachio | `#C9DC9B` | Featured dinner, dinner drag preview, brand mark and celebration |
| Soft apricot | `#F9D0AE` | Daily reflection and private check-in |
| Warm blush | `#EEDBD1` | Original painting palette |
| Soft olive | `#8E9867` | Supporting botanical accents and painting palette |
| Periwinkle | `#BEC8F9` | Sleep, To shop, frozen inventory concept and original painting palette |
| Sea glass | `#C9E0DD` | Cookup and positive progress surfaces |
| Butter yellow | `#F3DE8A` | Milestones and notices |
| Dusty coral | `#E29480` | Future storage/freshness concerns and supporting accents |
| Cornflower | `#7DA3D6` | Artwork and supporting accents |

Plus Jakarta Sans is bundled locally with its SIL Open Font License at `design/fonts/OFL.txt`; system sans-serif is the fallback. Titles use medium weights and tight tracking, quantities use tabular numerals and semibold weight, and essential text wraps instead of being truncated. Cards use 28–32px corners; primary controls 20–24px; layout spacing follows the 4/8/12/16/24/32px scale. Ink provides contrast on pastel fills. Do not use soft olive as small text on white.

The logo and install icon use soft olive, pistachio, sea glass and dusty coral, in reading order. Keep line icons visually consistent and provide text for actions; decorative icons are hidden from screen readers. Focus rings, touch-sized controls, safe-area padding and reduced-motion behavior are required. Status must never rely on color alone.

## Surfaces and navigation

Today prioritizes the current plan day’s dinner, the next plan day’s actual lunch, completion, Cookup, groceries and reflection. Its pistachio meal card, sea-glass prep shortcut, white grocery shortcut and soft apricot check-in card use real planner state. The floating dock is Today / Plan / Cook / Shop / Bank. Today ends with the full **Bank Day N** action; its brief confetti celebration respects reduced motion. The shopping card exposes a shared Done toggle, with To shop / Ordered / Done controls in Shop. Bank starts with the current-phase card above its mosaic. Recipes and Weekly Cookup share the Cook destination. Plan uses numbered day navigation, meal exceptions, portions and neutral cards. Its four weeks advance with household completion rather than calendar dates. Shared grocery lists remain compact and white. Following the user's cooking UI review, Today uses a compact plan-day label, no large greeting, and a quiet daily habit quote below the interactive controls and before Bank Day.

Following the user's November 29 corrections and approved Matching panels mockup, Cook mode lets its title and controls scroll away. Instructions use the remaining screen beside a sticky ingredient rail, approximately 34/66 on phones and 30/70 on wider screens. Ingredient names/quantities use 13–14px type on compact white tiles in their original order. Ingredient rows have no independent checkboxes. The narrow-screen and optional drawer use the approved Ingredients above layout: a collapsible two-column ingredient grid above full-width instructions, with component links spanning the grid.

Plan dinner dragging uses a translucent pistachio recipe preview with a soft shadow, a compact origin-day label, the full recipe title and its variation. It follows the pointer above the finger and stays within the screen. The original row remains as a faded neutral placeholder so the layout does not jump. The sea-glass destination outline and separate status text stay visible. The preview has no animation or extra focus targets; a tap still opens the destination picker.

Dinner rows keep a 16px horizontal inset for both text and the Move handle, including the framed source placeholder and drop target. Use the same inset before and during dragging so showing a frame does not shift the contents.

The selected unfinished step and its corresponding ingredients/components use the same sea-glass background, with no left stripe or selection outline. A Selected label and distinct completion checkbox make the state explicit. Completed steps use muted grey (`#E9E7ED`), secondary ink and a Done label, without strikethrough. Completing a step clears its selection and ingredient highlights. Selecting a completed step reveals its undo checkbox while keeping it grey. Component navigation preserves parent selection, checklist and pane positions. Checkmarks are a device-local cooking aid, not stock consumption.

## Painting mosaic

The user's requested departure from the static guide is implemented as a bank of real public-domain paintings. One of 26 tiles is revealed for each specific privately banked plan day, using the same 4/5/4/5/4/4 row geometry at every completion level. Undoing a date hides that tile only. Shared completed plan days and private banked days remain separate; no calendar deadline or streak reset removes earlier work. Original date-key identifiers and tile regions remain unchanged for existing progress.

The painting chooser preserves earned tiles and stores only the artwork preference on this device. Paintings keep their original colors, with a small crop to fill the mosaic. Visible credits link to the museum record. See `ARTWORK.md` and `artwork-provenance.json` for sources, rights checks and the two-color selection criterion.

Private check-ins start with narrow icon/label tiles in four phone columns or six wider-screen columns, without plus/minus ornaments. Small badges show saved values. Only the currently edited category shows a full-width slider beneath the grid. Choosing another replaces it, while saved scores remain on the tiles. Returning to a plan day starts compact; an explicit second tap collapses the active field. Selected Mood uses `#FCE8D7`, a lighter tint of soft apricot, to remain visible against the reflection surface. Expanded scales retain neutral unlogged tracks, visible value/endpoint labels, keyboard access and optional quick-note pills. Cravings retain their original None/Mild/Moderate/Strong values. Text entry is available behind “Add your own note”; preset context does not preselect observations. The experiments UI is removed while its saved private records are preserved.

## Scope boundaries

The guide's inventory batches, freshness dates, time-saved estimates and prep-aware instructions are conceptual AC-11/v0.4 work. This release does not show fictional inventory or infer readiness from a checked prep task. Household synchronization is described in `AUTHENTICATION.md`. Component links open actual recipes. Completing a cooking checklist never deducts ingredients or prepared stock.

The third-party image in the supplied kit's `private-reference/` was not copied into this checkout. The build publishes only reviewed font/token/icon assets and the verified museum paintings; the remaining design kit is reference documentation.
