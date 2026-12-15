"""Enrich existing atlas records and add classical examples from the full COCONUT CSV.
Usage: .book-work/venv/bin/python scripts/enrich-natural-products.py full-export.zip
Retains all CSV fields per molecule, plus PubChem records for the original CID seeds.
"""
import csv, io, json, zipfile, sys, hashlib, subprocess, time, re
from pathlib import Path
from rdkit import Chem
from rdkit.Chem import Draw
csv.field_size_limit(10000000)
ROOT = Path(__file__).resolve().parents[1]
def read_js(path, variable):
    text = path.read_text().split('const '+variable+' = ',1)[1]
    return json.JSONDecoder().raw_decode(text)[0]
path = ROOT/'assets/coconut-atlas-data.js'
nodes = read_js(path,'coconutAtlasNodes'); meta = read_js(path,'coconutAtlasMetadata')
seedpath = ROOT/'assets/natural-products-data.js'
seeds = read_js(seedpath,'naturalAtlasNodes')
records = ROOT/'assets/natural-products/records'; records.mkdir(exist_ok=True)
classics = '''Morphine|Codeine|Quinine|Quinidine|Strychnine|Brucine|Reserpine|Yohimbine|Ajmaline|Atropine|Scopolamine|Cocaine|Nicotine|Caffeine|Papaverine|Berberine|Colchicine|Camptothecin|Vinblastine|Vincristine|Artemisinin|Cholesterol|Testosterone|Progesterone|Estradiol|Cortisone|Hydrocortisone|Menthol|Camphor|Limonene|Carvone|Gibberellic acid|Abietic acid|Betulin|Betulinic acid|Ursolic acid|Oleanolic acid|Squalene|Retinol|Tetracycline|Doxycycline|Erythromycin|Rapamycin|Lovastatin|Griseofulvin|Aflatoxin B1|Curcumin|Quercetin|Kaempferol|Genistein|Daidzein|Coumarin|Umbelliferone|Vanillin|Eugenol|Gallic acid|Caffeic acid|Ferulic acid|Chlorogenic acid|Rutin|Digoxin|Digitoxin|Ouabain|Penicillin G|Cephalosporin C'''.split('|')
wanted = {n.casefold():n for n in classics}
byid = {n['coconutId']:n for n in nodes if n['kind']=='compound'}
candidates = {}; found = set()
with zipfile.ZipFile(sys.argv[1]) as z:
    for row in csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]))):
        if row['identifier'] in byid:
            n=byid[row['identifier']]
            n['aliases']=row['synonyms'].split('|') if row['synonyms'] else []
            if re.fullmatch(r'C[0-9]+',n['name']) and n['aliases']:
                n['databaseName']=n['name']; n['name']=n['aliases'][0]
            n['recordFile']='assets/natural-products/records/'+n['id']+'.json'
            (ROOT/n['recordFile']).write_text(json.dumps(row,ensure_ascii=False,indent=2)+'\n'); found.add(row['identifier'])
        # Exact primary-name matching avoids accidentally importing similarly named analogues.
        key=row['name'].casefold()
        if key in wanted and (row['np_classifier_class'] or (key == 'quinine' and row['standard_inchi_key'] == 'LOUPRKONTZGTKE-WZBLMQSHSA-N')):
            rank=(float(row['annotation_level'] or 0), '@' in row['canonical_smiles'])
            if key not in candidates or rank>candidates[key][0]: candidates[key]=(rank,row)
