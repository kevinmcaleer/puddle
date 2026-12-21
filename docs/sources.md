# Sources

A source is data read into Puddle: a file on your computer, a set of files read as one table, a file at a web address, a table on a web page, an OData feed, or rows pasted from the clipboard. Each source is a node on the canvas, and its data stays where it is. Puddle reads it in place each time and never copies it anywhere.

## Adding a source

**Add** in the toolbar offers eight ways in under **Sources**; an empty project also has an **Add source** button on the canvas.

![The Add menu's Sources group: Choose files, Files as one table, Folder as one table, From URL, From web page, From OData feed, From database and Paste from clipboard](_static/screenshots/sources-menu.png)

Choose files
: Pick one or more files from your computer (shortcut: A). You can also drop files straight onto the canvas.

Files as one table
: Pick several files of one kind (a month's extract each, say) and read them as one table. See [File sets](#file-sets).

Folder as one table
: Pick a folder and read every Parquet, CSV, TSV, JSON or NDJSON file in it, and in its subfolders, as one table. See [File sets](#file-sets).

From URL
: Read a CSV, TSV, JSON, NDJSON, Parquet or XML file from an https address. Puddle fetches it again each time the project opens, and **Refresh** in the inspector fetches it on demand. The site must allow browsers to read it (CORS).

From web page
: Read a table from a web page, such as a list on Wikipedia. See [Tables on a web page](#tables-on-a-web-page).

From OData feed
: Read an entity set from an OData service, such as SAP, Dynamics or SharePoint lists. See [OData feeds](#odata-feeds).

From database
: Make or pick a saved connection to a database (shortcut: D), then tick the tables to read, or write a query, and each becomes a source. Connections are saved in the project without their password or token, which stays in this tab; **Project › Databases** lists them. See [Databases](#databases).

Paste from clipboard
: Paste rows copied from a spreadsheet or a web page, or XML text, as a new source (shortcut: Ctrl+V on the canvas). Pasted rows are the one kind of data a project keeps, because there is no file to read them from again.

Puddle reads these formats:

| Format | Extensions | Notes |
| --- | --- | --- |
| CSV and TSV | `.csv`, `.tsv`, `.tab`, `.txt` | The delimiter, header row, encoding and quoting are detected, and can be changed in the inspector. Ragged rows are padded rather than rejected. |
| Spreadsheets | `.xlsx`, `.xlsm`, `.xls`, `.xlsb`, `.ods`, `.fods`, `.numbers`, `.dbf`, `.dif`, `.slk`, `.wk1` | Excel in every format since 97 (macros in an `.xlsm` are ignored), OpenDocument, Apple Numbers, dBase and FoxPro tables (also the data part of a Shapefile), and the old SYLK, DIF and Lotus 1-2-3 formats, all read the same way. Choose the sheet and, when it holds several tables, which one; the header row and how many rows it takes; an optional cell range; and whether merged cells are filled. |
| JSON and NDJSON | `.json`, `.ndjson`, `.jsonl` | An array of objects, or one object per line. |
| Parquet | `.parquet`, `.pq` | Read directly, with its column types. |
| XML | `.xml`, `.kml`, `.gpx` | The repeating element is read as rows (a KML file's placemarks, a GPX track's points). See [XML](#xml). |
| YAML, TOML and INI | `.yaml`, `.yml`, `.toml`, `.ini`, `.cfg` | The list or map of records in the file is read as rows; nested fields become dotted columns. See [YAML, TOML, INI and GeoJSON](#yaml-toml-ini-and-geojson). |
| GeoJSON | `.geojson` | Each feature is a row: its properties as columns, its geometry as JSON. See [YAML, TOML, INI and GeoJSON](#yaml-toml-ini-and-geojson). |
| Log files | `.log`, `.txt` | Web server access logs, syslog, IIS logs and application logs with a timestamp and a level, each line taken apart into columns; or a custom pattern. See [Log files](#log-files). |
| Fixed width | `.txt`, `.prn`, `.dat` | Columns lined up with spaces, as mainframe and ERP reports print them. The boundaries are found from the columns of spaces and adjusted on a ruler. See [Fixed width and pipe tables](#fixed-width-and-pipe-tables). |
| Pipe table | `.txt` | Rows between `|` characters, as SAP lists and Markdown tables have them. The lines around the table are left out. See [Fixed width and pipe tables](#fixed-width-and-pipe-tables). |
| Word | `.docx` | The tables in a Word document. Choose the table; add the document's other tables as sources of their own. See [Word documents](#word-documents). |
| PDF | `.pdf` | The tables in the text of a PDF (a statement, an invoice, a published report), not scans. Choose the table; add the others as sources of their own. See [PDF files](#pdf-files). |
| Access | `.accdb`, `.mdb` | Choose the table; add the database's other tables as sources of their own. See [Access databases](#access-databases). |
| Arrow | `.arrow`, `.feather`, `.ipc` | An Arrow IPC file, read with its column types. See [Compressed files, archives and Arrow files](#compressed-files-archives-and-arrow-files). |
| Compressed files and archives | `.gz`, `.zip` | Any of the above inside a gzip file or a zip archive. A zip with several files opens to the first and offers the rest. See [Compressed files, archives and Arrow files](#compressed-files-archives-and-arrow-files). |

## How a file's format is detected

Puddle reads the start of each file and decides its format from what is there, not only from its name: a `.txt` file of pipe-delimited rows is read as a pipe table, a `.csv` that turns out to be JSON as JSON, a `.xls` saved from a web page that is really HTML as the table in it, and a file inside a `.gz` or `.zip` as what the bytes inside say. The name settles it only when the content could be read several ways. The format it chose is shown as **Format** in the inspector, where a wrong guess is one change away: pick another and every node after the source updates.

When the content could be two or three things and Puddle can't tell, it asks instead of guessing, in a dialog headed **How should this file be read?**, with what it saw and the formats that fit. Choose one and **Read it this way**; the choice is saved with the project.

## File sets

A file set is many files read as one table: a folder of monthly extracts, or the pieces a system splits a big export into. **Files as one table** takes the files you pick; **Folder as one table** takes a folder's files, its subfolders included. The set reads files of one kind (Parquet, CSV, TSV, JSON or NDJSON), the kind most of the files are, and leaves the others out (a readme, a spreadsheet), saying which. It is one node on the canvas, however many files it holds, and its card says how many ("Source · 42 Parquet files").

The files' columns are lined up by name, as DuckDB's `union_by_name` does: a column only some files have is empty in the rows of the others, so a file with an extra column, or its columns in another order, still fits. A CSV set is read with the read options of its first file, which you can change as for any CSV source.

In the inspector, under **Files**:

- **Only files matching** keeps the files whose names match a pattern, such as `*.parquet` or `2024-*.csv`. `*` stands for any characters and `?` for one; a pattern with a `/` in it, such as `2024/*.parquet`, matches the path inside the folder, and one without matches the file's own name wherever it sits. Empty reads every file.
- **Add a column naming each row's file** adds a column called `file` with the name of the file each row came from, as you chose it.
- **Choose another folder** and **Choose other files** replace the set's files: choosing a folder again takes in the files added to it since.

A file set can also be wired into a SQL node, whose query or script then reads its files by name (see {doc}`combining`).

On the runner, **Path to the folder** says where `puddle-run` finds the files. It reads the files there that the pattern matches, so a folder that gains a file each night is read whole each run; with no pattern it reads the files of that name you chose in the browser. Left empty, it looks for a folder with the name of the one you chose beside the project file or in its `sources/` folder, then in the project file's own folder. `puddle-run check` says how many files it found where.

When the project reopens, the set's files are chosen again, as a folder or as files, from its node.

## Tables on a web page

**From web page** reads a table from a page, the way Power Query's *From Web* does. Paste the page's address and choose **Find tables**: Puddle lists every table on the page, named by its caption or the heading above it, with its size and a preview of its first rows. The biggest table is chosen to start with, since it's usually the one the page is about. Pick the one you want and choose **Add source**.

![From web page with Wikipedia's list of James Bond films: the Eon Productions films table chosen, with its first rows](_static/screenshots/sources-web-page.png)

For example, to get every James Bond film: paste `https://en.wikipedia.org/wiki/List_of_James_Bond_films`, choose **Find tables**, pick the table of films, and add it. The columns come in typed, so the year is a number, and Puddle tidies what a table shows rather than what its HTML holds:

- A header over two rows becomes one name per column, such as *Box office Actual*.
- A cell spanning several rows (one actor across five films) is repeated in each row.
- Footnote markers such as *[12]*, hidden sort keys and edit links are dropped.
- A table with no header row takes its first row as the column names.

The source keeps the page's address and which table it reads. Like a file from a web address, the page is fetched again each time the project opens, and **Refresh** fetches it on demand; if the table changed, Puddle says so. If tables are added above it, Puddle still finds it by its name.

Puddle reads the page straight from your browser, so the site has to allow it, and most sites don't (CORS). Wikipedia's pages are read through Wikipedia's own API, which does allow it, so any Wikipedia article works. For any other site that refuses, Puddle says so and offers **Paste instead**: select the table on the page in your browser, copy it, and paste it into the box. The table's HTML comes with it, so its columns stay intact, and it's added like other pasted rows, kept in the project. Pasting the page's HTML source works too.

`puddle-run` can't read a table on a web page yet; its `check` says so.

## OData feeds

**From OData feed** reads an entity set from an OData service, the way Power Query's *OData Feed* does. Paste the service's address and choose **Connect**: Puddle reads the service's `$metadata` (or, if it has none, its service document) and lists its entity sets, with their columns. Pick one and choose **Add source**. Puddle reads every page of it, following the service's next links, so a service that pages its results by a few hundred rows still comes in whole.

![From OData feed connected to TripPin: the People entity set chosen, with its columns](_static/screenshots/sources-odata.png)

For example, to try it on Microsoft's sample service: paste `https://services.odata.org/TripPinRESTierService`, choose **Connect**, and add **People**. The address of one entity set works too, as copied from a browser's address bar; Puddle finds the service above it and fills in any query options the address carries.

Three optional fields narrow what's read, and the service does the work, so less comes over the network:

Columns
: `$select`: column names separated by commas, such as `UserName, FirstName, Age`. Empty reads every column.

Filter
: `$filter`, written in OData's own filter language, such as `Age gt 30` or `startswith(LastName,'W')`. If the service can't read it, Puddle shows the service's own message.

Rows
: `$top`: read at most this many rows.

The columns come in with the types `$metadata` gives them:

| OData type | Read as |
| --- | --- |
| `Edm.String`, `Edm.Guid`, enums | Text (a Guid as DuckDB's `UUID`) |
| `Edm.Int16`, `Edm.Int32`, `Edm.Int64`, `Edm.Byte`, `Edm.SByte` | Whole numbers |
| `Edm.Decimal`, `Edm.Double`, `Edm.Single` | Decimals, with the precision and scale `$metadata` gives where it gives them |
| `Edm.Boolean` | True or false |
| `Edm.Date` | A date |
| `Edm.DateTime`, `Edm.DateTimeOffset` | A timestamp; one with an offset is converted to UTC |
| `Edm.TimeOfDay`, `Edm.Time` | A time of day |
| Complex types, collections, geography, `Edm.Duration`, `Edm.Binary` | Their text, as JSON for structured values; use a step to pull out what you need |

Both versions of OData that services still speak are read: version 4, and versions 2 and 3 (the JSON with `d` that older SAP and SharePoint services send). Navigation properties (links to other entity sets) are left out; add the other entity set as its own source and join the two.

### Signing in

If the service needs a sign-in, choose **Basic** (a user name and password) or **Bearer token** under **Sign-in** before you connect. The sign-in is kept in this browser tab only: it is never saved in the project, its `.puddle.json` file, a recipe or a sync. Reopen the project in a new tab and the source asks for it again in the inspector, under **Sign in and read**.

### Services that block other sites

Puddle reads the feed straight from your browser, with no server of its own in between, so the service has to allow other sites to read it (CORS). Some public services do; many company services don't, and then Puddle says that the service blocked it. A service that needs a sign-in must also allow the Authorization header. Ask the service's owner to allow Puddle's address, or export the data from the service as a file and add that instead.

Like a file from a web address, the feed is read again each time the project opens, and **Refresh** reads it on demand; if its rows changed, Puddle says so.

`puddle-run` reads OData feeds itself (with no CORS limits, since it runs outside a browser), except those that need a sign-in, which it can't give yet; its `check` says so.

## XML

An XML file holds its records as an element repeated under one parent, such as each `<book>` in a `<catalog>` or each `<entry>` in an Atom feed. Puddle finds the repeating elements and reads the likeliest one as rows, one row per element. Attributes and child elements become columns:

```xml
<book id="bk102">
  <title>Good Omens</title>
  <price currency="GBP">9.50</price>
  <author>Terry Pratchett</author>
  <author>Neil Gaiman</author>
</book>
```

gives the columns *id*, *title*, *price*, *price.currency* and *author*. A nested element is named by its path, such as *address.city*. Namespace prefixes are dropped. Values are typed the way a CSV's are, so *9.50* is a number and dates are dates, and text keeps its spaces for the cleaning steps.

An element that repeats inside a record, like the two authors above, stays in one column as a JSON list: `["Terry Pratchett","Neil Gaiman"]`. To give each one a row of its own instead, with the record's other values repeated, choose it under **A row for each** in the inspector.

The inspector lists every repeating element under **Record element**, with how many there are, so you can read another one as the rows (each author, say).

XML can come from a file, from a web address (Puddle recognises `.xml` addresses and servers that say they send XML, including Atom and RSS feeds), or pasted as text. Puddle reads it in your browser, a piece at a time, so a large file doesn't have to fit in memory as a document; the rows it finds do. `puddle-run` reads XML sources the same way.

## Fixed width and pipe tables

A report printed to text often has no delimiter at all: each column starts at the same character position on every line, padded with spaces. Puddle reads such a file as **fixed width**. It finds the boundaries from the columns of spaces that run down the table, cuts every line at them, trims the cells and names the columns from the first line. The inspector shows the first lines on a ruler with a marker at each boundary: click between two characters to add one, drag a marker to move it (or focus it and press the arrow keys), and click a marker (or press Delete) to remove it. Every node after the source updates as the boundaries change. The header row, lines to skip at the top and bottom, the encoding and the words that count as empty are read options as for CSV.

An SAP list, and a Markdown table, writes its rows between `|` characters, with rules of dashes between them and banners, page headers and footers around them. Puddle reads such a file as a **pipe table**: only the lines between pipes are rows, rules and a header printed again on a later page are dropped, the empty columns the edge pipes would make are left out, and every cell is trimmed. The inspector says how many lines around the table were left out. A total row at the end is kept, and listed as a suggested fix on the Issues panel, because removing data is your call.

Both are read in your browser into rows that DuckDB then types, so the amounts and dates are read as on any text file: German amounts with a trailing minus, as SAP writes them, are a Parse numbers fix away. `puddle-run` reads both the same way, with the boundaries the project saved.

## Log files

A log file has one entry per line in a shape its writer chose. Puddle knows four and reads the lines into columns, which DuckDB then types like any CSV:

| Lines | Columns |
|---|---|
| Web server access log (Apache, nginx; the combined and common formats) | `host`, `ident`, `user`, `time` (as a timestamp), `method`, `path`, `protocol`, `status`, `bytes`, `referrer`, `agent` |
| Syslog (the old `Oct 11 22:14:15 host process[pid]: message` line and RFC 5424) | `priority`, `time`, `host`, `process`, `pid`, `id`, `data`, `message` |
| IIS log (W3C extended) | The fields the `#Fields:` line at the top names |
| Application log | `time`, `level`, `message`; a line without a timestamp (a stack trace) joins the message above it |

The shape is detected from the first lines and shown as **Lines** in the inspector, where another can be chosen. **Custom pattern** takes a regular expression with a named group for each column, such as `(?<time>\S+) (?<level>\w+) (?<message>.*)`; lines that fit no pattern are left out, and the inspector says how many. A `-` in an access or IIS log reads as empty. A log written as CSV, TSV or JSON lines is read as that format. `puddle-run` reads the same lines the same way.

## YAML, TOML, INI and GeoJSON

Configuration and small data sets often come as YAML, TOML or INI rather than CSV. Puddle parses the file and looks for the records in it: a list of objects (a YAML list, a TOML `[[array of tables]]`), or a map whose entries are records (INI sections, TOML `[server.alpha]` tables), where each entry becomes a row with its name in a `key` column. The biggest list wins; the inspector lists every place records were found under **Records**, and **The whole document, as one row** reads the top-level keys as columns. Nested maps become dotted columns (`owner.email`), lists inside a record are kept as JSON text, and a YAML file of several documents (separated by `---`) reads each as a row.

A GeoJSON file reads each feature as a row: its `id` where it has one, its properties as columns and its geometry as JSON text, which a step can pull coordinates out of. KML and GPX files are XML, read with the placemarks or track points as the record element; a KMZ is a zipped KML and opens as one.

The rows are typed by DuckDB as on any CSV, so numbers, dates and booleans written as text are a Parse step away. `puddle-run` reads all of them the same way.

## Word documents

A report or a specification often holds its data as a table in a Word document. Add the `.docx` file and Puddle reads its tables: the biggest opens first, and the inspector lists every table under **Table**, named by its caption or the heading above it, with its size. A cell merged across columns is repeated across them and one merged down rows takes the value above, so every row has every column, as Word shows it. The first row is the header unless **First row is the header** is turned off, and tracked deletions are left out.

**Add the other tables** adds a source for each table not yet on the canvas, reading the same document. Old `.doc` files aren't read: open them in Word and save as `.docx`. The rows are typed by DuckDB as on any CSV, and `puddle-run` reads the same table.

## PDF files

A statement, an invoice or a published report often holds its figures as a table in a PDF. Add the file and Puddle reads the text of every page: lines of two or more pieces of text one under the other are a table, their pieces lined up into columns by where they sit on the page, so right-aligned amounts fall under their heading. The biggest table opens first; the inspector lists every table under **Table**, named by the line above it and its page, and **Add the other tables** adds the rest as sources sharing the file. The first row is the header unless **First row is the header** is turned off.

Only text PDFs are read. A scanned page is a picture, and Puddle says so rather than guessing at it: export the table from the program that made the PDF, or run the scan through OCR first and add the text that gives. A PDF that needs a password is refused with a message to remove it. The rows are typed by DuckDB as on any CSV (amounts with thousands separators are a Parse numbers step away), and `puddle-run` reads the same table.

## Access databases

An Access database (`.accdb`, or `.mdb` from Access 2003 and before) holds several tables. Add the file like any other and Puddle reads its first table; the inspector lists every table with its size under **Table**, so you can read another one instead. **Add the other tables** adds a source for each table not yet in the project, reading the same file, so you can join them on the canvas or see how they relate in the Relationships view.

![An Access database read as a source: its table picker and the button that adds its other tables](_static/screenshots/sources-access.png)

The columns keep their Access types:

| Access type | Read as |
| --- | --- |
| Short Text, Long Text, Hyperlink | Text |
| Number (Byte, Integer, Long Integer), AutoNumber | Whole numbers of the same size |
| Number (Single, Double) | Decimals |
| Currency, Number (Decimal) | Exact decimals, so no pennies are lost to rounding |
| Large Number | A big whole number |
| Date/Time | A timestamp, as written in Access (Access keeps no time zone) |
| Yes/No | True or false |
| Replication ID | Text |
| Attachment | The attached files' names |
| OLE Object, binary | Bytes (`BLOB`) |

Only the tables are read: queries, forms and reports stay in Access. Linked tables point to data elsewhere, so they are left out; add that data directly. A database encrypted with a password can't be opened: in Access, remove the password (*File › Info › Decrypt Database*), save it, and add it again. Like an Excel workbook, the database is read into memory whole, so for a very large one (Puddle warns above 200 MB) export the tables you need from Access as CSV.

Puddle reads the database in your browser; nothing is uploaded. When you open the project again, choose the database once and every table read from it connects. `puddle-run` reads Access tables the same way, with the same types.

## Compressed files, archives and Arrow files

A file inside a gzip file or a zip archive is added like any other: choose the `.gz` or `.zip`, and Puddle opens it for the file inside, which is read as what it is (a CSV, a workbook, an XML file, whatever the bytes say). The source is named for the file inside, and the canvas says where it came from ("CSV in zip").

A gzipped CSV, TSV, JSON or NDJSON file is handed to DuckDB as it is and unpacked as it is read, so a large `.csv.gz` is never unpacked whole into memory. Anything else, and every file in a zip, is unpacked in your browser first.

A zip with several files opens to its first data file. The inspector lists every file in the archive under **File inside**, so you can read another one instead, and **Add the other files** adds a source for each file not yet in the project, reading the same archive. Folders, and the `__MACOSX` and `.DS_Store` entries a Mac adds, are left out.

An Arrow IPC file (`.arrow`, `.feather`, or `.ipc`) is read with its column types: whole numbers, decimals, dates, timestamps, booleans and text keep their types, and structured values (lists, structs) are read as JSON text. Like a workbook, the file is read into memory whole.

When you open the project again, choose the archive once and every file read from it connects. `puddle-run` reads all three the same way, with the same types. Bzip2 and zstd files, and tar archives, aren't opened: unpack them, or pack the file as gzip or zip.

(sources-databases)=
## Databases

{doc}`databases` walks through connections end to end: making one, where it runs, the browser, documenting, secrets, and what each database gives. The detail of each database's fields and types is here.

**Add › From database** reads tables from a database into sources. Pick a saved connection, or make one from the grid of databases; a connection needs the database's address and user name, and its password or token, which is kept in this tab only and never saved in the project, a recipe or a shared link. **Test** opens the connection and says what answered.

Database files are read in your browser; nothing is uploaded. A database file chosen from **Add › Choose files** (or dropped on the canvas) becomes a connection named after the file, and its table picker opens at once:

SQLite
: A `.sqlite`, `.sqlite3`, `.db`, `.db3`, `.s3db`, `.sl3`, `.gpkg` (GeoPackage) or `.mbtiles` file (a LibSQL file is one too). A SQLite file with any other name, such as a browser's `History` file or an app's `.data` file, is known by its first bytes and opened the same way. Choose the file in the connection form.

DuckDB
: A `.duckdb` or `.ddb` file, attached read-only, so its own types and views are read as they are. A DuckDB file with another name is known by its first bytes too.

Once the connection is saved, **Read from** lists the database's tables and views with their columns and sizes. Tick the ones to read, or write a query in the database's own SQL, and set how many rows to read at most (empty reads them all). Each table and the query become a source on the canvas, read through the connection with the types the database declares.

**Browse**, on a connection in the list or in a connection source's inspector, opens the database browser in the inspector's place: the database's schemas, tables and views with their columns and types, a search over table and column names, a preview of a table's first 100 rows when its name is clicked, and checkboxes with **Add N tables** to add the ticked ones as sources (or drag a table onto the canvas). A query typed in its box becomes a source with **Add query**. **Refresh** reads the tables again. **Document the schema** (or **Document N tables**, with some ticked) writes the database's tables, keys, indexes, foreign keys and views into the project's {doc}`schema` as a group named after the connection; the same button is on each connection under **Project › Databases**, which also says when it was last documented. Once it is documented, **Show the diagram** opens the database's ER diagram in the Schema view, in a view of its own.

A connection source's inspector shows its table or query and the row limit; change either and the rows are read again, or press **Refresh** to read them again as they are now. **Edit** opens the connection. The catalogue is kept on the connection, so the inspector lists the other tables without connecting again.

Databases behind a server (PostgreSQL, MySQL, SQL Server and the rest of the grid) are read through **puddle-connect**, a small service that speaks the database protocols a browser cannot. Under **Where it runs**, a connection is **On this computer** when `npx puddle-connect` is running there (Puddle finds it at `localhost:8765`), or **On the Pi** when the service runs behind the site, which asks for its token once and keeps it in the tab. The service reaches only the hosts it is allowed, runs one reading statement per request, bounds each read by a timeout and a row cap, and keeps nothing: the connection's settings and secret travel with each request and are never stored or logged. A SQLite file on the computer running the service is read by its **path**. Starting the service is in the [deployment guide](https://github.com/kevinmcaleer/puddle/blob/main/deploy/README.md). PostgreSQL, Amazon Redshift, CockroachDB and GreengageDB are read this way: the service opens a read-only session, lists the tables of every schema but the system ones, and documents keys, indexes, foreign keys, comments, enums and views. **Use SSL** turns on an encrypted connection, and **Check the certificate** (on by default) refuses a server whose certificate isn't trusted; turn it off for a self-signed one. MySQL, MariaDB and TiDB are read the same way: the tables of the connection's database, with `ENUM` columns documented as enums named after the table and column, a `TINYINT(1)` as a boolean, and a `TIME` kept as text since it may pass 24 hours. SQL Server is read with read-only intent, signed in with a SQL login, a Windows login (give the **Domain**) or an Entra ID access token (turn on **Sign in with an Entra ID token** and paste the token as the secret); its tables are documented from `sys.*` with extended properties (`MS_Description`) as notes, `money` as a four-place decimal and `datetime2` as a timestamp. Oracle Database is read from the user's own schema, named by its **Service name**: a `NUMBER` is held by its precision and scale (whole numbers as integers, fractions as decimals, unconstrained as a double), a `DATE` is a timestamp since it carries a time, and comments on tables and columns become notes. Firebird is read by its **Database path** on the server, optionally under a **Role**, with a `BLOB SUB_TYPE TEXT` as text. SQL Anywhere stays on the grid but isn't read: SAP's client isn't available for the Pi, so its connection can be kept for later. Drivers for the other server databases land family by family; until a driver lands, its connection can be made and kept, but not read.

The analytics warehouses are read over their HTTP APIs, so some need no service at all. **ClickHouse** is read in the browser straight from its HTTP interface (give the **Address**, such as `https://host:8443`, the **Database** and the **User name**; the password travels with each request, so use HTTPS beyond your own network) or through the service; its tables are documented with the primary key, comments, defaults and skipping indexes, and an `Array`, `Tuple`, `Map` or `Nested` column arrives as JSON text. **Trino / Presto** is read the same way where the cluster lets this site in (its CORS setting), otherwise through the service, from the **Catalog** and **Schema** named; `information_schema` carries no keys to document. **Google BigQuery** signs in with a service account: paste the account's JSON key file, whole, as the secret, and name the **Project** and a **Dataset** (empty lists every dataset as a schema). The key is exchanged for a token that can only read, so nothing through the connection can write; keys, descriptions and defaults come from the dataset's `INFORMATION_SCHEMA`, and an `ARRAY` or `STRUCT` arrives as JSON text. **Snowflake** signs in with a key pair through the service: paste the user's private key (an unencrypted PKCS#8 PEM) as the secret and name the **Account**, **User name**, **Warehouse**, **Database** and **Schema** (empty lists every schema); Snowflake has no read-only session, so give the user a read-only role. On the Pi the service reaches only the hosts it is allowed, so allow `bigquery.googleapis.com` and `oauth2.googleapis.com`, or your `<account>.snowflakecomputing.com`, there.

Four more need no table catalogue, or no service. **LibSQL / Turso** is read in the browser or through the service over Turso's HTTP interface: give the **Address** (`libsql://your-db.turso.io`) and the database's token as the secret, or choose a local file instead, which is read like a SQLite file. Each read runs inside a transaction that is rolled back, so nothing through the connection can write. **SurrealDB** is read in the browser straight from its HTTP interface (give the **Address**, the **Namespace**, the **Database**, the **User name** and, under **User level**, where that user was defined: root, namespace or database) or through the service. Its tables have no fixed columns, so the columns come from the fields the table declares and from a sample of its records: nested objects are opened to the depth under **Flatten nested objects to** (two levels unless you say otherwise), deeper ones and arrays arrive as JSON text, and a record link (`record<customers>`) is documented as a reference. SurrealDB has no read-only session, so a query that writes is refused before it is sent; give the user the VIEWER role all the same. **DynamoDB** is read in the browser or through the service with an access key: give the **Region** and the **Access key id**, the secret access key as the secret (a session token may follow it after a space), and an **Endpoint** only for DynamoDB Local. Its tables are documented from their key schema (the partition and sort keys as the primary key, the indexes) and a sample of their items, maps flattened and lists as JSON text, the same way; a table is read with a scan, page by page to the row limit, which costs the table's read units, and a query is a PartiQL `SELECT`. **SAP HANA** is read through the service with SAP's own client: give the **Host**, **Port**, the **Tenant database** (empty for the system database), the **User name** and the password; the tables, views, keys, defaults, comments and indexes of the user's current schema are documented from the SYS views. On the Pi, allow `<account>.turso.io`, your SurrealDB host, `dynamodb.<region>.amazonaws.com` or the HANA host there.

Three stores have no tables in the SQL sense, so Puddle infers them. **MongoDB** is read through the service: give the **Address** (`mongodb://host:27017` or `mongodb+srv://…`), the **Database**, the **User name** and, under **Authentication database**, where that user was defined (admin unless you say otherwise), and the password as the secret. Each collection's columns come from a sample of its documents (up to a thousand), nested documents opened to the depth under **Flatten nested documents to** as `parent.child` columns, deeper ones and arrays as JSON text; a view is documented with its pipeline, and the schema note says how many documents the columns were inferred from. A collection source takes a **Filter**, a query document as `find()` takes it (`{ "status": "placed" }`, extended JSON such as `$oid` and `$date` understood), and a query is written as the shell takes it: `db.orders.find({ status: "placed" })` or `db.orders.aggregate([ … ])`; a pipeline that writes (`$out`, `$merge`) is refused. The source's **Arrays** setting reads an array as one row per element instead, with the rest of the document repeated, and **Flatten nested objects to** overrides the connection's depth for that source. **Redis** is read in the browser from an Upstash database over its REST interface (give the **Upstash REST address** and the token as the password) or through the service from any Redis (the **Host**, **Port**, **Database number** and, when the server asks for them, the **User name** and password). Its keys are catalogued by prefix: `user:*` lists as one table, and reading it gives one row per key with `key` and `type` columns, a hash's fields as columns, a string's value in a `value` column, a list or set one row per member (a list with its `index`, a sorted set with its `score`) and a stream one row per entry; a query is a key pattern of your own, such as `session:2024-*`. Keys are found with `SCAN`, never `KEYS`, and only reading commands are ever sent. **Cassandra** and **ScyllaDB** are read through the service with the DataStax driver: give the **Host**, **Port**, the **Keyspace** (empty lists every keyspace but the system ones), the **Local data centre** and, when the cluster asks for them, the **User name** and password. The tables, materialized views, columns, partition and clustering keys (the primary key, a descending clustering key noted) and indexes come from `system_schema`; collections and user types arrive as JSON text, `varint` and `decimal` as exact text. A table source takes a **Where** condition in CQL (`status = 'placed'`); a condition on a column that isn't a key or indexed would scan the table, so Cassandra refuses it until **Allow filtering** is on, and the inspector says what that costs. On the Pi, allow the MongoDB, Redis or Cassandra host there.

When you open the project again in another tab, a database file is chosen again, as any file is, from the source's results pane or inspector; a password or token is typed again, since it was never stored.

`puddle-run` reads connection sources too, with the same drivers built in, so a table copied from a database every night is an Output node writing Parquet from a connection source. The runner takes each connection's secret from its own environment, never from the project file: the variable `PUDDLE_SECRET_<NAME>` (the connection's name upper-cased, with runs of other characters as `_`), or a JSON file named by `PUDDLE_SECRETS` holding `{ "<connection name>": "<secret>" }`. A project file that carries a secret is refused outright. A database file is found by its path or by name beside the project file, inside the project's folder only; a DuckDB file and a connection that signs in through the browser can't be read by the runner yet. `puddle-run check` says what each connection source reads and which connections still need a secret, and the run log counts the rows read per connection. The [deployment guide](https://github.com/kevinmcaleer/puddle/blob/main/deploy/README.md#databases-on-the-runner) says how to give the runner its secrets.

## Read options

Select a source to see how it is read in the inspector, under **Read options**. A file that reads cleanly keeps them folded away, with one line saying what it was read as: choose **Show** to open them. They open by themselves when the file can't be read, for a Word or PDF document (where they choose which table is read), or when one of its issues is put right by a read option (lines to skip, words that mean empty). For a CSV file that is the delimiter, whether the first row is the header, the encoding, the quote character and which values count as empty (such as `NA` or `n/a`). Two more skip what isn't the table: **Skip lines at the top** leaves out a title, comment lines or a date above the header (blank lines included), and **Skip rows at the bottom** a row count, a signature or a footer after the last row. Puddle sets both from what it finds in the file, and the Issues panel offers them as fixes when it finds more (see {doc}`analysing`). Change any of them and every node after the source updates.

![A CSV source selected, with its read options in the inspector](_static/screenshots/screen-overview.png)

An Excel source shows the workbook's sheets with their sizes, the header row it detected (often below a title or a few blank rows), and the cell range being read. A sheet with several blocks of cells, with blank rows between them, holds several tables: the largest is read, **Table** picks another, and **Add the other tables** adds a source for each of the rest, reading the same file. A header over two or three rows (quarters merged over their months) is detected from the merged cells, or set with **Header rows**, and the names are joined (`Q1 Jan`). **Fill merged cells**, on by default, gives every cell of a merged cell its value, so a region merged down its stores is on each row; switched off, the rows below the first read as empty and the Issues panel lists the merged cells. An Access source shows the database's tables (see [Access databases](#access-databases)). An XML source shows its record element and what gets a row of its own (see [XML](#xml)). A fixed-width source shows its first lines on a ruler with the column boundaries (see [Fixed width and pipe tables](#fixed-width-and-pipe-tables)). A Word document, a PDF, an Access database or a zip archive shows which table or file inside it is read, and a log file which shape its lines have.

A file source also has **Path to this file** under *On the runner*: where `puddle-run` finds the file when it runs the project outside the browser (see {doc}`self-hosting`). Left empty, the runner looks for the file by name beside the project file or in a `sources/` folder there.

![An Excel workbook read as a source, with its sheet, header row and cell range](_static/screenshots/sources-excel.png)

## Large files

Files are read from disk in pieces, so a source can be larger than your computer's memory. Above a row threshold (five million rows unless you change **Sample above** in the project's settings) Puddle previews, profiles and checks rules on the first rows of each large source so editing stays fast. The results say when you're looking at a sample, one click runs on the full data, and exports always read everything.

**Keep this result ready**, in the inspector of any node, stores that node's result inside DuckDB so the nodes after it read it rather than re-running everything before it. It's worth turning on after an expensive step, such as a join of two big files.

## Reopening a project

Projects save how to read each file, not the file itself. When you reopen a project, a note headed **Files from last time** lists the files it needs. In Chrome or Edge, Puddle asks once for permission and reconnects every file in one click. The note shows on the canvas and above the query designer, the relationships view and the Schema view, and a source waiting for its file has a **Reconnect** button in the inspector that does the same. If you close the browser's permission prompt without answering, the files keep waiting and the next click asks again. Firefox and Safari can't keep access to files between visits, so the note's button (**Choose 2 files**, say) takes them all in one go: pick every file at once, and each goes to the source with its name (a renamed file goes to the one source of its kind still waiting). You can also choose a file from its own node. Either way, Puddle checks that the file you choose is the one the project was built on. A file that has changed since still connects, with a note that it looks different.
