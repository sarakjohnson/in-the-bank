# In the Bank interaction patterns

## Today and planning

Today opens by default and resets its selected day/week to the current program day when revisited. The dinner and tomorrow-lunch card uses the serving and leftover engine. Cookup and shopping shortcuts show actual totals for that week. Daily reflection opens the private check-in section. The separate Plan view retains all 26 days, four display weeks, meal swapping, variation selection and independent household portions.

The landing page has a compact date label and puts its interactive cards first. The large greeting and fixed inspirational tagline are removed. An attributed habit quote appears below the controls, rotates by local calendar day across 30 entries and remains stable through reloads and navigation that day. Local midnight and returning from the background refresh it. The bank works offline; following its source links needs a connection. Quote rotation remains independent of meal-plan progress. See `QUOTES.md`.

## Cook mode

The Cook dock destination has Recipes and Weekly Cookup sections. Cooking instructions open in a rounded dialog. The recipe title, yield/copy controls and variation selector scroll away with the recipe page. Only a compact back/close bar stays available. The approved Matching panels layout keeps the ingredient rail beside the current instructions; the rail may scroll independently. At 360px and below, ingredients become an expandable drawer. The explicit drawer toggle is also available on larger screens for increased text or reading space. The approved Ingredients above drawer layout opens a two-column ingredient grid above full-width steps. Component links span both columns. Selecting drawer mode opens it; closing and reopening the recipe retains its open/closed state. This November 29 user correction supersedes the guide’s fixed metadata and short reading panes.

Tap an unfinished step to select it, fill both the step and its listed ingredients/components with the same sea-glass green, and reveal its **Step complete** checkbox. Selection has a text label and no border stripe or outline. Tapping the selected step outside the checkbox deselects it without changing completion. Only the separate checkbox completes/undoes a step. Completion turns the step grey with a Done label and clears its selection/highlights; the directions remain readable without strikethrough. Tap a completed step to reveal its checked checkbox, then uncheck to resume it. Selecting another unfinished step moves the highlight. The selector is a keyboard-operable toggle with a pressed state; the checkbox is separately labeled, and matching ingredients have accessible step labels. The same highlights appear in the drawer. Selection alone never consumes stock.

Ingredient text is compact (13–14px). Ingredient tiles retain their original recipe order regardless of selection and have no independent checklist controls. Each recipe carries explicit `stepIngredients` references: ingredient indices follow protein replacements, and component IDs highlight their own recipe links. No keyword guessing drives the highlights. Long single-paragraph recipes are separated into their existing actions without changing their wording, quantities, temperatures or attribution.

Checklist flags, selected step and both scroll positions persist in the account-scoped device UI store, keyed by recipe, variation and cooking yield. An earlier completed single-paragraph recipe upgrades to all of its new actions completed. Different yields/variations retain their own checklists. Component navigation restores the parent selection/checks/positions. Library-only variation previews do not save household/wellness data. These are preparation aids, not inventory reservations or consumption records. Clipboard exports retain directions, authors, links and adaptation notes.

## Banking and artwork

Each mosaic button corresponds to its own date and exposes a date/completion label plus a pressed state. Future dates retain the existing date lock. A banked date reveals its own region of the chosen painting, including nonconsecutive dates. Undo hides only that date. Counts distinguish completed from elapsed days.

The painting library has full text titles/artists, selection states and palette swatches with text alternatives. Changing paintings keeps completion records and persists on this device. Source credit is visible even when no tiles are revealed. Paintings and the local font are included in the offline shell; no museum requests are made by the installed app.

## Sharing and feedback

Household state, private wellness entries and presentation/checklist preferences use separate stores. Household exports keep their existing whitelist and do not include private check-ins, completion or UI preferences. Clipboard actions visibly report “✓ Copied.” Save, connection and worker errors remain visible. Waiting updates ask for a reload and preserve stored entries.

## Upcoming inventory patterns

AC-11 will connect component references to actual household batches and usable/reserved quantities. Its ready, partial, frozen and storage-check indicators must change accessible text, ingredient availability and cooking directions together. Until that model exists, checklist completion does not imply prepared inventory, freshness or time saved.