assert found==set(byid), 'Existing source records missing from export'
pathways={'Alkaloids':'alkaloids','Terpenoids':'terpenoids','Polyketides':'polyketides','Shikimates and Phenylpropanoids':'phenolics','Amino acids and Peptides':'peptides','Carbohydrates':'carbohydrates','Fatty acids':'fatty-acids'}
keys={n['inchiKey'].split('-')[0] for n in byid.values()}
names={n['name'].casefold() for n in nodes+seeds if n['kind']=='compound'}
added=[]
for key,(_,row) in sorted(candidates.items()):
    if key in names or row['standard_inchi_key'].split('-')[0] in keys: continue
    family=pathways.get(row['np_classifier_pathway']); cls=row['np_classifier_class']
    if key=='quinine' and not cls: family='alkaloids'; cls='Quinoline alkaloids'
    if not family: continue
    mol=Chem.MolFromSmiles(row['canonical_smiles'])
    if not mol: continue
    group=next((n['id'] for n in nodes+seeds if n['kind']=='scaffold' and n['name']==cls and n['parent']==family),None)
    if not group:
        group='coconut-group-'+hashlib.sha256((family+'|'+cls).encode()).hexdigest()[:12]
        if not any(n['id']==group for n in nodes): nodes.append(dict(id=group,name=cls,kind='scaffold',parent=family,description='NPClassifier structural class supplied by COCONUT.' if row['np_classifier_class'] else 'Curated quinoline alkaloid structural group.'))
    identifier=row['identifier']; nid='coconut-'+identifier.lower().replace('.','-')
    image='assets/natural-products/coconut/'+nid+'.svg'; Draw.MolToFile(mol,str(ROOT/image),size=(420,280))
    record='assets/natural-products/records/'+nid+'.json'; (ROOT/record).write_text(json.dumps(row,ensure_ascii=False,indent=2)+'\n')
    nodes.append(dict(id=nid,name=wanted[key],kind='compound',parent=group,image=image,recordFile=record,source='https://coconut.naturalproducts.net/compounds/'+identifier,sourceName='COCONUT',coconutId=identifier,smiles=row['canonical_smiles'],inchiKey=row['standard_inchi_key'],formula=row['molecular_formula'],molecularWeight=row['molecular_weight'],annotationLevel=int(float(row['annotation_level'] or 0)),pathway=row['np_classifier_pathway'],superclass=row['np_classifier_superclass'],classification=cls,description=cls+'.',classificationSource='NPClassifier via COCONUT' if row['np_classifier_class'] else 'Curated structural group; identity verified by PubChem CID 3034034 InChIKey',classical=True))
    added.append(wanted[key]); keys.add(row['standard_inchi_key'].split('-')[0]); names.add(key)
# The original curated examples have exact PubChem CIDs; preserve their identity.
def fetch(url):
    for attempt in range(4):
        try:
            return json.loads(subprocess.check_output(['curl','--fail','--silent','--show-error','--max-time','60',url]))
        except Exception:
            if attempt==3: raise
            time.sleep(2*(attempt+1))
for n in seeds:
    if n['kind']!='compound': continue
    record='assets/natural-products/records/'+n['id']+'.json'; target=ROOT/record
    if target.exists(): payload=json.loads(target.read_text())
    else:
        base='https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/'+str(n['cid'])
        props=fetch(base+'/property/MolecularFormula,MolecularWeight,IUPACName,InChI,InChIKey,CanonicalSMILES,IsomericSMILES,XLogP,TPSA,HBondDonorCount,HBondAcceptorCount,RotatableBondCount,ExactMass/JSON')['PropertyTable']['Properties'][0]
        payload={'properties':props,'synonyms':fetch(base+'/synonyms/JSON')['InformationList']['Information'][0]['Synonym'],'record':fetch(base+'/JSON')}
        target.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n')
    p=payload['properties']; n.update(recordFile=record,formula=p['MolecularFormula'],molecularWeight=p['MolecularWeight'],inchiKey=p['InChIKey'],smiles=p.get('SMILES',p.get('ConnectivitySMILES','')))
    print('Enriched',n['name'],flush=True)
meta.update(compoundCount=sum(n['kind']=='compound' for n in nodes),groupCount=sum(n['kind']=='scaffold' for n in nodes),fullRecordSource='https://coconut.s3.uni-jena.de/prod/downloads/2026-12/coconut_csv-12-2026.zip',classicalAdditions=sorted(set(meta.get('classicalAdditions',[])+added)))
meta['selection']=meta['selection'].split(' Additional classical')[0]+' Additional classical examples matched by exact primary name in the full export; no annotation threshold on these additions.'
meta['familyCounts']={f:sum(n.get('pathway')==p for n in nodes if n['kind']=='compound') for p,f in pathways.items()}
path.write_text("'use strict';\nconst coconutAtlasMetadata = "+json.dumps(meta,ensure_ascii=False,indent=2)+';\nconst coconutAtlasNodes = '+json.dumps(nodes,ensure_ascii=False,separators=(',',':'))+';\n')
seedpath.write_text("'use strict';\nconst naturalAtlasNodes = "+json.dumps(seeds,ensure_ascii=False,indent=2)+';\n')
print('Added',len(added),added)
print('No exact primary-name match:',sorted(set(wanted)-set(candidates)))
