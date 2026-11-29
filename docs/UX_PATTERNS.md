# In the Bank interaction patterns

## Today and planning

Today opens by default and resets its selected day/week to the current program day when revisited. The dinner and tomorrow-lunch card uses the serving and leftover engine. Cookup and shopping shortcuts show actual totals for that week. Daily reflection opens the private check-in section. The separate Plan view retains all 26 days, four display weeks, meal swapping, variation selection and independent household portions.

## Cook mode

The Cook dock destination has Recipes and Weekly Cookup sections. Cooking instructions open in a rounded dialog. The recipe title, yield/copy controls and variation selector scroll away with the recipe page. Only a compact back/close bar stays available. Instructions use the main recipe scroll; the ingredient rail stays beside the current instructions and may scroll independently. At 360px and below, ingredients become an expandable drawer. The explicit drawer toggle is also available on larger screens for increased text or reading space. This November 29 user correction supersedes the guide’s fixed metadata and short reading panes.

Users may check off ingredients and steps. These checklist flags, recipe reading position and ingredient-rail position persist separately in `in-the-bank:ui:v1`, keyed by recipe, variation and cooking yield. A different yield/variation has its own checklist. Opening a component saves the parent view; the back action restores it. Closing/reopening preserves checks. These are preparation aids, not inventory reservations or consumption records. Original quantities, ordered directions, authors, source links and adaptation notes stay intact in display and clipboard exports.

## Banking and artwork

Each mosaic button corresponds to its own date and exposes a date/completion label plus a pressed state. Future dates retain the existing date lock. A banked date reveals its own region of the chosen painting, including nonconsecutive dates. Undo hides only that date. Counts distinguish completed from elapsed days.

The painting library has full text titles/artists, selection states and palette swatches with text alternatives. Changing paintings keeps completion records and persists on this device. Source credit is visible even when no tiles are revealed. Paintings and the local font are included in the offline shell; no museum requests are made by the installed app.

## Sharing and feedback

Household state, private wellness entries and presentation/checklist preferences use separate stores. Household exports keep their existing whitelist and do not include private check-ins, completion or UI preferences. Clipboard actions visibly report “✓ Copied.” Save, connection and worker errors remain visible. Waiting updates ask for a reload and preserve stored entries.

## Upcoming inventory patterns

AC-11 will connect component references to actual household batches and usable/reserved quantities. Its ready, partial, frozen and storage-check indicators must change accessible text, ingredient availability and cooking directions together. Until that model exists, checklist completion does not imply prepared inventory, freshness or time saved.
