# Contributing

Thank you for helping to keep the catalog correct. You do not need to write code or JSON.

## Ways to contribute

1. **Use the site.** Every entry page has the links "Edit this entry on GitHub" and "Report a change to this entry". The [form](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/contribute/) prepares a new entry and opens it on GitHub as a pull request or an issue.
2. **Open an issue.** There are [forms](https://github.com/Riigi-Tugiteenuste-Keskus/estonia-public-ai-catalog/issues/new/choose) for new entries, corrections and broken links.
3. **Send a pull request.** Change one file in [data/entries](data/entries). GitHub makes a copy of the repository for you when you edit a file in the browser.

If you work on a listed service, please correct its entry and mention the connection.

## What belongs here

- MCP servers, AI agents, agent skills and assistants, AI applications, models, open data APIs, shared infrastructure, programmes and registers of the Estonian public sector.
- Community projects and services of companies that build on Estonian public data or language resources. They get the scope `community`, and the entry says what is paid.
- Planned, completed and discontinued work, when a public source describes it.

An item needs at least one public source. Other commercial products belong here only through their use in the Estonian public sector. Leave out personal data, credentials and anything that is not public.

## How to write an entry

One entry is one file, `data/entries/<topic>/<id>.json`. Copy a similar entry as a start. Editors that support JSON Schema show hints and errors as you type.

| Field | Rule |
| --- | --- |
| `id` | Lowercase letters, digits and hyphens, made from the name and equal to the file name. It is permanent, because other pages link to it. |
| `description` | One sentence of up to 180 characters that says what the item does. |
| `status` | The stage that the sources support. When they only describe an option, use `documented`. When they are old and say nothing about today, use `historical`. |
| `evidence` | What the sources confirm, with dates. Say so when something could not be confirmed. |
| `access` | Who can use it, how, and with what limits. A shared mailbox of an institution may be named, and the address of a person may not. |
| `mcp` | Only for MCP servers: who runs the server, whether it needs an account, whether it can change data, whether its code is public, and the price. |
| `data_from`, `part_of` | Other entries that the item depends on, by identifier. Name only what the sources say. You may leave these out. |
| `endpoints` | Technical addresses with a type. Write `MCP` for the address of an MCP server, which starts with `https`. |
| `sources` | Official pages first. Put the publisher before the title. |
| `url` | The page that helps a reader most: the repository, the project page or a blog post. |
| `checked` | The day when you compared the entry with its sources. |

Write in English and state facts without ratings. Add the Estonian name in `name_et`. Addresses lead to public pages and hold no keys, and texts have no line breaks. The [data model](docs/data-model.md) describes all fields, and [data/taxonomy.json](data/taxonomy.json) defines the types, stages, scopes, topics and the facts of MCP servers.

## What happens next

Automatic checks validate the entry and build the site. A maintainer reads the sources, may ask questions, and merges the change. The site is updated within minutes after that. The Markdown lists in [catalog](catalog) are generated from the entries, and a maintainer refreshes them, so you do not need to edit them.

## Checking locally

Node.js 22 or later is needed.

```sh
npm ci
npm run validate   # checks the entries
npm run generate   # refreshes the lists
npm start          # shows the site on http://localhost:4173
```

Changes to the code are described in [docs/development.md](docs/development.md).

## Conduct

The project follows a [code of conduct](CODE_OF_CONDUCT.md). By contributing you agree that your contribution is published under the [MIT licence](LICENSE).
