# Registers

Snapshots of public registers. The publisher of each register is the authority on its content, and its terms apply.

| File | Records | Source | Terms | Changes |
| --- | ---: | --- | --- | --- |
| [datasets.jsonl](datasets.jsonl) | 8494 | [Estonian data portal](https://andmed.eesti.ee/) | Set by the publisher of each dataset | Contact persons left out, email addresses removed from texts, licences and formats added from the DCAT-AP export |
| [data-services.json](data-services.json) | 55 | Estonian data portal | Set by the publisher of each service | As above |
| [information-holders.json](information-holders.json) | 122 | Estonian data portal | | English names added |
| [usage-stories.json](usage-stories.json) | 141 | Estonian data portal | | As above |
| [ai-use-cases.json](ai-use-cases.json) | 260 | [Kratid.ee](https://www.kratid.ee/kasutuslood-kratid), [Public Sector Tech Watch](https://interoperable-europe.ec.europa.eu/collection/public-sector-tech-watch/pstw-cases-viewer-data-download), [AI Watch](https://data.jrc.ec.europa.eu/dataset/7342ea15-fd4f-4184-9603-98bd87d8239a) | CC BY 4.0 for the European Commission registers, not stated by Kratid.ee | Kratid.ee records translated and shortened, areas brought to one list |
| [snapshot.json](snapshot.json) | | | | Date and counts of the data portal snapshot |

`datasets.jsonl` has one JSON object per line. Fields ending with `_et` hold the Estonian text. Empty fields are left out.

The guides explain how to read the [dataset register](../../docs/dataset-register.md) and the [AI use cases](../../docs/ai-use-cases.md).
