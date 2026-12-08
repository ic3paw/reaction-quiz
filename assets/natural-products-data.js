'use strict';

// Small curated teaching map, not a computed similarity or biosynthetic network.
// Compound depictions retrieved from PubChem PUG REST, 2026-12-08.
const naturalAtlasNodes = [
  {
    "id": "alkaloids",
    "name": "Alkaloids",
    "kind": "family",
    "color": "#8070b8",
    "description": "Nitrogen-containing natural products. Includes monoterpene indole alkaloids and additional database-classified groups.",
    "x": 250,
    "y": 62
  },
  {
    "id": "aspidosperma",
    "name": "Aspidosperma",
    "kind": "scaffold",
    "parent": "alkaloids",
    "x": 105,
    "y": 160,
    "description": "A representative structural group within alkaloids. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-aspidosperma",
    "name": "Vindoline",
    "kind": "compound",
    "parent": "aspidosperma",
    "x": 105,
    "y": 305,
    "cid": 260535,
    "image": "assets/natural-products/compound-aspidosperma.png",
    "description": "Representative of the aspidosperma group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/260535"
  },
  {
    "id": "iboga",
    "name": "Iboga",
    "kind": "scaffold",
    "parent": "alkaloids",
    "x": 250,
    "y": 160,
    "description": "A representative structural group within alkaloids. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-iboga",
    "name": "Catharanthine",
    "kind": "compound",
    "parent": "iboga",
    "x": 250,
    "y": 305,
    "cid": 5458190,
    "image": "assets/natural-products/compound-iboga.png",
    "description": "Representative of the iboga group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/5458190"
  },
  {
    "id": "sarpagine",
    "name": "Sarpagine",
    "kind": "scaffold",
    "parent": "alkaloids",
    "x": 395,
    "y": 160,
    "description": "A representative structural group within alkaloids. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-sarpagine",
    "name": "Vellosimine",
    "kind": "compound",
    "parent": "sarpagine",
    "x": 395,
    "y": 305,
    "cid": 11266327,
    "image": "assets/natural-products/compound-sarpagine.png",
    "description": "Representative of the sarpagine group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/11266327"
  },
  {
    "id": "terpenoids",
    "name": "Terpenoids",
    "kind": "family",
    "color": "#4b9479",
    "description": "Natural products built from isoprene-derived units, including steroids.",
    "x": 740,
    "y": 62
  },
  {
    "id": "taxane",
    "name": "Taxane",
    "kind": "scaffold",
    "parent": "terpenoids",
    "x": 645,
    "y": 160,
    "description": "A representative structural group within terpenoids. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-taxane",
    "name": "Paclitaxel",
    "kind": "compound",
    "parent": "taxane",
    "x": 645,
    "y": 305,
    "cid": 36314,
    "image": "assets/natural-products/compound-taxane.png",
    "description": "Representative of the taxane group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/36314"
  },
  {
    "id": "steroid",
    "name": "Steroid",
    "kind": "scaffold",
    "parent": "terpenoids",
    "x": 845,
    "y": 160,
    "description": "A representative structural group within terpenoids. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-steroid",
    "name": "Cholesterol",
    "kind": "compound",
    "parent": "steroid",
    "x": 845,
    "y": 305,
    "cid": 5997,
    "image": "assets/natural-products/compound-steroid.png",
    "description": "Representative of the steroid group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/5997"
  },
  {
    "id": "polyketides",
    "name": "Polyketides",
    "kind": "family",
    "color": "#c68c47",
    "description": "Diverse frameworks assembled from small acyl building blocks.",
    "x": 1230,
    "y": 62
  },
  {
    "id": "macrolide",
    "name": "Macrolide",
    "kind": "scaffold",
    "parent": "polyketides",
    "x": 1135,
    "y": 160,
    "description": "A representative structural group within polyketides. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-macrolide",
    "name": "Erythromycin",
    "kind": "compound",
    "parent": "macrolide",
    "x": 1135,
    "y": 305,
    "cid": 12560,
    "image": "assets/natural-products/compound-macrolide.png",
    "description": "Representative of the macrolide group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/12560"
  },
  {
    "id": "tetracycline",
    "name": "Tetracycline",
    "kind": "scaffold",
    "parent": "polyketides",
    "x": 1335,
    "y": 160,
    "description": "A representative structural group within polyketides. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-tetracycline",
    "name": "Tetracycline",
    "kind": "compound",
    "parent": "tetracycline",
    "x": 1335,
    "y": 305,
    "cid": 54675776,
    "image": "assets/natural-products/compound-tetracycline.png",
    "description": "Representative of the tetracycline group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/54675776"
  },
  {
    "id": "phenolics",
    "name": "Phenolics",
    "kind": "family",
    "color": "#b86482",
    "description": "Aromatic natural products, including compounds with mixed biosynthetic origins.",
    "x": 250,
    "y": 482
  },
  {
    "id": "flavonoid",
    "name": "Flavonoid",
    "kind": "scaffold",
    "parent": "phenolics",
    "x": 155,
    "y": 580,
    "description": "A representative structural group within phenolics. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-flavonoid",
    "name": "Quercetin",
    "kind": "compound",
    "parent": "flavonoid",
    "x": 155,
    "y": 725,
    "cid": 5280343,
    "image": "assets/natural-products/compound-flavonoid.png",
    "description": "Representative of the flavonoid group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/5280343"
  },
  {
    "id": "stilbene",
    "name": "Stilbene",
    "kind": "scaffold",
    "parent": "phenolics",
    "x": 355,
    "y": 580,
    "description": "A representative structural group within phenolics. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-stilbene",
    "name": "Resveratrol",
    "kind": "compound",
    "parent": "stilbene",
    "x": 355,
    "y": 725,
    "cid": 445154,
    "image": "assets/natural-products/compound-stilbene.png",
    "description": "Representative of the stilbene group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/445154"
  },
  {
    "id": "peptides",
    "name": "Peptides",
    "kind": "family",
    "color": "#518da8",
    "description": "Amino-acid-derived natural products with linear or cyclic frameworks.",
    "x": 740,
    "y": 482
  },
  {
    "id": "cyclic-peptide",
    "name": "Cyclic peptide",
    "kind": "scaffold",
    "parent": "peptides",
    "x": 645,
    "y": 580,
    "description": "A representative structural group within peptides. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-cyclic-peptide",
    "name": "Cyclosporin A",
    "kind": "compound",
    "parent": "cyclic-peptide",
    "x": 645,
    "y": 725,
    "cid": 5284373,
    "image": "assets/natural-products/compound-cyclic-peptide.png",
    "description": "Representative of the cyclic peptide group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/5284373"
  },
  {
    "id": "linear-peptide",
    "name": "Linear peptide",
    "kind": "scaffold",
    "parent": "peptides",
    "x": 845,
    "y": 580,
    "description": "A representative structural group within peptides. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-linear-peptide",
    "name": "Glutathione",
    "kind": "compound",
    "parent": "linear-peptide",
    "x": 845,
    "y": 725,
    "cid": 124886,
    "image": "assets/natural-products/compound-linear-peptide.png",
    "description": "Representative of the linear peptide group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/124886"
  },
  {
    "id": "carbohydrates",
    "name": "Carbohydrates",
    "kind": "family",
    "color": "#9b9148",
    "description": "Sugars and sugar-based compounds; sugar units also decorate other families.",
    "x": 1230,
    "y": 482
  },
  {
    "id": "monosaccharide",
    "name": "Monosaccharide",
    "kind": "scaffold",
    "parent": "carbohydrates",
    "x": 1135,
    "y": 580,
    "description": "A representative structural group within carbohydrates. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-monosaccharide",
    "name": "D-glucose",
    "kind": "compound",
    "parent": "monosaccharide",
    "x": 1135,
    "y": 725,
    "cid": 5793,
    "image": "assets/natural-products/compound-monosaccharide.png",
    "description": "Representative of the monosaccharide group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/5793"
  },
  {
    "id": "disaccharide",
    "name": "Disaccharide",
    "kind": "scaffold",
    "parent": "carbohydrates",
    "x": 1335,
    "y": 580,
    "description": "A representative structural group within carbohydrates. Representative examples are shown here; additional database classes can be explored from the family hub."
  },
  {
    "id": "compound-disaccharide",
    "name": "Sucrose",
    "kind": "compound",
    "parent": "disaccharide",
    "x": 1335,
    "y": 725,
    "cid": 5988,
    "image": "assets/natural-products/compound-disaccharide.png",
    "description": "Representative of the disaccharide group.",
    "source": "https://pubchem.ncbi.nlm.nih.gov/compound/5988"
  }
];
