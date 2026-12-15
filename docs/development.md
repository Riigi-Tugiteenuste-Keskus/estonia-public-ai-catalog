# Development

The catalog is data first. JSON files are edited by people, and everything else is built from them with plain Node.js scripts. Node.js 22 or later is needed.

## Principles

- GitHub is the only place where the project lives. Actions check and build it, and Pages serves files. There is no server, database, account or cookie of its own.
- The site works without any other service. Addresses of others are checked in workflows, and a service that is down never stops the publishing.
- Every statement rests on a public source, and official services stay apart from those of others.
- Automatic checks report. A person decides and changes the entry.
- The catalog describes services and links to them. It does not call their tools, act for anyone or ask for passwords.
- A new part has to be worth its upkeep. Information is written once, and everything that follows from it is generated.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Builds the site and serves it on `http://localhost:4173`, under the same path as GitHub Pages |
| `npm run validate` | Checks entries against the schema and the catalog rules |
| `npm run generate` | Refreshes the lists in `catalog/` and the generated blocks in `README.md` and `docs/` |
| `npm run build` | Writes the site to `_site` |
| `npm test` | Runs the tests, which also build the site and follow its internal links |
| `npm run lint` | Checks the style and common mistakes in JavaScript, CSS and JSON |
| `npm run format` | Formats the code and fixes what can be fixed automatically |
| `npm run check` | Runs the linter, validation, the check of generated lists and the tests |
| `npm run check:links` | Requests every external link |
| `npm run check:mcp` | Compares the MCP servers with `data/mcp-checks.json` |
| `npm run check:age` | Lists active entries that nobody has compared with their sources for half a year |
| `npm run sync:mcp` | Records what the MCP servers answer now |
| `npm run sync:portal` | Refreshes the data portal registers from the public APIs |

## Structure

| Path | Role |
| --- | --- |
| `data/`, `schema/` | Source of truth, described in the [data model](data-model.md) |
| `docs/` | Guides. All except this page are also on the site |
| `catalog/` | Generated lists |
| `lib/` | Loading, validation, Markdown, exports, links and the data portal client |
| `scripts/` | One file per command |
| `site/pages/` | One module per page type |
| `site/assets/` | Style sheet, fonts, icons and browser scripts |
| `test/` | Tests for the built-in Node.js test runner |

## How it works

1. `lib/catalog.js` reads the entry files. The folder of a file sets its topic. `lib/enrich.js` adds what follows from other files: connections in the opposite direction, words for the search and the answers of MCP servers.
2. `lib/validate.js` checks the files with the JSON Schema, and adds rules that a schema cannot express, such as unique names.
3. `lib/markdown.js` writes the lists, and fills the blocks between `<!-- generated:name -->` and `<!-- /generated:name -->`.
4. `scripts/build-site.js` validates the entries, and then renders the pages, the search indexes of the registers and the download files. `lib/published-schema.js` makes the schema of `catalog.json` from the one of the entries, and the build stops when the file does not follow it.

Pages are complete without JavaScript. Browser scripts add filters, copy buttons and the contribution form. Registers are the exception, because their indexes are loaded and searched in the browser.

Templates use the `html` tag from `site/html.js`, which escapes every value. Text from registers reaches the page only through `textContent`. Guides are written in Markdown, and raw HTML in them is shown as text. The content security policy blocks inline code and other hosts. Data files are published by name, so a new one has to be added to the build.

Links to other sites open in a new tab, which `site/external-links.js` adds to every finished page.

The limits of the contribution form come from the JSON Schema, and the form and the validator share their rules for texts, dates and addresses in `site/assets/scripts/entry.js`. Filters use readable values in the address, so that shared links survive a refresh of the registers.

The search looks at names, organisations, descriptions, formats, sites and Estonian words. A row of `data/search-terms.json` adds its words under `also` to every entry whose name or description has one of the `words`. Estonian names of institutions come from `data/organisations.json`, and an entry is also found under the words of the registers in its `data_from`. The best match comes first: the exact name, then words of the name, then the organisation. Among equals, public bodies come first, and then the entries that most others are connected to.

## Packages and workflows

The site ships no packages. Development uses [Ajv](https://ajv.js.org/) for the schema, [Marked](https://marked.js.org/) for the guides and [Biome](https://biomejs.dev/) for formatting and linting.

- `.npmrc` stops packages from running code of their own during installation, and a test checks that all of them come from the npm registry.
- GitHub Actions are pinned to a commit, with the version next to it. They have read access only, apart from the job that deploys the site.
- The site is deployed only when its tests pass.
- Dependabot proposes updates of packages and actions once a month, a week after their release at the earliest. A maintainer reviews and merges them.
- `.nvmrc` sets the Node.js version of the workflows, which is the current long-term support release.

## Visual rules

- Blue marks only what can be clicked.
- Sections are separated by the change of surface: white, light grey and near black.
- Cards have a thin border and no shadow.
- Status is always written as text, never shown by colour alone.

The site follows WCAG 2.2 level AAA, and the [accessibility page](accessibility.md) names its limits.

- Text has a contrast of at least 7 to 1, and borders of controls 3 to 1. A test checks the colours in the style sheet.
- Links and buttons react to at least 44 by 44 pixels, apart from links inside sentences.
- Text sizes are in `rem`, the line height is 1.5, and `--measure` keeps lines under 80 characters.
- A link makes sense without the text around it. Links to other sites say that they open a new tab.
- Small screens show the same content in the same order. Nothing sticks to the edge of the window, because it could cover the element with the focus.
- New abbreviations belong in the [list of terms](glossary.md).

## Maintenance

**After merging an entry.** Run `npm run generate` and commit the refreshed lists. The site does not wait for this, as it is built from the entries on every push. The checks remind you when the lists are out of date, and fail when a pull request edits them by hand.

**Refreshing the registers.** Run `npm run sync:portal`. It takes a minute or two. Review the difference, and update the counts in [dataset-register.md](dataset-register.md). `data/organisations.json` holds the English names of publishers. Add new ones there and run the command again.

**MCP servers.** Every Monday a workflow asks the servers for their names and tools. It signs in nowhere and calls no tool. It fails when a server does not answer, asks for an account for the first time, or has other tools than in [mcp-checks.json](../data/mcp-checks.json). Look at the change, correct the entry, run `npm run sync:mcp` and commit the new record. Run it also after adding a server. When the data portal has new tools, [data-portal-mcp.json](../data/data-portal-mcp.json) and the [guide](data-portal-mcp.md) need them as well, and a test reminds you.

**Links and age.** Once a month a workflow checks external links, and lists active entries that were last compared with their sources more than 180 days ago. After comparing an entry, set `checked` to the day when you did it. A passed automatic check is no reason to change that date.

**Workflows on a schedule.** GitHub stops them in a repository without any activity for 60 days. The Actions tab then offers to turn them on again.

**Versions.** `CHANGELOG.md`, `package.json`, `package-lock.json` and `CITATION.cff` name the version, and the [data model](data-model.md#versions) says what its numbers mean. In `CITATION.cff`, `cff-version` belongs to the file format and stays.

**Publishing.** Every push to the main branch deploys the site with GitHub Actions. The public address is the `homepage` in `package.json`. Change it there when the site moves, and replace the old address in `README.md`, `docs/` and `.github/`.
