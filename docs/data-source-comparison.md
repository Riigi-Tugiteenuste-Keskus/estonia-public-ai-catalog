# Seven data sources compared

This page compares how an agent can reach seven Estonian data sources. They were checked on 14 December 2026. Of the seven, the data portal was the only one with a confirmed public MCP server of its own.

"Not confirmed" means that no primary source was found for a public MCP server run by the institution itself. It does not rule out internal development. The advice column is a technical recommendation.

<!-- generated:sourceComparison -->

| Source | Official MCP server | Checked interface | Advice for agents | Entries |
| --- | --- | --- | --- | --- |
| Estonian data portal | Yes | Public search, preview and download. Actions of an institution require OAuth. | Use the catalog to find datasets. Keep the dataset UUID and check the preview status. | [Estonian data portal MCP server](../data/entries/data-portal/data-portal-mcp.json), [Estonian data portal REST API](../data/entries/data-portal/data-portal-rest-api.json) |
| e-Business Register | Not confirmed | Public files and a contract-based REST API. | Prepare files by registry code in advance. For real-time data, check the contract and service rights. | [e-Business Register open data files](../data/entries/business-and-finance/business-register-open-data.json), [Business Register REST API](../data/entries/business-and-finance/business-register-rest-api.json) |
| Statistics Estonia | Not confirmed | Public PxWeb. GET returns variables and POST returns a chosen slice of data. | Choose the unit, codes and period before the query. A model does not need the whole table. | [Statistics Estonia database API](../data/entries/business-and-finance/statistics-estonia-api.json) |
| Land and Spatial Development Board | Not confirmed | WMS returns map images and In-ADS a normalised address with its location. | Check the coordinate system. Calculate distance or area with a spatial data tool. | [Public WMS map services](../data/entries/geospatial-and-weather/land-board-wms.json), [In-ADS address search](../data/entries/geospatial-and-weather/in-ads-address-search.json) |
| Riigi Teataja (State Gazette) | Not confirmed | Public JSON search and XML texts, including yearly archives. | Filter the version by date and link each extract to its section and act identifier. | [Riigi Teataja legislation search](../data/entries/business-and-finance/riigi-teataja-search-api.json), [Riigi Teataja XML open data](../data/entries/business-and-finance/riigi-teataja-xml-open-data.json) |
| Riigikogu (parliament) | Not confirmed | Public JSON API for members and voting data. | Link a vote to its decision and document by UUID. Read the explanatory memorandum for the reasons. | [Riigikogu open data API](../data/entries/business-and-finance/riigikogu-open-data-api.json) |
| Public Procurement Register | Not confirmed | Public monthly XML exports of contract notices and contract award notices. | Keep the publication of a notice apart from the award of a contract. A notice does not replace analysis of the procurement documents. | [Public Procurement Register open data](../data/entries/business-and-finance/public-procurement-register-open-data.json) |

<!-- /generated:sourceComparison -->

## Notes

