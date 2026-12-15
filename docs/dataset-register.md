# Dataset register

A snapshot of the public registers of the [Estonian data portal](https://andmed.eesti.ee/), taken on 14 December 2026, is in [data/registers](../data/registers). The portal is the authoritative source. Use the snapshot for searching in English, for offline work and for counting.

## What was counted

| Item | Count | How to read it |
| --- | ---: | --- |
| Datasets | 8494 | Metadata records from the v3 search, the same number as in the [statistics of the portal](https://andmed.eesti.ee/api/statistics/counts). They include the third sector and restricted data. The record "Timepatch" ("Ajapaik.ee avaandmed") has no publisher name. |
| Records with the access code `PUBLIC` | 8435 | `PUBLIC` sets no licence and does not guarantee a working download. |
| Restricted and undefined access | 19 and 40 | `RESTRICTED` and a missing value. |
| Information holders | 122 | Profiles, 107 of them with at least one dataset. |
| Data services | 55 | 45 records have at least one service address and 48 have a licence. |
| Usage stories | 141 | Examples of data use, not necessarily related to AI. |
| High-value datasets | 18 | The HVD filter of the portal. |
| Mobility and transport datasets | 19 | The ITS-NAP filter of the portal. |
| Distributions | 9557 | 8331 datasets have at least one distribution, a file or a link. |

Two publishers account for 84.0% of the records, Statistics Estonia with 4447 and the National Institute for Health Development with 2689. The size of the register mostly reflects the number of statistical tables, not the number of independent registers.

## Licences and formats

Check the licence of the distribution. At least one licence code was present on 8109 datasets, and 381 distributions had none. `CC_BY_4.0` and `CC_BY_NC_4.0` are different terms. The format code `OTHER` appears on 7474 distributions and says nothing about machine readability. Distribution links were not opened one by one.

## English text

English titles and descriptions come from the portal. It translates Estonian fields by machine unless the publisher enters its own text, according to the [general guide of the portal](https://abi.ria.ee/teabevarav/andmete-teabevarava-uldjuhend). Some translations are wrong. The Estonian text is next to the English one in the fields ending with `_et`. 295 records have only one title, because the English one is missing or the same.

## How records were joined

The [DCAT-AP export](https://andmed.eesti.ee/oai?verb=ListRecords&metadataPrefix=dcat_ap) adds licences, formats and distributions. It had 8343 records.

- 5614 matched a search record by UUID.
- 2729 matched by catalog page, title and publisher, with different identifiers. The identifier of the export is in the field `export_id`.
- 151 search records had no match in the export.

The field `modified` is the date of the dataset and `record_modified` the date of the catalog record.

Services refer to datasets 58 times. 18 references matched by UUID, 39 by catalog address and one had no match.

## Personal data

The portal publishes the names, email addresses and phone numbers of contact persons. The snapshot leaves them out, and email addresses inside descriptions are replaced with `[email removed]`. Follow the link of the record to reach the publisher.

## Refresh

```sh
npm run sync:portal
```

The command reads the public APIs of the portal, rewrites the files in `data/registers` and prints how many records were joined. Update the counts on this page when you commit a new snapshot.
