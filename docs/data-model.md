# Data model

Everything in the catalog is plain JSON. One entry is one file, and the files are the only place where entries are edited. The Markdown lists, the website and the downloads are built from them.

## Files

| Path | Content |
| --- | --- |
| [data/entries](../data/entries) | Entries, one file each, in a folder per topic |
| [data/taxonomy.json](../data/taxonomy.json) | Labels and definitions of types, scopes, statuses and topics |
| [schema/entry.schema.json](../schema/entry.schema.json) | JSON Schema of an entry |
| [data/data-portal-mcp.json](../data/data-portal-mcp.json) | Tools, access rules and limits of the data portal MCP server |
| [data/eesti-ai-2026.json](../data/eesti-ai-2026.json) | Budget lines and next steps of the Eesti.ai projects |
| [data/source-comparison.json](../data/source-comparison.json) | Comparison of seven data sources, and the community MCP servers that reach them |
| [data/registers](../data/registers) | Snapshots of the data portal registers and of AI use case registers |
| [data/organisations.json](../data/organisations.json) | English names of organisations in the registers |

## Entry

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Permanent identifier in English, equal to the file name |
| `name` | yes | Name in English or the product name |
| `name_et` | no | Estonian name, when it differs |
| `org` | yes | Responsible organisations or authors |
| `kind` | yes | Type of the item |
| `scope` | yes | Who stands behind it |
| `status` | yes | Stage that the sources support |
| `date` | yes | Date of the cited event, data or source, as precise as the source allows. `null` when the source gives none |
| `checked` | yes | Date when the entry was last compared with its sources |
| `url` | yes | Main page for people |
| `description` | yes | One factual sentence of up to 180 characters |
| `evidence` | yes | What the sources confirm |
| `access` | yes | Who can use it and how. `null` when the sources do not say |
| `license` | yes | Licence named by the source. `null` does not mean that there are no limits |
| `formats` | yes | Formats and protocols |
| `endpoints` | yes | Technical addresses |
| `sources` | yes | At least one source, official ones first |

The folder sets the topic. `date` is not the date of last use. `operational` means that a source describes current use, `documented` that a source documents the option, and `historical` that it is an earlier example.

Components, services and programmes are separate entries, so the number of entries is not the number of AI projects in Estonia.

## Downloads

The site publishes the compiled files.

- [catalog.json](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog.json) has all entries with labels and the structured reports.
- [catalog.csv](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog.csv) has the entries as a table in UTF-8.
- [llms.txt](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/llms.txt) is an index for language models.

## Examples

Set the address once:

```sh
CATALOG=https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog
```

MCP servers of the Estonian state, without EU and community servers:

```sh
curl -s $CATALOG/catalog.json | jq '.items[] | select(.kind == "mcp" and .scope == "state") | {name, endpoints}'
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
