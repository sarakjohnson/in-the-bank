# In the Bank — design mockups & palette

Recreated November 29, 2026 from the **Pescatarian Meal Plan** design discussion. Open `index.html` for the local gallery or `overview.png` for a six-screen contact sheet.

These are **conceptual, static mockups** with synthetic meals, quantities, batch records and progress. Buttons, scrolling, inventory, wake lock, timers and synchronization are proposed interactions, not functioning features in these images. This export does not change the existing PWA or its botanical styling. The repository's written requirements and release scope remain authoritative for implementation.

**Private reference:** the ZIP contains the original third-party inspiration image only in `private-reference/inspiration-original.png`. Ownership and redistribution permission are unknown. Keep that folder private and **do not commit it to a public repository or publish it without permission**. The enclosed `.gitignore` excludes it when the extracted kit is placed in a Git repository. The gallery and all recreated mockups use original vector artwork and do not embed the inspiration image.

## What's included

| Files | Concept |
| --- | --- |
| `mockups/01-today-dashboard.*` | Program day, editorial greeting, periwinkle dinner card, tomorrow's leftover lunch, sea-glass Weekly Cookup, white shopping card, blush reflection and floating five-tab dock. |
| `mockups/02-cook-mode-split-screen.*` | Persistent ingredients at left and a separate instruction area at right, approximately 38/62 on mobile. The current component is highlighted in both panes. |
| `mockups/03-cook-mode-ingredient-drawer.*` | 320px-wide fallback showing a rounded ingredient drawer for narrow screens or increased text size. |
| `mockups/04-prep-not-prepared.*` through `08-prep-storage-check.*` | The same ½-cup Sunshine Sauce step in all five preparation states. Icons, labels, availability, instructions and example time savings change together. |
| `mockups/09-ready-to-cook-inventory.*` | Prepared component batches, reservations, partial availability, frozen stock and flagged storage. |
| `mockups/10-ready-to-cook-batch-details.*` | Actual yield, remaining/free/reserved/consumed quantities, batch identity, storage/date/member metadata, dependent meal, adjustments and explicit consumption confirmation. |
| `mockups/11-bank-mosaic-progress.*` | Nine banked days, 12 elapsed days and 26 independently revealable tiles. Unbanked days remain neutral. |
| `mockups/12-bank-mosaic-complete.*` | The same original geometric landscape revealed across all 26 tiles, with banked and elapsed counts kept separate. |
| `mockups/13-progress-vault-alternative.*` | A cumulative deposit for each banked day. |
| `mockups/14-progress-finish-line-alternative.*` | A cumulative path to a flag; pauses never remove earned distance. |
| `components/prep-status-variants.*` | A side-by-side reference to the five icon/text/instruction states. |
| `palette/palette-swatch-sheet.*` | All ten exact color tokens, typography and shape guidance. |
| `tokens/design-tokens.css`, `tokens/design-tokens.json` | Centralized values, proposed ranges, status roles and documented reconstruction decisions. |
| `fonts/` | Plus Jakarta Sans variable font and its required SIL Open Font License. |
| `tools/`, `verification/` | Reproducible vector generation, PNG rendering and output checks. |

Each `.*` entry above includes an editable **SVG** and a **PNG at 2×**. Thirteen phone screens use a 390 × 844 logical canvas (780 × 1688 PNG); the drawer uses 320 × 844 (640 × 1688 PNG). The status sheet is 1080 × 760 and palette sheet 1080 × 960, also rendered at 2×. SVG text remains editable. The font is embedded in every SVG for offline browser fidelity; install the bundled font if an illustration editor ignores embedded web fonts.

## Exact proposed palette

The values below come from the consolidated design specification in the conversation, without resampling or adjustment.

| Token | Hex | Intended role |
| --- | --- | --- |
| Background | `#F5F4F9` | App canvas and neutral preparation state |
| Surface | `#FFFFFF` | Cards, shopping and floating navigation |
| Ink | `#131313` | Text, monochrome line icons and primary actions |
| Warm blush | `#EEDBD1` | Reflection |
| Soft olive | `#8E9867` | Mosaic and cumulative path |
| Periwinkle | `#BEC8F9` | Recipe cards |
| Sea glass | `#C9E0DD` | Ready inventory and prep |
| Butter yellow | `#F3DE8A` | Partial availability and milestones |
| Dusty coral | `#E29480` | Storage or freshness concern |
| Cornflower | `#7DA3D6` | Artwork and supporting accents |

Use ink text on light colors and white text on ink actions. The included contrast report checks these foreground/background pairs; it is not a claim of full WCAG compliance. Status always needs an icon and accessible text, independent of its fill. Soft olive on white should not be used as small body text.

Typography is **Plus Jakarta Sans**, with system sans-serif fallback: display 36–40px, medium with tight tracking; page titles 28–32px; body 15–16px; captions 12–13px; ingredient quantities semibold with tabular numerals. Card radii are 28–32px, button radii 20–24px, and spacing is 4/8/12/16/24/32px. Compact labels in the fixed-size mockups sometimes use smaller type; production layouts must reflow rather than shrink essential text. Avoid heavy shadows, gratuitous gradients and excessive borders.

## Interaction patterns to preserve

