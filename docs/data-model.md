# Data model

Everything in the catalog is plain JSON. One entry is one file, and the files are the only place where entries are edited. The Markdown lists, the website and the downloads are built from them.

## Files

| Path | Content |
| --- | --- |
| [data/entries](../data/entries) | Entries, one file each, in a folder per topic |
| [data/taxonomy.json](../data/taxonomy.json) | Labels and definitions of types, scopes, statuses, topics and the facts of MCP servers |
| [schema/entry.schema.json](../schema/entry.schema.json) | JSON Schema of an entry |
| [data/data-portal-mcp.json](../data/data-portal-mcp.json) | Tools, access rules and limits of the data portal MCP server |
| [data/eesti-ai-2026.json](../data/eesti-ai-2026.json) | Budget lines and next steps of the Eesti.ai projects |
| [data/source-comparison.json](../data/source-comparison.json) | Comparison of seven data sources |
| [data/mcp-checks.json](../data/mcp-checks.json) | What the MCP servers answered when they were last recorded |
| [data/link-checks.json](../data/link-checks.json) | Hosts that give no answer to the link check, with the day when a browser opened them |
| [data/search-terms.json](../data/search-terms.json) | Estonian words for the topics, organisations and scopes of the entries, used by the search |
| [data/registers](../data/registers) | Snapshots of the data portal registers and of AI use case registers |
| [data/organisations.json](../data/organisations.json) | Estonian and English names of organisations, for the registers and the search |

## Entry

| Field | Required | Meaning |
| --- | --- | --- |
| `$schema` | no | Relative path to the schema, which lets an editor check the file |
| `id` | yes | Permanent identifier in lowercase letters, digits and hyphens, made from the name and equal to the file name |
| `name` | yes | Name in English or the product name |
| `name_et` | no | Estonian name, when it differs |
| `org` | yes | Responsible organisations or authors, separated by commas, each with its short form in brackets where it has one |
| `kind` | yes | Type of the item |
| `scope` | yes | Who stands behind it |
| `status` | yes | Stage that the sources support |
| `date` | yes | Date of the cited event, data or source, as precise as the source allows. `null` when the source gives none |
| `checked` | yes | Date when the entry was last compared with its sources |
| `url` | yes | Main page for people |
| `description` | yes | One factual sentence of up to 180 characters |
| `evidence` | yes | What the sources confirm |
| `access` | yes | Who can use it and how. `null` when the sources do not say. It may name a shared mailbox of an institution, and never the address of a person |
| `license` | yes | Licence named by the source. `null` does not mean that there are no limits |
| `formats` | yes | Formats and protocols. An MCP server with a public address has `Streamable HTTP` here |
| `mcp` | MCP servers | How the server can be used, see below |
| `endpoints` | yes | Technical addresses, each with a type. The type `MCP` is the address of an MCP server, starts with `https` and occurs once at most |
| `data_from` | no | Identifiers of the entries whose data the item uses |
| `part_of` | no | Identifiers of the larger systems or programmes that the item belongs to |
| `sources` | yes | At least one source, official ones first |

The folder sets the topic. Texts have no line breaks and no characters that cannot be seen, and an address in them follows the same rules as the address fields: a public host, and no key or password. `date` is not the date of last use. `operational` means that a source describes current use, `documented` that a source documents the option, and `historical` that it is an earlier example.

Components, services and programmes are separate entries, so the number of entries is not the number of AI projects in Estonia.

## MCP servers

Every MCP server has these five facts under `mcp`, so that servers can be compared and filtered. `access` explains them in words.

<!-- generated:mcpFacts -->

| Field | Value | Meaning |
| --- | --- | --- |
| `deployment` | `remote` | The provider runs the server, so requests leave your own network. |
| `deployment` | `self-hosted` | You install the server and run it yourself. |
| `deployment` | `both` | The provider runs a server, and you can also run one yourself. |
| `authentication` | `none` | All tools work without an account or a key. |
| `authentication` | `optional` | Some tools work for everyone, and the others need an account or a key. |
| `authentication` | `required` | No tool works without an account or a key. |
| `operations` | `read` | The tools read data and do not change it. Sending feedback to the provider does not count as a change. |
| `operations` | `read-write` | Some tools add, change or delete data in the system behind the server. |
| `source_code` | `open` | The code is public, and a licence allows others to reuse it. |
| `source_code` | `public` | The code can be read, but no licence allows others to reuse it. |
| `source_code` | `not-found` | No public code of the server was found. |
| `price` | `free` | The server can be used free of charge. |
| `price` | `partly-paid` | Some use is free, and the rest needs a paid plan. |
| `price` | `paid` | The server can be used only for a fee. |

