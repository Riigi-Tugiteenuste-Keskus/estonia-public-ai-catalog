# Data portal MCP server

The Information System Authority (RIA) has supported the Model Context Protocol (MCP) in the Estonian data portal since 15 October 2026, according to its [help page on MCP](https://abi.ria.ee/teabevarav/model-context-protocol-mcp-tugi). It presented MCP publicly in a [blog post of 2 December](https://www.ria.ee/blogi/andmete-teabevarav-avas-ukse-tehisintellektile-mcp-lihtsustab-andmete-leidmist). An AI client uses MCP to call a fixed set of tools. Each information holder still decides who can see a dataset and on what terms.

The production server at `https://andmed.eesti.ee/api/mcp` was checked on 14 December 2026 without signing in. It answered `initialize` with HTTP 200 as `text/event-stream` and reported the name `andmete-portaal` and version `1.0.0`. It answers with the protocol version that the client asks for: on 15 December 2026 it did so for four versions, from `2024-11-05` to `2025-11-25`. It listed 15 tools, the same ones as the [access guide in the main branch](https://koodivaramu.eesti.ee/andmete-teabevarav/andmete-portaal-server/-/raw/main/guides/mcp-access.md). The [access guide in the development branch](https://koodivaramu.eesti.ee/andmete-teabevarav/andmete-portaal-server/-/raw/develop/guides/mcp-access.md) also documents `find_information_holders_semantic` and `find_usage_stories_semantic`, which the production server did not list.

## Connect

Public tools need no account or API key. These commands follow [RIA's client guide](https://koodivaramu.eesti.ee/andmete-teabevarav/andmete-portaal-server/-/raw/main/guides/mcp-clients.md).

```sh
# Claude Code
claude mcp add --transport http --scope user andmete-portaal https://andmed.eesti.ee/api/mcp

# Codex
codex mcp add andmete-portaal --url https://andmed.eesti.ee/api/mcp
```

Clients that read a JSON configuration can use this entry:

```json
{
  "mcpServers": {
    "andmete-portaal": {
      "type": "http",
      "url": "https://andmed.eesti.ee/api/mcp"
    }
  }
}
```

The tools of an institution need separate authentication, described in the same guide.

## Tools

<!-- generated:mcpTools -->

| Tool | Access | Purpose |
| --- | --- | --- |
| `find_datasets_semantic` | Public | Searches public catalog records by meaning. |
| `get_dataset_overview` | Public | Returns the description of a chosen dataset. |
| `get_dataset_assets` | Public | Lists the public resources linked to a dataset. |
| `get_dataset_data_preview` | Public | Shows a preview of data from a processed public file, when one exists. |
| `get_distribution_download_link` | Public | Finds the download link of a public distribution. |
| `list_organization_datasets` | Organisation, read | Lists an organisation's records, including drafts. |
| `get_organization_dataset` | Organisation, read | Reads one dataset record of the user's own organisation. |
| `get_organization_resources` | Organisation, read | Lists or opens related resources, including data services, series and vocabularies. |
| `list_organization_files` | Organisation, read | Lists files and shows their processing status. |
| `list_organization_mirroring_jobs` | Organisation, read | Lists metadata synchronisation jobs. |
| `get_organization_mirroring_job` | Organisation, read | Checks the result of a chosen job and its operations. |
| `submit_organization_mirroring_job` | Organisation, write | Submits an asynchronous job that creates, changes or deletes metadata. |
| `upload_organization_file` | Organisation, write | Uploads a file. |
| `replace_organization_distribution_file` | Organisation, write | Replaces the file of a distribution. |
| `delete_organization_file` | Organisation, write | Deletes a file of the organisation. |

<!-- /generated:mcpTools -->

Input schemas of all tools are in [data/data-portal-mcp.json](../data/data-portal-mcp.json).

## One query, step by step

A search for railway data gave different results through semantic search and through REST. Both requests were anonymous. The difference matters when an agent has to decide whether a dataset exists.

| Step | Checked result | What it means for a client |
| --- | --- | --- |
| `find_datasets_semantic` | Intent `transport`, language `en`, limit 1. The search added the filter `itsnap:true`, warned with `LOW_CONFIDENCE_FILTER_MAPPING` and returned no results. | When the answer is empty, look at the filters. |
| [REST search for transport](https://andmed.eesti.ee/api/v3/datasets/search?search=transport&page=1&limit=1) | One record from a list of 51 matches. `metadata.limit` was 20 although one was requested. | Compare the total with the number of rows received. |
| `get_dataset_overview` | The same dataset, requested by UUID with `detailLevel: full`, returned complete metadata. It is also in the [REST record of the railway dataset](https://andmed.eesti.ee/api/v3/datasets/47e7352b-2b1f-4e8c-9ada-c036983727f8). | Use the identifier in later requests, not the title. |
| `get_dataset_assets` | The public JSON distribution had its own `distributionId`. | One dataset can have several files or links. |
| `get_dataset_data_preview` | `isError: false`, but `status: partial`, `mode: link_fallback` and `PARSED_DATA_NOT_AVAILABLE`. | A missing preview does not mean an empty file. |
| `get_distribution_download_link` | File `Railways.json` with a link valid for 3600 seconds. | Store the record and distribution identifiers. Request the temporary link again when needed. |

This is a sample request in an open MCP session. It is a JSON-RPC message, not a REST address.

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "get_dataset_overview",
    "arguments": {
      "datasetIdentifier": "47e7352b-2b1f-4e8c-9ada-c036983727f8",
      "lang": "en",
      "detailLevel": "full"
    }
  }
}
```

## Access and limits

| Use | Authentication and scope | Limits |
| --- | --- | --- |
| Public search | No key | `intent` of 1 to 4000 characters, up to 20 search results or 1000 preview rows at a time |
| Reading as an institution | `mcp:tools organizations:read` | Records of that organisation, including drafts |
| Writing as an institution | `mcp:tools organizations:write` | One file of up to 3 MiB after decoding, 1 to 100 operations in a metadata job. Reading the result also needs the read scope. |
| OAuth in a browser | PKCE with the registered clients `atv-codex`, `atv-claude` and `atv-mcp-remote` | Access token for 5 minutes, rotating refresh token for 30 days, consent until the key expires and for at most a year |
| OAuth between servers | `client_credentials`, with a client tied to the organisation and the key | Access token for 5 minutes, no refresh token |

The rights of an institution come from the membership of the key owner. Logging out of the portal does not cancel rights given with a key, and deleting a key does not stop an asynchronous job that was already accepted. These requirements come from the [access guide in the main branch](https://koodivaramu.eesti.ee/andmete-teabevarav/andmete-portaal-server/-/raw/main/guides/mcp-access.md) and the tool schemas. No requests or changes were made with an institution's account.

## REST API

The [Swagger page of the portal API](https://andmed.eesti.ee/api/dataset-docs/) and its [OpenAPI file](https://andmed.eesti.ee/api/dataset-docs/json) describe 54 address patterns and 57 HTTP operations. A REST `accessToken` does not work in place of an MCP `access_token`. For files, the [REST guide of the portal](https://koodivaramu.eesti.ee/andmete-teabevarav/andmete-portaal-server/-/raw/main/guides/rest-api-examples.md) describes v2 paths, while the published schema also has v3 operations.

## Source code

The [source code of the portal server](https://koodivaramu.eesti.ee/andmete-teabevarav/andmete-portaal-server) describes a NestJS and TypeScript application with PostgreSQL, pgvector and S3-compatible file storage. The MIT licence covers the server code. Each publisher sets the terms of its own data.
