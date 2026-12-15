"""Molecule clicks reveal sourced data, including complete locally stored records."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':1440,'height':1000},reduced_motion='reduce')
    page.route('https://www.googletagmanager.com/**',lambda r:r.abort())
    errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(os.environ.get('ATLAS_TEST_URL','http://127.0.0.1:8767/#natural-products'))
    page.wait_for_selector('#atlas-search')
    compounds=page.evaluate('naturalAtlasCatalog.filter(n => n.kind === "compound")')
    for node in compounds:
        record=json.loads((ROOT/node['recordFile']).read_text())
        if node.get('coconutId'):
            assert record['identifier']==node['coconutId']
            assert record['standard_inchi_key']==node['inchiKey']
            assert {'organisms','dois','synonyms','murcko_framework'} <= record.keys()
        else:
            assert record['properties']['CID']==node['cid']
            assert record['record']['PC_Compounds']
    for name in ['Morphine','Quinine','Strychnine','Cholesterol']:
        assert any(n['name'].lower()==name.lower() for n in compounds), name
    page.locator('#atlas-search').fill('C19753')
    page.locator('#atlas-results button').first.click()
    expect(page.locator('#atlas-record')).to_contain_text('Calendula arvensis')
    label=page.locator('[data-atlas-node="coconut-cnp0304814-4"] > span')
    label.scroll_into_view_if_needed(); label.click()
    page.wait_for_timeout(100)
    expect(page.locator('#atlas-detail')).to_be_focused()
    assert page.locator('#atlas-detail').bounding_box()['y'] < 1000
    expect(page.locator('#atlas-record')).to_contain_text('Download complete imported record')
    page.set_viewport_size({'width':390,'height':844})
    page.locator('#atlas-search').fill('Morphine')
    page.locator('#atlas-results button').filter(has_text='Morphine').first.click()
    expect(page.locator('#atlas-record')).to_contain_text('Download complete imported record')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors,errors
    browser.close()
print('PASS: all compound records, classical examples, clickable labels, visible details and mobile layout.')
