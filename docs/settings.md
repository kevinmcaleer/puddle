# Settings and shortcuts

## Project settings

The inspector's **Project** tab holds the project's settings. They're saved with the project. A new, empty project starts with the inspector closed, so the first screen is the canvas alone; it opens once the project has a node, or from the button at the right of the toolbar (I). Opened or closed by hand, it stays as you left it.

![The project settings and display settings in the inspector](_static/screenshots/settings-project.png)

Locale
: How this project's data writes numbers, such as whether the decimal mark is a point (`1,234.50`) or a comma (`1.234,50`). New **Parse numbers** steps start with it.

Date formats
: The formats tried, in order, when text is read as a date, such as `DD/MM/YYYY, YYYY-MM-DD`. Formats are shown in words like these; the codes DuckDB uses (`%d/%m/%Y`) can be typed too.

Add each step as a new node
: On for a new project. Steps added from the Add menu or the results table (by the column menu or a quick fix) each go in a Transform node of their own, so every step shows on the canvas. Off, they stack into the Transform being viewed. See {doc}`cleaning`.

Keep queries in the project panel
: On for a new project. A query that ends a flow (a SQL or Query node whose rows feed nothing but outputs) is listed in the project panel and not drawn on the canvas, which then shows only how tables are made. Off, every query is a node on the canvas. See {doc}`canvas`.

Column names
: How **Fix all** tidies untidy column names: the words as they are (spaces trimmed, hidden characters out) or snake_case (`order_date`). Off by default: the words stay as they are.

Two settings that most projects never change are folded under **Advanced**:

Sample above
: The row count above which Puddle previews on a sample of each large source (see {doc}`sources`). Exports always use everything.

Run on a schedule
: When `puddle-run` should run this project, in cron syntax (`0 3 * * *` is 03:00 every day). Only used by a runner that has the project file; the browser never runs anything on its own. See {doc}`self-hosting`.

## Display

Below the project settings, **Display** sets how Puddle looks on this device only: its theme, and how numbers and dates are shown. It changes nothing in your data, steps or exports.

Theme
: Match your system, light or dark. The projects screen has a button that switches between them too.

Show numbers and dates as
: The browser's language, or a locale you choose.

Show dates
: In the locale's short form, or as ISO 8601 (2026-12-31).

![Puddle in the dark theme](_static/screenshots/settings-dark.png)

## Help and keyboard shortcuts

The **Help** menu opens this **User guide** in a new tab, starts the {doc}`taxi tutorial <tutorial-taxi>` with its files already added (**Start the taxi tutorial**), starts the guided tour again (or picks it up where you left it) and lists the keyboard shortcuts. Press **?** anywhere outside a text field to see them. On a Mac, use Command in place of Ctrl.

![The Help menu](_static/screenshots/settings-help-menu.png)

![The keyboard shortcuts](_static/screenshots/settings-shortcuts.png)

Puddle selects text like an app, not a web page: dragging across the canvas, menus or panels selects nothing, and Ctrl+A never selects the whole page. Text you type, SQL console (shell) answers, notes previews, code and messages can still be selected and copied, and Ctrl+A in one of them selects just that text.

## Working offline

After your first visit Puddle keeps itself, its engine and its extensions in the browser, so it opens and runs with no network. Your data files are never cached: they're read from your disk each time.
