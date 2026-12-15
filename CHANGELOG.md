# Changelog

Changes to the structure of the data, the site and the registers. Changes to single entries are in the commit history.

## 1.3.0 - 2026-12-14

- MCP servers have five facts that can be compared: who runs the server, whether it needs an account, whether it can change data, whether its code is public, and the price. The catalog page filters by them.
- Entries can name the registers whose data they use and the systems that they belong to. The pages show these connections in both directions.
- The search understands Estonian words and names of institutions, and puts the best match first. Short words such as "RIA" have to begin a word.
- The catalog records what 14 MCP servers answer, such as the names of their tools, and a workflow compares it every week.
- `catalog.json` follows a schema of its own, which the build checks. It also names the version and the commit. Its `metadata.schema` now leads to this new schema.
- Every entry page has its data as `entry.json`, and `catalog.csv` has more columns at the end.
- Impossible dates and addresses with keys or signatures are rejected, also in the contribution form.
- The site is published only when its tests pass. A monthly list names entries that are due for a review.

## 1.2.1 - 2026-12-14

- The entries added in 1.2.0 were compared with their sources a second time, also with the source code. They say more about limits, personal data and what is paid.
- The Pipeworx adapters have the stage "In use", like the other MCP servers that answered when they were checked.
- The link check accepts sites that answer only after they have set a cookie.

## 1.2.0 - 2026-12-14

- Agent skills have a type and a topic of their own.
- 23 new entries: 17 community MCP servers, four agent skills and two procurement services. The catalog now has 190 entries in 18 topics.
- The search of the catalog also finds entries by the site that they are on, such as riigihanked.riik.ee.
- The comparison of data sources names the community MCP servers that reach each source, also in catalog.json.
- The rules for contributions say when the service of a company belongs in the catalog.
- The link check asks MCP servers as an MCP client does, because some of them answer nothing else.

## 1.1.1 - 2026-12-14

- Links to other sites keep characters such as "&" whole when the text is a long address.
- The local preview sends compressed files only to programs that ask for them.
- A character that does not exist in the export of the data portal no longer stops a refresh.

## 1.1.0 - 2026-12-14

- The site is built to meet WCAG 2.2 level AAA, with stronger contrast, larger areas for links and buttons, shorter lines and more space. A new page names the known limits.
- A list of terms explains the words and abbreviations of the catalog.
- Entry pages describe the item in plain words, and every page shows its place in the site.
- Tables turn into blocks on phones, and phones show the same links as large screens.
- The text follows the size that is set in the browser.
- Register pages load their large index after the page is shown, and keep the place of the reader.
- Pages send no referrer to other sites.
- Entries with an incomplete address, a password in the address or a host in a local network are rejected.
- Free text in the register of data services is cleaned like all other descriptions.

## 1.0.1 - 2026-12-14

- Links to other sites open in a new tab.
- Filters of the registers use names in the address, so that shared links survive a refresh.
- The contribution form has the same limits as the checks, and points out half-filled rows.
- Register pages keep what is typed while they load, and say when the register could not be loaded.
- A refresh of the registers stops when the data portal returns incomplete data.
- Raw HTML in guides is shown as text, and only known data files are published.
- Email addresses written in the form "name [at] example.org" are removed from the registers.

## 1.0.0 - 2026-12-14

First public release.

- 167 entries in 17 topics, checked by 14 December 2026
- JSON Schema, validation and generated Markdown lists
- Website with search, filters, entry pages, guides and a contribution form
- Register snapshots: 8494 datasets, 55 data services, 122 information holders and 141 usage stories of the Estonian data portal, and 260 AI use case records
- Seven guides on MCP, data sources, agents, Eesti.ai projects and the registers