**e-Business Register.** Personal identification codes were removed from the open data files on 1 November 2024. The [download page of the e-Business Register](https://avaandmed.ariregister.rik.ee/et/avaandmete-allalaadimine) still showed a notice about restricting beneficial owner data from 10 July 2026, but the Ministry of Finance postponed the change, according to [ERR news on beneficial owners](https://www.err.ee/1610074771/tegelike-kasusaajate-andmete-varjamine-lukkub-edasi). On 14 December the same list had XML and JSON files of beneficial owners, and a header request for the JSON archive succeeded. This is not general permission to process personal data further.

**Public Procurement Register.** The register has versioned public monthly exports, such as the [contract notices of November 2026](https://riigihanked.riik.ee/rhr/api/public/v1/opendata/notice/2026/month/11/xml) and the [contract award notices of November 2026](https://riigihanked.riik.ee/rhr/api/public/v1/opendata/notice_award/2026/month/11/xml). Both returned an XML file. They are periodic extracts, so they do not replace real-time full-text search. Säde, part of the [Procurement Mind (Hankearu)](../data/entries/eesti-ai/procurement-mind.json) project, is a user support chatbot.

**Riigi Teataja.** The parameter `kehtiv=true` returned a date format error. With `kehtiv=2026-12-14`, a [title search for the Public Information Act](https://www.riigiteataja.ee/api/oigusakt_otsing/1/otsi?pealkiri=Avaliku%20teabe%20seadus&kehtiv=2026-12-14) returned seven results, and the first row was marked `mitteJoustunud: true`, not yet in force. Do not base a legal answer on the first row, and check which version is in force.

## MCP servers by other publishers

Waldur is a joint development of the University of Tartu and OpenNode, and the [Waldur guide to its MCP server](https://docs.waldur.com/latest/admin-guide/mcp-server/) describes a read interface that runs in the user's own environment. The [Interoperability Test Bed](https://www.itb.ec.europa.eu/docs/guides/latest/agenticTestDevelopment/) of the European Commission and the [STAC API server](https://code.europa.eu/jrc-dais/mcp-servers/stac-api-mcp-server) of the Joint Research Centre are EU reference examples. These three are not shared MCP servers of the Estonian state.

Companies, associations and individual developers have made servers over the same sources, without a mandate from the data owner. Some are hosted and others run on the user's own computer, so read the entry before use.

<!-- generated:communityServers -->

| Source | Community MCP servers |
| --- | --- |
| e-Business Register | [@estonia-ai-kit/rik-mcp-server](../data/entries/community-mcp-servers/estonia-ai-kit-business-register-mcp.json), [Ärikratt MCP](../data/entries/community-mcp-servers/arikratt-mcp.json), [ariregister-mcp](../data/entries/community-mcp-servers/ariregister-mcp.json), [Eesti Data MCP](../data/entries/community-mcp-servers/eesti-data-mcp.json), [Nimistu MCP](../data/entries/community-mcp-servers/nimistu-mcp.json), [RIK MCP by Margus Liinev](../data/entries/community-mcp-servers/margusliinev-rik-mcp.json) |
| Statistics Estonia | [@estonia-ai-kit/open-data-mcp-server](../data/entries/community-mcp-servers/estonia-ai-kit-statistics-mcp.json), [Ärikratt MCP](../data/entries/community-mcp-servers/arikratt-mcp.json), [Eesti Data MCP](../data/entries/community-mcp-servers/eesti-data-mcp.json), [Statistics Estonia MCP adapter by Pipeworx](../data/entries/community-mcp-servers/pipeworx-statistics-estonia-mcp.json) |
| Land and Spatial Development Board | [Ärikratt MCP](../data/entries/community-mcp-servers/arikratt-mcp.json), [Eesti Data MCP](../data/entries/community-mcp-servers/eesti-data-mcp.json) |
| Riigi Teataja (State Gazette) | [Ärikratt MCP](../data/entries/community-mcp-servers/arikratt-mcp.json), [Lahend MCP](../data/entries/community-mcp-servers/lahend-mcp.json), [minutark.ee Riigi Teataja MCP server](../data/entries/community-mcp-servers/minutark-mcp.json), [Riigi Teataja MCP adapter by Pipeworx](../data/entries/community-mcp-servers/pipeworx-riigi-teataja-mcp.json), [Riigi Teataja MCP by dustinest](../data/entries/community-mcp-servers/dustinest-riigi-teataja-mcp.json), [Riigi Teataja MCP by OJHela](../data/entries/community-mcp-servers/ojhela-riigi-teataja-mcp.json), [Riigi Teataja Offline](../data/entries/community-mcp-servers/riigi-teataja-offline.json) |
| Riigikogu (parliament) | [Ärikratt MCP](../data/entries/community-mcp-servers/arikratt-mcp.json), [Eesti Data MCP](../data/entries/community-mcp-servers/eesti-data-mcp.json), [Nimistu MCP](../data/entries/community-mcp-servers/nimistu-mcp.json), [Riigikogu MCP adapter by Pipeworx](../data/entries/community-mcp-servers/pipeworx-riigikogu-mcp.json) |
| Public Procurement Register | [Ärikratt MCP](../data/entries/community-mcp-servers/arikratt-mcp.json), [Nimistu MCP](../data/entries/community-mcp-servers/nimistu-mcp.json), [RHR MCP by Margus Liinev](../data/entries/community-mcp-servers/margusliinev-rhr-mcp.json) |

<!-- /generated:communityServers -->

Other [community MCP servers](../catalog/community-mcp-servers.md) cover EU procurement notices, the document registers of authorities, public transport, accounting and language tools. [Agent skills](../catalog/agent-skills.md) give an agent instructions instead of tools.
