# NameReactionDB

Personal website to study name reactions in organic synthesis
https://ic3paw.github.io/reaction-quiz/#dashboard.
## Features

- 468 reactions, 1,275 protecting groups, 151 named reagents, catalysts, etc. (with deprotection and protection conditions). These were scraped from Jack Jie Li's Name Reactions, Kurti and Czako's SANROS, Mundy's Name Reactions and Reagents In Organic Synthesis.
- Flashcard and quizzing modes for studying
- Backend implemented to save user data across multiple devices.
- Dark/light mode.
- Dynamic menu bar.



## Natural Product Atlas data

The atlas includes 13 original PubChem examples and a **745-compound subset** of the
[COCONUT December 2026 release](https://coconut.naturalproducts.net/download) (CC0).
It is not a complete database or an independent verification of natural occurrence.
The original 700-record import selects up to 100 named records per NPClassifier pathway and 10 per class,
requiring COCONUT annotation level ≥4. Names, base COCONUT identifiers, and InChIKey
connectivity blocks are deduplicated, including the original examples. Selection
is deterministic (source annotation level, name length, name, identifier).

Another 45 classical examples are selected by exact database name. Quinine’s
identity was also checked against PubChem CID 3034034 (full InChIKey); its missing
NPClassifier class is replaced by an explicitly curated quinoline group.

All fields from the full COCONUT CSV are retained per selected molecule, including
organisms, synonyms, CAS numbers, collections, literature DOIs, molecular properties,
and Murcko framework SMILES. Empty source fields remain missing, not inferred.
The original 13 examples retain their exact PubChem CIDs and now include PUG REST
compound records, synonyms and properties. These exports are not full encyclopedia
articles or curated total-synthesis records. The supplied NPClassifier labels
are retained. The latter are predicted classes, not experimentally established
biosynthetic connections or computed scaffold equivalence. Existing curated scaffold
links remain separate unless an exact source class matches the import mapping.
Synthetic links are still curated only for the sarpagine example.

To regenerate, download `coconut_csv_lite-12-2026.zip` from the release above, install
RDKit in a Python environment, then run:

```sh
python scripts/import-coconut-atlas.py /path/to/coconut_csv_lite-12-2026.zip
python scripts/enrich-natural-products.py /path/to/coconut_csv-12-2026.zip
```

The enrichment step also needs the full CSV ZIP from the same release and network
access to PubChem for uncached seed records. It writes lazy-loaded
[per-molecule JSON records](assets/natural-products/records/).

The initial importer writes [catalog metadata and records](assets/coconut-atlas-data.js) and
[local SVG structures](assets/natural-products/coconut/). It uses no network requests;
RDKit depicts the supplied SMILES with their source stereochemistry. The large
upstream ZIP is not checked in. Only the selected compound's structure and full record are loaded
in the browser. The graph expands one family/group at a time; all entries remain
searchable by name, class or COCONUT ID.

Citation: [COCONUT 2.0, Nucleic Acids Research (2024)](https://doi.org/10.1093/nar/gkae1063).