- **Today:** use warm, optimistic editorial hierarchy. Prioritize program day, dinner, leftover lunch, Cookup, shopping and reflection. Keep the floating dock in the order Today / Plan / Cook / Shop / Bank.
- **Cook Mode:** pin ingredient quantities and units at left while the right pane scrolls independently. Use approximately 38/62 on phones and 35/65 on tablets. Preserve step completion and scroll position; offer a drawer at narrow widths or enlarged text sizes. Highlight current ingredients, mark ingredients and steps complete, expand component recipes without losing place, scale servings, select variations, copy attributed recipes, offer inline timers and wake lock where supported. The screenshots show the layout, not working scroll behavior or persistence.
- **Prep awareness:** neutral + cooking pot means not prepared; sea glass + package-check means ready; butter yellow + package-minus means partial; snowflake + text means frozen; dusty coral + clock-alert means check storage. Show availability and adapt the instruction itself. The frozen state's periwinkle surface is a reconstruction choice; the source specified its icon and text, not a required fill.
- **Inventory:** distinguish physical remaining stock from free stock and reservations. For SS-02, 1 cup prepared = ¾ cup remaining + ¼ cup consumed; ¾ cup remaining = ¼ cup free + ½ cup reserved for the displayed meal. Cook Mode can use that meal's reserved ½ cup. These are synthetic values, not a stock ledger. Frozen or flagged quantities are not automatically usable. Deduct only after confirmed consumption; opening a recipe never consumes anything. Support multiple batches, adjustment, freeze/thaw, discard and replenishment.
- **Cookup and shopping:** consolidate repeated component demand, subtract usable allocated inventory, scale only the shortfall, show dependent meals and carry usable batches across weeks. Shopping should omit raw ingredients already covered by prepared stock and include replenishment. Shared inventory is a future authorized-household feature, not an implemented sync claim.
- **Bank:** reveal one tile per banked day. Keep elapsed days separate, missed days neutral and earned artwork intact. The partial and complete screenshots use identical tile geometry. No punitive streak resets. Future programs can collect new artwork.
- **Motion:** gently reveal tiles, subtly transition steps, visibly confirm clipboard copying with a checkmark and “Copied,” and make milestone celebrations optional. Respect reduced-motion preferences.
- **Supporting patterns:** neutral calendar cards with pastel cuisine markers, sea-glass checkable prep rows, white compact grocery lists, blush reflection cards, butter-yellow milestones, rounded slide-up drawers and simple line-art empty states.

## Provenance and reconstruction boundaries

Source conversation: [Pescatarian Meal Plan](chatgpt-conversation://6b0c7adf-45e0-83e8-bad0-a39e4f9da2d4).

The design-direction message is `30805afe-d299-4481-8e75-704b2af1e991`; the prep-aware proposal is `3df84424-656d-4d3c-9424-1da5bbb798ab`; the consolidated specification is `78047b70-3771-48be-8631-d6232b1b192c`. Only design-relevant decisions were carried over; the full conversation is not included.

The original interactive prototypes were not exported assets. These SVGs are newly drawn reconstructions of the written proposals, not pixel-identical captures. Exact screen spacing, illustration geometry, the vault artwork, final mosaic landscape, frozen fill, and numeric tracking values were not finalized in the source and are clearly reconstruction choices. JSON retains proposed ranges and separately records the chosen defaults. The finish-line illustration uses 9/26 of its path length, and the vault contains nine filled deposits out of 26.

The recipe demonstration preserves the conversation's illustrative **14 oz tofu / 1 medium squash / ½ cup Sunshine Sauce / 1 lime**, consistently across status variants. It is a partial sample ingredient panel, not a complete executable recipe. The live catalog's recipe differs; this kit does not change its quantities, units, ingredient state or servings. “3 variations” and time-saved values are illustrative UI content. Dates and use-by values are fictional examples, not validated storage guidance. No health, grocery purchase, household sync or device installation is represented as performed.

Recipe inspiration remains attributed to **Melissa Joulwan / Well Fed**. The original source link is embedded in Cook Mode SVGs: [Paleo Pad Thai](https://meljoulwan.com/2011/05/08/paleo-pad-thai/). Sunshine Sauce inspiration: [Sunshine Sauce](https://meljoulwan.com/2009/07/21/sunshine-sauce/). These existing project source URLs have not been reverified as current pages. Displayed directions are short original illustrative summaries, not copied cookbook directions. Any implemented cooking or clipboard export must retain author, original URL and adaptation notes.

Plus Jakarta Sans is distributed under SIL OFL 1.1. The unmodified font and license were obtained from the [Google Fonts family directory](https://github.com/google/fonts/tree/main/ofl/plusjakartasans); retain `fonts/OFL.txt` with redistributed font copies. The inspiration image has separate, unknown rights and is not covered by the font license or this kit's original artwork.

## Review and use

1. Unzip privately and open `index.html` or an individual PNG/SVG. All gallery visuals work offline and make no network requests.
2. For public design documentation, copy only the recreated mockups, palette, tokens and appropriate font/license files. Exclude `private-reference/`; do not upload this whole ZIP as a website artifact.
3. If adopted into project canon, place the reviewed assets under `docs/design/` and reconcile the guidance into `docs/DESIGN_SYSTEM.md` and `docs/UX_PATTERNS.md`. This task delivers the reviewable kit and does not rewrite repository governance or implement the proposed redesign.

Regeneration uses Python's standard library plus Node/Playwright for raster rendering. From an environment where Playwright and Chromium are installed, run `python3 tools/generate.py`, then `node tools/render.cjs`, then `python3 tools/verify.py`. If Playwright is installed elsewhere, set `ITB_PLAYWRIGHT` to the module's absolute path. The generator never reads the private inspiration image.

See `verification/README.md` and the machine-readable reports for checked output dimensions, font loading, text bounds, mosaic counts, PNG integrity, color/token parity and contrast. Static image review cannot establish keyboard behavior, touch targets, screen-reader semantics, Dynamic Type reflow, independent scrolling or physical-iPhone installation. Those remain implementation validation tasks.
