# Changelog

Changes to the structure of the data, the site and the registers. Changes to single entries are in the commit history.

## 1.3.3 - 2026-12-15

- 3,605 links from the registers to pages of the data portal open again. The portal reads a bare bracket in an address as the start of a second route and shows an error page, so the registers now write the names of pages as the portal's own links do, with brackets as `%28` and `%29`.

## 1.3.2 - 2026-12-15

- The link check tells a host that gives no answer apart from a broken link, and its report says which links need a look. After a person has opened such a host in a browser and written it into `data/link-checks.json`, its silence passes for 180 days.
- An address without `//` after `https:` is rejected also in the files of the reports. The MCP check asks a server once when its address or its answer breaks a rule of the check.

## 1.3.1 - 2026-12-15

- The Copy button of a technical address copies the address alone. Since 1.1.0 it also copied a hint for screen readers. Screen readers can tell the Copy buttons of a page apart by a label or by their place.
- A year, a month, a stage or a type in the search finds the entries that show it on their card. A term such as ".ee" is found inside words. A search within filters chooses its way of matching among the filtered entries, so `type=mcp` with "kratt" finds Ärikratt MCP.
- The Back button restores the filters of the catalog in every browser. A question about MCP servers in an address counts only together with that type.
- The search of a register finds an identifier as a whole or by its first eight characters, and no longer by short pieces.
- Estonian search words fit whole words, organisations and scopes. "EMTA" and "omavalitsus" no longer reach entries that only mention a tax or a city.
- Entry texts may hold no line breaks, hidden characters or words in two alphabets. Addresses with local names or with keys in the path are rejected, also inside sentences, and the address of an MCP server has to start with `https`.
- The schema of an entry itself says that only MCP servers have the facts of one, and refuses an empty licence and repeated sources. The schema of `catalog.json` describes every field of `metadata`.
- The link check and the MCP check send requests only to public addresses. The link check follows redirects one by one, and the MCP check follows none. The MCP check keeps the record of a server that does not answer, records tools only by names in the form that the protocol recommends, and notes when their descriptions change.
- A pull request fails when it changes a generated list or block by hand, and only gets a warning for lists that it left alone. On the main branch every list has to be up to date.
- 81 entries have one way of writing organisations, scopes, formats, licences and types of addresses. The Eesti.ai entries are dated 10 December 2026.
- The registers lost three repeated publisher names. A refresh removes more forms of contact details, and stops when the portal answers with an empty list.
- The list of terms explains about 30 more words and short forms.

## 1.3.0 - 2026-12-15

- MCP servers have five facts that can be compared: who runs the server, whether it needs an account, whether it can change data, whether its code is public, and the price. The catalog page filters by the first four, and by servers of public bodies.
- Entries can name the registers whose data they use and the systems that they belong to. The pages show these connections in both directions.
- The search also finds entries by Estonian words and by the Estonian names of institutions, and sorts the results by how well they match. Short words such as "RIA" have to begin a word.
- The catalog records what 14 MCP servers answer to a client without an account: 12 list their tools and 2 ask for a sign-in. A workflow compares it every week, and their addresses left the monthly link check.
- Items in `catalog.json` have the new fields `mcp`, `data_from`, `part_of`, `used_by`, `parts`, `keywords` and `mcp_check`. `source_comparison.sources[].community_mcp` is now made from `data_from`, so some of its lists changed.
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