<!-- /generated:mcpFacts -->

The facts describe what the sources say. They do not judge the safety of a server. For an entry that has ended, they describe the code or the service as it was left.

## Connections

`data_from` names the entry of the register or collection whose data the item reads or passes on while it works. When the sources say which interface is used and that interface has an entry, it names that entry. Otherwise it names every entry of the register. Material that only went into building the item, such as texts for a language tool, is named in `evidence` and not here.

`part_of` names a system or a programme that the item belongs to or was made for. The connections are not complete, and a missing one says nothing. Each connection is written once, in the entry that depends on the other one, and the build adds the opposite direction.

## Fields that the build adds

The downloads have more fields than the files. Nobody writes these by hand. In the downloads every item also has `data_from` and `part_of`, as empty lists when its file names none.

| Field | Meaning |
| --- | --- |
| `section`, `page` | Topic and page of the entry |
| `used_by` | Entries that name this one in `data_from` |
| `parts` | Entries that name this one in `part_of` |
| `keywords` | Other words for a search, mostly in Estonian |
| `mcp_check` | What an MCP server with a public address answered to a client without an account, with the names of its tools and the date |

## Downloads

The site publishes the compiled files.

- [catalog.json](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog.json) has all entries with labels and the structured reports. [Its schema](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/schema/catalog.schema.json) is checked at every build.
- `entry.json` next to every entry page has one entry, for example [the one of the data portal MCP server](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/data-portal-mcp/entry.json).
- [catalog.csv](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog.csv) has most fields of the entries as a table in UTF-8, without `used_by`, `parts`, `keywords` and `mcp_check`. A cell that a spreadsheet could read as a formula starts with an apostrophe.
- [llms.txt](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/llms.txt) is an index for language models.

## Versions

`metadata.version` is the version of the catalog, and `metadata.revision` the Git commit that the file was built from. To cite or repeat a result, keep both.

- The first number changes when a program that reads the downloads has to be changed, for example after a field was removed.
- The second number changes when fields, types or pages are added.
- The third number stands for corrections.

Identifiers and the addresses of entry pages stay the same. New entries can appear at any time, and new values of `kind` and `status` with the second number. The schema accepts only the fields and values that it names, so a program that checks the downloads against it should read the schema from its address every time, or accept what it does not know.

## Examples

Set the address once:

```sh
CATALOG=https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog
```

MCP servers of the Estonian state, without EU and community servers:

```sh
curl -s $CATALOG/catalog.json | jq '.items[] | select(.kind == "mcp" and .scope == "state") | {name, endpoints}'
```

MCP servers in use that work without an account, only read data and can run on your own server:

```sh
curl -s $CATALOG/catalog.json | jq -r '.items[] | select(.mcp and .status == "operational") | select(.mcp.authentication != "required" and .mcp.operations == "read" and .mcp.deployment != "remote") | [.name, .url] | @tsv'
```

Everything that uses the open data of the Public Procurement Register:

```sh
curl -s $CATALOG/catalog/public-procurement-register-open-data/entry.json | jq .used_by
```

Public tools of the data portal MCP server that were tested anonymously:

```sh
curl -s $CATALOG/catalog.json | jq -r '.data_portal_mcp.tools[] | select(.tested) | .name'
```

High-value datasets with public access, and their licences, from a clone of the repository:

```sh
jq -c 'select(.hvd and .access == "PUBLIC") | {title, url, licenses}' data/registers/datasets.jsonl
```

Sum of the Eesti.ai budget lines in euros:

```sh
curl -s $CATALOG/catalog.json | jq '[.eesti_ai.projects[].planned_2026_eur] | add'
```
