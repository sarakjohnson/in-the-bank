# In the Bank interaction patterns

## Today and planning

Today opens the household’s first unfinished plan day. Calendar time never advances it. **Bank Day N** is available at the bottom of Today, in Plan, and in Bank; it saves shared completion, banks the caller’s own private tile, and opens the next unfinished day. The final day opens a completion summary with access to all recipes. Plan allows previewing every day, but completion is limited to the current unfinished day. Undo on any completed day reopens it without erasing later completions, meals, groceries, prep or private records.

Navigation uses Day 1–26 and four plan weeks (8/7/7/4 days), without fixed dates or weekday deadlines. Current-day dinner, next-plan-day lunch, Cookup and shopping follow that sequence. Week 1 stays current until all eight days are completed. Swaps, variations, quantities, purchased checks and prep remain attached to their original slots. Leftovers still link adjacent plan days and are purchased once. Numbered day labels also appear in copied weeks and private check-ins.

Shared completion arrives through the existing household sync and revision/conflict handling. Remote changes update Today and an actively viewed current Plan day; they preserve a separately browsed week or private check-in. Banking a day moves keyboard focus to the new heading and releases a short, nonblocking confetti burst. Reduced-motion users receive the text confirmation without animation. Merely viewing recipes, checking cooking steps, changing dates or banking a private tile never completes a shared day.

The landing page has a compact date label and puts its interactive cards first. The large greeting and fixed inspirational tagline are removed. An attributed habit quote appears below the controls, rotates by local calendar day across 30 entries and remains stable through reloads and navigation that day. Local midnight and returning from the background refresh it. The bank works offline; following its source links needs a connection. Quote rotation remains independent of meal-plan progress. See `QUOTES.md`.

## Cook mode

The Cook dock destination has Recipes and Weekly Cookup sections. Cooking instructions open in a rounded dialog. The recipe title, yield/copy controls and variation selector scroll away with the recipe page. Only a compact back/close bar stays available. The approved Matching panels layout keeps the ingredient rail beside the current instructions; the rail may scroll independently. At 360px and below, ingredients become an expandable drawer. The explicit drawer toggle is also available on larger screens for increased text or reading space. The approved Ingredients above drawer layout opens a two-column ingredient grid above full-width steps. Component links span both columns. Selecting drawer mode opens it; closing and reopening the recipe retains its open/closed state. This November 29 user correction supersedes the guide’s fixed metadata and short reading panes.

Tap an unfinished step to select it, fill both the step and its listed ingredients/components with the same sea-glass green, and reveal its **Step complete** checkbox. Selection has a text label and no border stripe or outline. Tapping the selected step outside the checkbox deselects it without changing completion. Only the separate checkbox completes/undoes a step. Completion turns the step grey with a Done label and clears its selection/highlights; the directions remain readable without strikethrough. Tap a completed step to reveal its checked checkbox, then uncheck to resume it. Selecting another unfinished step moves the highlight. The selector is a keyboard-operable toggle with a pressed state; the checkbox is separately labeled, and matching ingredients have accessible step labels. The same highlights appear in the drawer. Selection alone never consumes stock.

Ingredient text is compact (13–14px). Ingredient tiles retain their original recipe order regardless of selection and have no independent checklist controls. Each recipe carries explicit `stepIngredients` references: ingredient indices follow protein replacements, and component IDs highlight their own recipe links. No keyword guessing drives the highlights. Long single-paragraph recipes are separated into their existing actions without changing their wording, quantities, temperatures or attribution.

Checklist flags, selected step and both scroll positions persist in the account-scoped device UI store, keyed by recipe, variation and cooking yield. An earlier completed single-paragraph recipe upgrades to all of its new actions completed. Different yields/variations retain their own checklists. Component navigation restores the parent selection/checks/positions. Library-only variation previews do not save household/wellness data. These are preparation aids, not inventory reservations or consumption records. Clipboard exports retain directions, authors, links and adaptation notes.

