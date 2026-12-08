"""Build a bounded, diverse atlas sample from the COCONUT December 2026 lite CSV.
Usage: python scripts/import-coconut-atlas.py /path/to/coconut_csv_lite-12-2026.zip
Requires RDKit. Input: https://coconut.naturalproducts.net/download (CC0).
No network is used by this script; the full release is not stored in the repository.
"""
import collections
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import sys
import zipfile
from rdkit import Chem
from rdkit.Chem import Draw
from rdkit import RDLogger
RDLogger.DisableLog('rdApp.warning')
root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
seed_text = (root/'assets/natural-products-data.js').read_text()
seeds = json.loads(seed_text[seed_text.index('['):seed_text.rindex(']')+1])
seed_names = {n['name'].casefold() for n in seeds if n['kind'] == 'compound'}
pathways = {'Alkaloids':'alkaloids', 'Terpenoids':'terpenoids', 'Polyketides':'polyketides',
            'Shikimates and Phenylpropanoids':'phenolics', 'Amino acids and Peptides':'peptides',
            'Carbohydrates':'carbohydrates', 'Fatty acids':'fatty-acids'}
# Exact NPClassifier classes that match the existing curated groups.
curated = {'Aspidosperma type':'aspidosperma', 'Iboga type':'iboga', 'Sarpagine type':'sarpagine',
           'Taxane diterpenoids':'taxane', 'Stilbenes':'stilbene'}
rows = []
seed_keys = set()
with zipfile.ZipFile(source) as archive:
    reader = csv.DictReader(io.TextIOWrapper(archive.open(archive.namelist()[0])))
    for row in reader:
        if row['name'].casefold() in seed_names:
            seed_keys.add(row['standard_inchi_key'].split('-')[0])
        if (row['np_classifier_pathway'] in pathways and float(row['annotation_level'] or 0) >= 4
            and 2 <= len(row['name']) <= 45 and row['np_classifier_class']
            and row['name'].casefold() != row['iupac_name'].casefold()
            and not re.search(r'^(CNP|CHEMBL|[0-9]{4,}|UNII)', row['name'], re.I)):
            rows.append(row)
# Stable ordering, higher source annotation first, then concise names and IDs.
rows.sort(key=lambda r: (-float(r['annotation_level']), len(r['name']), r['name'].casefold(), r['identifier']))
family_counts = collections.Counter(); class_counts = collections.Counter()
seen_names = set(seed_names); seen_keys = set(seed_keys); seen_ids = set(); groups = {}; compounds = []
image_dir = root/'assets/natural-products/coconut'; image_dir.mkdir(exist_ok=True)
for row in rows:
    family = pathways[row['np_classifier_pathway']]
    cls = row['np_classifier_class']; name = row['name']; key = row['standard_inchi_key'].split('-')[0]
    identifier = row['identifier']; base_id = identifier.split('.')[0]
    if family_counts[family] >= 100 or class_counts[(family,cls)] >= 10: continue
    if name.casefold() in seen_names or key in seen_keys or base_id in seen_ids: continue
    molecule = Chem.MolFromSmiles(row['canonical_smiles'])
    if not molecule: continue
    group = curated.get(cls)
    if not group:
        group = 'coconut-group-' + hashlib.sha256((family+'|'+cls).encode()).hexdigest()[:12]
        groups[group] = dict(id=group, name=cls, kind='scaffold', parent=family,
                            description='NPClassifier class supplied by COCONUT. This is a predicted structural group, not a curated biosynthetic relationship.', classificationSource='NPClassifier via COCONUT')
    node_id = 'coconut-' + identifier.lower().replace('.', '-')
    image_path = 'assets/natural-products/coconut/' + node_id + '.svg'
    Draw.MolToFile(molecule, str(root/image_path), size=(420,280))
    compounds.append(dict(id=node_id, name=name, kind='compound', parent=group, image=image_path,
        source='https://coconut.naturalproducts.net/compounds/'+identifier, sourceName='COCONUT', coconutId=identifier,
        smiles=row['canonical_smiles'], inchiKey=row['standard_inchi_key'], formula=row['molecular_formula'],
        molecularWeight=row['molecular_weight'], annotationLevel=int(float(row['annotation_level'])),
        pathway=row['np_classifier_pathway'], superclass=row['np_classifier_superclass'], classification=cls,
        description='COCONUT record classified as '+cls+'. Classification is supplied by NPClassifier; graph placement is illustrative.'))
    family_counts[family]+=1; class_counts[(family,cls)]+=1
    seen_names.add(name.casefold()); seen_keys.add(key); seen_ids.add(base_id)
extra_family = dict(id='fatty-acids',name='Fatty acids & lipids',kind='family',color='#b27d67',description='Fatty-acid-derived natural products, grouped using COCONUT’s NPClassifier annotations.')
nodes = [extra_family] + sorted(groups.values(),key=lambda n:n['name'].casefold()) + compounds
meta = dict(database='COCONUT', release='December 2026', license='CC0',
    source='https://coconut.s3.uni-jena.de/prod/downloads/2026-12/coconut_csv_lite-12-2026.zip',
    citation='https://doi.org/10.1093/nar/gkae1063',
    selection='Up to 100 compounds per pathway and 10 per NPClassifier class; source annotation level >= 4; named records; deduplicated by name, base COCONUT ID and InChIKey connectivity block. Not a complete database or verification of natural occurrence.',
    structures='Locally generated from source SMILES using RDKit; source stereochemistry retained.',
    compoundCount=len(compounds), groupCount=len(groups), familyCounts=dict(family_counts))
(root/'assets/coconut-atlas-data.js').write_text("'use strict';\nconst coconutAtlasMetadata = "+json.dumps(meta,ensure_ascii=False,indent=2)+";\nconst coconutAtlasNodes = "+json.dumps(nodes,ensure_ascii=False,separators=(',',':'))+';\n')
print(json.dumps(meta,indent=2))
