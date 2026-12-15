<a href="https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.svg">
    <img src=".github/assets/banner-light.svg" alt="Estonia Public AI Catalog. MCP servers, AI agents, open data and AI projects of the Estonian public sector." width="100%">
  </picture>
</a>

# Estonia Public AI Catalog

[![Checks](https://github.com/Riigi-Tugiteenuste-Keskus/estonia-public-ai-catalog/actions/workflows/checks.yml/badge.svg)](https://github.com/Riigi-Tugiteenuste-Keskus/estonia-public-ai-catalog/actions/workflows/checks.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-0066cc)](LICENSE)

A structured catalog of MCP servers, AI agents, open-data APIs and AI projects of the Estonian public sector. Each entry is one JSON file that names its sources, stage and access terms.

**[Browse the catalog](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/)** | [Add an entry](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/contribute/) | [Report a problem](https://github.com/Riigi-Tugiteenuste-Keskus/estonia-public-ai-catalog/issues/new/choose) | [Download JSON](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog.json)

## Connect an AI client to Estonian public data

The [Estonian data portal](https://andmed.eesti.ee/) runs an official MCP server. Its public tools need no account or key.

```sh
# Claude Code
claude mcp add --transport http --scope user andmete-portaal https://andmed.eesti.ee/api/mcp

# Codex
codex mcp add andmete-portaal --url https://andmed.eesti.ee/api/mcp
```

Then ask for something concrete, for example "Find a public dataset about public transport stops and show its files". The [guide](docs/data-portal-mcp.md) covers all tools, the limits, and what to watch for in the answers.

## MCP servers

Servers with the scope Community are unofficial. Their authors have no mandate from the data owner.

<!-- generated:mcpServers -->

| Server | Published by | Scope | Address | Account or key | Stage |
| --- | --- | --- | --- | --- | --- |
| [Estonian data portal MCP server](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/data-portal-mcp/) | Information System Authority (RIA) | State | `https://andmed.eesti.ee/api/mcp` | Needed for some tools | In use |
| [Waldur remote MCP server](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/waldur-mcp/) | University of Tartu, OpenNode | Other public body | [See documentation](https://docs.waldur.com/latest/admin-guide/mcp-server/) | Needed | Documented |
| [Interoperability Test Bed MCP server](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/eu-interoperability-test-bed-mcp/) | European Commission, DIGIT | European Union | `https://www.itb.ec.europa.eu/mcp` | Not needed | In use |
| [STAC API MCP server](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/jrc-stac-api-mcp/) | European Commission, Joint Research Centre (JRC) | European Union | [See documentation](https://code.europa.eu/jrc-dais/mcp-servers/stac-api-mcp-server) | Not needed | Documented |
| [@estonia-ai-kit/open-data-mcp-server](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/estonia-ai-kit-statistics-mcp/) | Stefano Amorelli, Estonia AI Kit | Community | [See documentation](https://github.com/stefanoamorelli/estonia-ai-kit/tree/main/mcp/open-data) | Not needed | In development |
| [@estonia-ai-kit/rik-mcp-server](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/estonia-ai-kit-business-register-mcp/) | Stefano Amorelli, Estonia AI Kit | Community | [See documentation](https://github.com/stefanoamorelli/estonia-ai-kit/tree/main/mcp/rik) | Not needed | In development |
| [Ansvar MCP servers for Estonia](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/ansvar-estonian-mcp-servers/) | Ansvar Systems AB | Community | [See documentation](https://github.com/Ansvar-Systems/Estonian-law-mcp) | Not needed | Discontinued |
| [Ärikratt MCP](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/arikratt-mcp/) | R-53 OÜ | Community | `https://arikratt.ee/mcp` | Needed | In use |
| [ariregister-mcp](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/ariregister-mcp/) | Andry Pedak | Community | [See documentation](https://github.com/aanndryyyy/ariregister-mcp) | Needed for some tools | Documented |
| [Dokumendiregister MCP](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/dokumendiregister-mcp/) | Nimistu MTÜ | Community | `https://dokumendiregister.ee/api/dokreg-mcp/mcp` | Not needed | In use |
| [e-arveldaja MCP server](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/e-arveldaja-mcp/) | Indrek Seppo | Community | [See documentation](https://github.com/iseppo/e-arveldaja-mcp) | Needed | In development |
| [e-Financials MCP by Werkstatt](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/e-financials-mcp/) | Werkstatt OÜ | Community | `https://werkzeug.ee/mcp` | Needed | In use |
| [Eesti Data MCP](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/eesti-data-mcp/) | Ando Kivilaid | Community | `https://eesti-data.myservice.ee/mcp` | Not needed | In use |
| [Eesti.ai events MCP by dustinest](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/eesti-ai-events-mcp/) | Margus Rebane | Community | [See documentation](https://github.com/dustinest/eesti_ee_ai_mcp) | Not needed | Documented |
| [Ekilex MCP](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/ekilex-mcp/) | TisteAI | Community | [See documentation](https://github.com/TisteAI/ekilex_mcp) | Needed | Documented |
| [Estonian Transport MCP](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/estonian-transport-mcp/) | Allan Rank | Community | [See documentation](https://github.com/a-rank/estonian-transport-mcp) | Not needed | Documented |
| [estonian-mcp](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/estonian-mcp/) | Silly Geese Solutions | Community | `https://estonian-mcp.fly.dev/mcp` | Not needed | In use |
| [Lahend MCP](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/lahend-mcp/) | Nimistu MTÜ | Community | `https://lahend.ee/api/lahend-mcp/mcp` | Not needed | In use |
| [minutark.ee Riigi Teataja MCP server](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/minutark-mcp/) | Teststuff OÜ | Community | `https://mcp.minutark.ee/` | Not needed | In use |
| [Nimistu MCP](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/nimistu-mcp/) | Nimistu MTÜ | Community | `https://nimistu.ee/api/mcp` | Not needed | Pilot |
| [RHR MCP by Margus Liinev](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/margusliinev-rhr-mcp/) | Margus Liinev | Community | [See documentation](https://github.com/margusliinev/rhr-mcp) | Not needed | Documented |
| [Riigi Teataja MCP adapter by Pipeworx](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/pipeworx-riigi-teataja-mcp/) | Pipeworx | Community | `https://gateway.pipeworx.io/estonia-law/mcp` | Not needed | In use |
| [Riigi Teataja MCP by dustinest](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/dustinest-riigi-teataja-mcp/) | Margus Rebane | Community | [See documentation](https://github.com/dustinest/riigiteataja_ee_ai_mcp) | Not needed | Documented |
| [Riigi Teataja MCP by OJHela](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/ojhela-riigi-teataja-mcp/) | OJHela | Community | [See documentation](https://github.com/OJHela/riigiteataja-mcp) | Not needed | Documented |
| [Riigi Teataja Offline](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/riigi-teataja-offline/) | HeaNimi | Community | [See documentation](https://github.com/HeaNimi/riigiteataja-offline) | Not needed | Documented |
| [Riigikogu MCP adapter by Pipeworx](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/pipeworx-riigikogu-mcp/) | Pipeworx | Community | `https://gateway.pipeworx.io/riigikogu-ee/mcp` | Not needed | In use |
| [RIK MCP by Margus Liinev](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/margusliinev-rik-mcp/) | Margus Liinev | Community | [See documentation](https://github.com/margusliinev/rik-mcp) | Not needed | Documented |
| [South Estonian MCP](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/south-estonian-mcp/) | Leo-Martin Pala | Community | [See documentation](https://github.com/south-estonian-nlp/south-estonian-mcp) | Not needed | Documented |
| [Statistics Estonia MCP adapter by Pipeworx](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/pipeworx-statistics-estonia-mcp/) | Pipeworx | Community | `https://gateway.pipeworx.io/stat-ee/mcp` | Not needed | In use |
| [TED MCP](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/ted-mcp/) | Pearls and Roses OÜ | Community | `https://ted-mcp.eu/mcp` | Needed for some tools | In use |

<!-- /generated:mcpServers -->

## What is in the catalog

<!-- generated:typeCounts -->

| Type | Entries | What it covers |
| --- | ---: | --- |
| [Data sources](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/?type=data) | 55 | A data source is a place to get data, as a file or straight into another program. |
| [AI applications](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/?type=ai) | 40 | An AI application is a program or a project that uses AI for a set task. |
| [MCP servers](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/?type=mcp) | 30 | An MCP server lets an AI tool read data or do tasks in another system. |
| [Infrastructure](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/?type=infra) | 22 | Infrastructure is a shared system that other services are built on. |
| [Programmes](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/?type=programme) | 16 | A programme is a plan, a grant or training that helps others to use data and AI. |
| [Assistants](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/?type=assistant) | 9 | An assistant is a program that people talk or write to. |
| [Models](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/?type=model) | 6 | A model is the part of an AI system that has learned from data. This type also covers studies of models. |
| [Registers](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/?type=inventory) | 6 | A register is a list of other items, such as datasets or AI projects. |
| [Agent skills](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/?type=skill) | 4 | An agent skill is a set of instructions that teaches an AI agent how to do one kind of task. |
| [Agents](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog/?type=agent) | 2 | An agent is a program that plans steps and uses tools to reach a goal. |

<!-- /generated:typeCounts -->

Components, services and programmes are separate entries, so these numbers are not a count of AI projects in Estonia.

### Topics

<!-- generated:topics -->

| Topic | Entries | What it covers |
| --- | ---: | --- |
| [Estonian data portal](catalog/data-portal.md) | 6 | The portal at andmed.eesti.ee, its MCP server and APIs. |
| [Waldur and EU MCP servers](catalog/public-mcp-servers.md) | 3 | MCP servers published by a university partnership and by EU institutions. |
| [Community MCP servers](catalog/community-mcp-servers.md) | 26 | Unofficial MCP servers over Estonian and EU public data and language tools. |
| [Agent skills](catalog/agent-skills.md) | 4 | Instructions with which AI agents use Estonian public data and services. |
| [Bürokratt and agents](catalog/assistants.md) | 8 | Bürokratt, its components and work on agent authority. |
| [Eesti.ai projects](catalog/eesti-ai.md) | 15 | The 15 projects in the 2026 summary of the Government Office. |
| [Innovation fund projects](catalog/innovation-fund.md) | 5 | Data and AI projects funded in the autumn 2025 round. |
| [Programmes and shared tools](catalog/programmes.md) | 10 | Strategies, grants, advice, test environments and code repositories. |
| [Language technology and models](catalog/language-technology.md) | 9 | Translation, speech, language models and benchmarks for Estonian. |
| [Education, research and culture](catalog/education-and-culture.md) | 9 | AI in schools, universities, libraries, museums and archives. |
| [Health, employment and social services](catalog/health-and-social.md) | 8 | Decision support, medical imaging and health data projects. |
| [Law and public administration](catalog/law-and-administration.md) | 9 | AI in courts, parliament, tax, customs and statistics. |
| [Environment, agriculture and energy](catalog/environment-and-transport.md) | 7 | Remote sensing, mapping, weather and power grid projects. |
| [Cities and municipalities](catalog/local-government.md) | 21 | Pilots, digital twins and open data of Tallinn, Tartu and Pärnu. |
| [Business, law and public finance data](catalog/business-and-finance.md) | 17 | Company, tax, statistics, legislation, election and procurement data. |
| [Spatial, weather and mobility data](catalog/geospatial-and-weather.md) | 13 | Maps, addresses, elevation, environment, transport and energy data. |
| [Health, education and culture data, data exchange](catalog/public-service-data.md) | 17 | Sector statistics, heritage metadata and the state data exchange layer. |
| [AI use case registers](catalog/use-case-registers.md) | 3 | Public registers that list AI use cases. |

<!-- /generated:topics -->

All names and descriptions are on [one page](catalog/README.md).

### Registers

The site also has searchable snapshots of public registers.

<!-- generated:registers -->

- [Datasets](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/registers/datasets/) - 8,494 records of the Estonian data portal with English titles, licences and identifiers for MCP calls.
- [AI use cases](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/registers/ai-use-cases/) - 260 source records from Kratid.ee, Public Sector Tech Watch and AI Watch.
- [Data services](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/registers/data-services/), [usage stories](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/registers/usage-stories/) and [information holders](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/registers/information-holders/) of the data portal.

<!-- /generated:registers -->

## Guides

- [Data portal MCP server](docs/data-portal-mcp.md) - Tools, access rules, limits and one query followed step by step.
- [Seven data sources compared](docs/data-source-comparison.md) - How an agent can reach registers, statistics, maps and legislation.
- [Agents and authority](docs/agents-and-authority.md) - What agents can do today, and where a person checks the result.
- [Eesti.ai projects in 2026](docs/eesti-ai-projects.md) - Budget lines, results and next steps of 15 projects.
- [Dataset register](docs/dataset-register.md) - What the data portal snapshot counts, and how to read it.
- [AI use cases and their age](docs/ai-use-cases.md) - Three registers and what their statuses mean.
- [Data model](docs/data-model.md) - Fields, files and sample queries.
- [Terms and abbreviations](docs/glossary.md) - Short explanations in plain words.
- [Accessibility](docs/accessibility.md) - What the site does for all users, and its known limits.

## Use the data

```sh
CATALOG=https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog

# Data sources that are in use
curl -s $CATALOG/catalog.json | jq -r '.items[] | select(.kind == "data" and .status == "operational") | [.name, .url] | @tsv'

# MCP servers that need no account and only read data
curl -s $CATALOG/catalog.json | jq -r '.items[] | select(.mcp.authentication == "none" and .mcp.operations == "read") | [.name, .url] | @tsv'
```

Most fields are also available as [CSV](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/catalog.csv), and [llms.txt](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/llms.txt) is an index for language models. Every entry page has the same data as `entry.json` next to it. The [data model](docs/data-model.md) explains the fields, the connections between entries and the versions.

## Contribute

Corrections and new entries are both welcome. If you run a listed service, please correct its entry.

- **Correct an entry.** Open its page on the site and choose "Edit this entry on GitHub" or "Report a change to this entry".
- **Add an entry.** Fill in the [form](https://riigi-tugiteenuste-keskus.github.io/estonia-public-ai-catalog/contribute/), which prepares the file and opens a pull request or an issue.
- **Report a broken link.** Use the [issue form](https://github.com/Riigi-Tugiteenuste-Keskus/estonia-public-ai-catalog/issues/new?template=broken-link.yml).

[CONTRIBUTING.md](CONTRIBUTING.md) explains what belongs in the catalog and how changes are reviewed.

## Work on the project

Node.js 22 or later is needed.

```sh
npm ci
npm start        # builds the site and serves it on http://localhost:4173
npm run check    # lints the code, validates entries and runs the tests
```

[docs/development.md](docs/development.md) describes the structure of the code and how to refresh the registers.

## Method and limits

<!-- generated:lastChecked -->

Entries were last checked by 15 December 2026. Public interfaces were tested without signing in.

<!-- /generated:lastChecked -->

- Entries are compiled from public sources, with official ones first. The stage of an entry is the one that its sources support.
- An entry is not an endorsement, and the catalog is not an official state register.
- English names of Estonian institutions and services follow their own usage where it exists. Estonian names are kept next to them.

## Credits

Every entry links to the people and institutions behind it. Particular thanks to:

- the [Information System Authority](https://www.ria.ee/en) for the Estonian data portal, its open APIs and [public source code](https://koodivaramu.eesti.ee/andmete-teabevarav/andmete-portaal-server),
- the [Government Office](https://riigikantselei.ee/valitsuse-too-planeerimine-ja-korraldamine/eestiai-algatus) and the Ministry of Justice and Digital Affairs for publishing the [Eesti.ai](https://eesti.ai/en) and [Kratid.ee](https://www.kratid.ee/) material,
- the [Joint Research Centre](https://interoperable-europe.ec.europa.eu/collection/public-sector-tech-watch) of the European Commission for Public Sector Tech Watch and AI Watch,
- [TartuNLP](https://github.com/TartuNLP), [TalTechNLP](https://huggingface.co/TalTechNLP) and the [Institute of the Estonian Language](https://eki.ee/) for open Estonian language technology,
- the authors of the [community MCP servers](catalog/community-mcp-servers.md) and [agent skills](catalog/agent-skills.md),
- Priit Kallas for the [directory of Estonian MCP servers and skills](https://amperly.com/eesti-mcp-skills/), which led to many entries on community servers and skills.

The map uses [Natural Earth](https://www.naturalearthdata.com/) borders, and the site uses the [Inter](https://rsms.me/inter/) typeface.

## Licence

Code and catalog texts are under the [MIT licence](LICENSE). Records in [data/registers](data/registers) come from other publishers and keep their terms. Tech Watch and AI Watch records are published under CC BY 4.0. The licence of a listed service or dataset is set by its owner.

Maintained by [Alvar Laigna](https://github.com/alvarlaigna) in the GitHub organisation of the [State Shared Service Centre](https://rtk.ee/).

*Note: This is an experimental hobby project intended to showcase Estonian AI initiatives and work to expats, e-Residents, and international peers rather than an official production service.*
