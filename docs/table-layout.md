# The table layout

Puddle opens in the table layout: your table fills the window, the steps you have taken are listed beside it, and **Export** is always at the top right. It is the quickest way to tidy one file. The rest of this guide describes the canvas layout, where every step is a node on a canvas; the two are views of the same project, and you can move between them at any time (see [Switching layouts](#switching-layouts)).

## Starting

A new visit shows one thing: a place to drop a file. **Choose a file** opens the file chooser, **Paste a table** takes rows from the clipboard, and **Connect a database** opens a database (see {doc}`databases`). The samples sit beside it.

![The start screen: a place to drop a file, three ways in and the samples](_static/screenshots/table-start.png)

## The table and its steps

Once a file is open the table takes the window. Above the rows Puddle says what it found, with **Fix all** and **Show me** (see {doc}`analysing`).

![One file open: the table, and beside it the list of steps](_static/screenshots/table-open.png)

The panel beside the table is the **Steps** list. It starts with one line, **Opened** and the file's name, and gains a line for every step: one from **Fix all**, from the quick-fix bar, from a column's menu or from **Add a step** at the foot of the list. Steps are numbered in the order they run.

![After Fix all: each fix is a line of the list, and the table shows the result](_static/screenshots/table-steps.png)

- Click a line to see the table as it stood after that step. The title above the table says where you are, such as **contacts.csv · step 3 of 7**, and the step's settings show under the list.
- Click the last line to see the finished table again.
- Drag a step to reorder it, or press Delete on it to remove it. **Undo** in the toolbar takes back either.
- The first line shows the file's issues. **Name, columns and how it is read** under them opens the file's details, with its read options; **Back to the steps** returns to the list.

## Export

**Export** at the top right downloads the table as it ends, whichever step you are looking at. The arrow beside it chooses another file type (see {doc}`exporting`).

## More

Everything else is in the **More** menu: adding another table, joins and other ways to combine tables, rules, relationships, the schema designer, the SQL shell, notes, templates, settings and help. Search at the top of the menu finds any of them.

![The More menu](_static/screenshots/table-more.png)

## More than one table

When the project has a second table, a map of the tables appears above the table. Click a table on the map to see it and its steps. **Hide map** puts it away; **More › Map of the tables** brings it back.

![Two tables: the map above, the viewed table and its steps below](_static/screenshots/table-map.png)

## Switching layouts

**More › Canvas layout** changes to the canvas layout, and the project menu's **Table layout** changes back. The choice is kept on this device, not in the project.

A project started in the table layout stacks its steps into one Transform, which the canvas layout shows as one node with a step list. A project started in the canvas layout gives each step a node of its own, and the table layout lists them as one list all the same. **Add each step as a new node**, in the project's settings, changes this for steps added from then on (see {doc}`settings`).

The guided tour is part of the canvas layout for now: change layout first to take it.