Cookbook meals open with household portions: dinner plus reserved lunch servings for dinner recipes, breakfast servings for breakfast, and at least one lunch serving for lunch recipes. Components opened directly retain their base batch yield; components opened from a parent scale to its demand. Today and Plan use scheduled portions, reserving lunch only when the following lunch uses leftovers. Manual cooking adjustments are previews; household settings control shopping.

## Banking and artwork

Each mosaic button corresponds to its original plan slot and exposes a numbered day/completion label plus a pressed state. Tiles retain their existing date-key identifiers and artwork regions, preserving nonconsecutive legacy progress. Current and completed household days can be banked; previously banked tiles remain undoable. Tapping a mosaic tile changes only the caller’s private record and never advances or rewinds the shared plan. The full **Bank Day N** button consistently completes the shared current day and banks the caller’s private tile. Undoing shared completion leaves existing private tiles intact. Counts distinguish the household’s completed meal days from the caller’s private bank, with no calendar deadline or elapsed-day count.

The painting library has full text titles/artists, selection states and palette swatches with text alternatives. Changing paintings keeps completion records and persists on this device. Source credit is visible even when no tiles are revealed. Paintings and the local font are included in the offline shell; no museum requests are made by the installed app.

The current-phase card appears first in Bank, above the mosaic and private daily check-in.

## Daily check-in

The check-in starts with seven narrow icon/label categories and saved-value badges, without plus/minus decorations. Four columns on phones and six on wider screens make each tile about half its earlier width while retaining touch-sized targets. Sleep and Digestion use shorter tile labels; their full category names remain on sliders and accessible labels.

Selecting a category opens its full-width slider below the grid. Selecting another replaces the current slider, whether or not it has a score; saved values remain on their category tiles. Returning to Bank or switching plan day starts with only the tiles, preserving scores. A second tap or Escape closes the active slider without changing its score. Enter/Space opens with slider focus; Escape returns focus to the category tile. Expansion alone never records a default value. Selected Mood uses a lighter blush (#F7EDE8) so its tile stays distinct from the surrounding reflection surface.

The expanded native scale supports tapping, dragging and keyboard input: six 1–5 metrics plus None–Strong cravings. Neutral tracks and “Not logged” labels distinguish untouched controls from real values; tapping an untouched midpoint logs it, and Clear restores the missing value. Labels, endpoints, value text and touch-sized controls remain available to assistive technology. Changes save without replacing the range element while dragging.

Preset context pills toggle individual lines in private Notes. All start unselected; choosing one never invents a default observation. Custom notes remain available in a disclosure, and existing custom text is never replaced by a pill. The January experiments section is removed from the UI; existing private experiment records remain intact in storage and private exports.

## Shared shopping status

Each plan week has To shop / Ordered / Done status in Shop and a direct Done toggle on its homepage card. The household shares status through the same validated snapshots, offline queues and revision/conflict rules as its plan. Status is a user-entered tracker; it does not place an order or alter individual purchase checks. Weeks remain independent. Changes to ingredient demand, pantry exclusions or manual groceries flag the list for review and display To shop until explicitly reconfirmed; the earlier saved status remains recoverable. Checking purchased ingredients or prep tasks alone does not reopen the list.

## Sharing and feedback

Household state, private wellness entries and presentation/checklist preferences use separate stores. Household exports include shared plan completion in their explicit whitelist and exclude private check-ins, banked tiles, experiments and UI preferences. Legacy v1 household snapshots remain readable; the first explicit banking action writes v2 with a shared `completed` map. Setting shopping status writes v3 with `completed` and `shopping`, while retaining v1/v2 reading support. Existing private banking is never copied into shared completion. Clipboard actions visibly report “✓ Copied.” Save, connection and worker errors remain visible. Waiting updates show an inline “reload to update” link and preserve stored entries.

## Upcoming inventory patterns

AC-11 will connect component references to actual household batches and usable/reserved quantities. Its ready, partial, frozen and storage-check indicators must change accessible text, ingredient availability and cooking directions together. Until that model exists, checklist completion does not imply prepared inventory, freshness or time saved.
