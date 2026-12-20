# Methods corpus

The texts of the regulations and guidance the framework tabs rest on, split into passages so the app's chat can find and quote them. The chat reads the tables with the same query tool it uses for the maps, so the corpus needs no server of its own.

## Documents

`documents.json` lists each document with its edition, link and licence.

| Document | Passages by | Licence |
|---|---|---|
| EUDR, Regulation (EU) 2023/1115, consolidated text of 18 September 2026 | Article and numbered paragraph; each Article 2 definition separately | EUR-Lex reuse, Commission Decision 2011/833/EU |
| EUDR recitals, as published in OJ L 150, 9.6.2023 | Recital | As above |
| Revised ESRS, Delegated Regulation (EU) 2026/1563 | Standard, disclosure requirement, paragraph and application requirement; the Annex II glossary by term | As above |
| Nature Positive Initiative, State of Nature Indicators and Metrics, Initial Measurement Guidance and Technical Output Report (October 2026) | Page, from `sources/nature-positive/` | CC BY 4.0 |

Only the Official Journal text of EU law is authentic. The consolidated EUDR text is EUR-Lex's documentation tool.

Not yet included: the TNFD LEAP guidance and the GHG Protocol Land Sector and Removals Guidance, whose terms of reuse have not been checked; the SEEA Ecosystem Accounting standard, which carries a copyright notice with no licence; and the method papers for GLAM, GLOBIO and LandGriffon, whose licences need checking one by one.

## Tables

`passages.parquet`: `passage_id`, `doc_id`, `ordinal`, `cite`, `part`, `heading`, `label`, `page`, `text`. `cite` is a ready citation such as `ESRS E4 paragraph 19` or `EUDR Article 2(4)`. Passages are one numbered paragraph each, or about 2,500 characters at most, split at a sentence end.

`documents.parquet`: `doc_id`, `title`, `short`, `kind`, `edition`, `year`, `url`, `licence`, `citation`, `passages`.

## Build

```sh
python3 -I corpus/build.py /tmp/corpus-dl /tmp/corpus-out
```

The script downloads the EU law texts from EUR-Lex as HTML into the first directory, reads the Nature Positive texts from `sources/nature-positive/`, and writes both tables to the second. It uses BeautifulSoup and pyarrow.

## Published copy

The tables are published for anonymous reading at `s3://public-nature-policy/methods-corpus/passages.parquet` and `s3://public-nature-policy/methods-corpus/documents.parquet`, and over HTTPS at https://s3-west.nrp-nautilus.io/public-nature-policy/methods-corpus/passages.parquet. The STAC collection is https://s3-west.nrp-nautilus.io/public-nature-policy/methods-corpus/collection.json, and its `version` field gives the build date. A rebuild replaces both files in place. The catalog entry is maintained in boettiger-lab/geo-workflows, which publishes the files.
