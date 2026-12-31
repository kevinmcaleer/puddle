# The table layout

Puddle opens in the table layout: your table fills the window, the steps you have taken are listed beside it, and **Export** is always at the top right. It is the quickest way to tidy one file. The rest of this guide describes the canvas layout, where every step is a node on a canvas; the two are views of the same project, and you can move between them at any time (see [Switching layouts](#switching-layouts)).

## Starting

A new visit shows one thing: a place to drop a file. **Choose a file** opens the file chooser, **Paste a table** takes rows from the clipboard, and **Connect a database** opens a database (see {doc}`databases`). The samples sit beside it, and on a first visit so does the offer of a tour (see [The tour](#the-tour)).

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

## Steps for a column

Select a column by clicking its header (Ctrl+click adds more). Above the table Puddle offers up to four steps that fit it. The fixes for what it found wrong in that column come first, each with the number of cells it touches; the everyday steps for the column's type fill the rest. **More steps** lists every other step for the column, with a search.

![The steps offered for the selected column](_static/screenshots/table-suggest.png)

Choosing a step shows what it would do before anything changes: the commonest old and new values, how many cells change and how many rows go. **Apply** adds the step; **Cancel** leaves the table as it was. The column stays selected, so you can go on to the next step for it.

![A step previewed: old and new values, and how many cells change](_static/screenshots/table-preview.png)

## A column's values

Click the quality bar at the foot of a column's header, or **Values** among the steps offered for one selected column, to list the column's values in place of the steps, each with the number of rows that have it.

![The values of a column, with likely duplicates offered as merges](_static/screenshots/table-values.png)

- Click a value to see only its rows in the table. The title above the table says which value is showing; **Show all rows** brings the rest back. Nothing is added to the steps by looking.
- With a value picked, type what it should be and choose **Change**: every cell with exactly that value changes. Leave the box blank to empty the cells.
- **Probably the same** lists values that look like one value written more than one way: spellings that differ only in capitals or spaces, and likely misspellings. **Merge** folds the rarer spelling into the commoner one; **Merge all** does every one in a single undo step.

Each change is an ordinary **Replace values** step in the list (see {doc}`cleaning`), so it runs again on next month's file. **Back to the steps** returns to the list.

## A column from examples

When the column you want is made of pieces of the others, such as a surname and an initial from a full name, show Puddle what you want and let it work out how. Choose **Column from examples** under **More steps** for a selected column, or under **Add a step**. The step joins the list, and its settings show the first rows of the table, each with a box.

![A column from examples: one value typed, the rest worked out](_static/screenshots/table-examples.png)

- Type the value you want for one row and press Enter. Puddle finds the simplest way to get it from that row: whole columns, words or other pieces of them, their first or last characters, capitals or lower case, and any text between. The new column fills in the table, and the other boxes show in grey what their rows get.
- If a row gets the wrong value, type the right one in its box. Every example has to hold, so each one narrows the rule down.
- Under the boxes Puddle says how the column is built, such as **Built from last word of full_name, then ", ", then first character of full_name**.
- If nothing in the row explains what you typed, Puddle says so and leaves the column empty until an example is changed or cleared.

The examples are kept with the step, so you can come back and change them. The rule runs on every row, and on next month's file.

## Export

**Export** at the top right downloads the table as it ends, whichever step you are looking at. The arrow beside it chooses another file type (see {doc}`exporting`).

## More

Everything else is in the **More** menu: adding another table, joins and other ways to combine tables, rules, relationships, the schema designer, the SQL shell, notes, templates, settings and help. Search at the top of the menu finds any of them.

![The More menu](_static/screenshots/table-more.png)

## More than one table

When the project has a second table, a map of the tables appears above the table. It has one card for each table, however many steps the table has: the card shows the table's name, the number of steps, and its rows and columns as it ends. A table made from others, by a join or an append, says which ones it is made from. Click a card to see that table and its steps; the card of the table you are looking at is marked. **Hide map** puts the map away; **More › Map of the tables** brings it back.

![Two tables: the map above, the viewed table and its steps below](_static/screenshots/table-map.png)

## Joining tables

To bring two tables together, look at the first one and choose **Join** under **More › Combine and query** (see {doc}`combining`). The join goes on the end of that table's steps, and its settings ask for the other table: pick it from the list beside **Right**. There are no wires to draw. **Lookup** and **Append** work the same way; Append offers **Stack another** for each further table.

![Two tables joined: the joined table has its own card, which says how many rows matched](_static/screenshots/table-join.png)

Once it has both tables the join becomes a table of its own, with a card on the map that names the two it is made from. Puddle suggests the columns to match on. Under the card it says how the match went, such as **4 of 5 rows of shop-orders.csv matched**, in amber when some rows found no match; the join's settings say what becomes of those rows and offer to show them.

## Switching layouts

**More › Canvas layout** changes to the canvas layout, and the project menu's **Table layout** changes back. The choice is kept on this device, not in the project.

A project started in the table layout stacks its steps into one Transform, which the canvas layout shows as one node with a step list. A project started in the canvas layout gives each step a node of its own, and the table layout lists them as one list all the same. **Add each step as a new node**, in the project's settings, changes this for steps added from then on (see {doc}`settings`).

## The tour

**Take the tour** on the start screen, or **More › Take the tour** at any time, opens a sample contact list and walks through the layout in seven stops: what Puddle found, **Fix all**, the receipt, the list of steps, the steps offered for a column, **Export** and **More**. Two of the stops wait for you to do the thing they describe. **Skip** or Escape ends the tour, and starting it again picks up where you left it. The canvas layout has a tour of its own (see {doc}`getting-started`).

![The tour at its fourth stop, pointing at the list of steps](_static/screenshots/table-tour.png)
