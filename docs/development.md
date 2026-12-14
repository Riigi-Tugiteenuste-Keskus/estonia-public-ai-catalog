# Development

The catalog is data first. JSON files are edited by people, and everything else is built from them with plain Node.js scripts. Node.js 22 or later is needed.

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
| `npm run check:links` | Requests every external link, and asks MCP servers as an MCP client does |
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

1. `lib/catalog.js` reads the entry files. The folder of a file sets its topic.
2. `lib/validate.js` checks them with the JSON Schema, and adds rules that a schema cannot express, such as unique names.
3. `lib/markdown.js` writes the lists, and fills the blocks between `<!-- generated:name -->` and `<!-- /generated:name -->`.
4. `scripts/build-site.js` validates the entries, and then renders the pages, the search indexes of the registers and the download files.

Pages are complete without JavaScript. Browser scripts add filters, copy buttons and the contribution form. Registers are the exception, because their indexes are loaded and searched in the browser.

Templates use the `html` tag from `site/html.js`, which escapes every value. Text from registers reaches the page only through `textContent`. Guides are written in Markdown, and raw HTML in them is shown as text. The content security policy blocks inline code and other hosts. Data files are published by name, so a new one has to be added to the build.

Links to other sites open in a new tab, which `site/external-links.js` adds to every finished page.

The limits of the contribution form come from the JSON Schema, and the form and the validator share their text rules in `site/assets/scripts/entry.js`. Filters use readable values in the address, so that shared links survive a refresh of the registers.

## Packages and workflows

The site ships no packages. Development uses [Ajv](https://ajv.js.org/) for the schema, [Marked](https://marked.js.org/) for the guides and [Biome](https://biomejs.dev/) for formatting and linting.

- `.npmrc` stops packages from running code of their own during installation, and a test checks that all of them come from the npm registry.
- GitHub Actions are pinned to a commit, with the version next to it. They have read access only, apart from the job that deploys the site.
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

**Checking the MCP server.** Compare the answer of `tools/list` with [data-portal-mcp.json](../data/data-portal-mcp.json), and update the file and the [guide](data-portal-mcp.md).

**Links.** A workflow checks external links once a month. Run it by hand from the Actions tab at any time.

**Publishing.** Every push to the main branch deploys the site with GitHub Actions. The public address is the `homepage` in `package.json`. Change it there when the site moves, and replace the old address in `README.md`, `docs/` and `.github/`.
