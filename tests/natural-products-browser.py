"""COCONUT catalog integrity, scoped graph exploration, navigation and responsive UI."""
import os
from pathlib import Path
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width':1440, 'height':1100})
    errors, failures, images = [], [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: failures.append(r.url) if r.status >= 400 else None)
    page.on('request', lambda r: images.append(r.url) if '/natural-products/coconut/' in r.url else None)
    page.goto(os.environ.get('ATLAS_TEST_URL','http://127.0.0.1:8767/#natural-products'))
    expect(page.locator('h1')).to_have_text('Natural Product Atlas')
    expect(page.locator('#atlas-detail')).to_be_hidden()
    graph = page.locator('.atlas-canvas').bounding_box()
    frame = page.locator('.atlas-layout').bounding_box()
    assert abs(graph['width'] - (frame['width'] - 2)) < 2
    expect(page.locator('.atlas-family')).to_have_count(7)
    expect(page.locator('.atlas-node')).to_have_count(8)
    expect(page.locator('.catalog-note').last).to_contain_text(str(page.evaluate('naturalAtlasCatalog.filter(n => n.kind === "compound").length')) + ' compounds')
    assert not images, 'Do not download hundreds of structures at startup'
    data = page.evaluate('coconutAtlasNodes.filter(n => n.kind === "compound")')
    assert len(data) >= 730
    assert len(data) == page.evaluate('coconutAtlasMetadata.compoundCount')
    assert len({n['coconutId'].split('.')[0] for n in data}) == len(data)
    assert len({n['inchiKey'].split('-')[0] for n in data}) == len(data)
    assert len({n['name'].casefold() for n in data}) == len(data)
    assert page.evaluate('naturalAtlasCatalog.every(n => !n.parent || atlasNode(n.parent))')
    for node in data:
        assert node.get('classical') or node['annotationLevel'] >= 4
        assert node['source'] == 'https://coconut.naturalproducts.net/compounds/' + node['coconutId']
        assert ElementTree.parse(ROOT/node['image']).getroot().tag.endswith('svg')
    for family in page.evaluate('naturalAtlasCatalog.filter(n => n.kind === "family").map(n => n.id)'):
        page.locator('#atlas-reset').click()
        page.locator(f'[data-atlas-node="{family}"]').click()
        assert page.locator('.atlas-node').count() < 100
        assert page.locator('.atlas-children button').count() > 0
        page.locator('.atlas-children button').last.click()
        assert page.locator('.atlas-compound').count() > 0
    # A record from every pathway resolves to its own local structure and provenance.
    for pathway in sorted({n['pathway'] for n in data}):
        record = next(n for n in data if n['pathway'] == pathway)
        page.locator('#atlas-search').fill(record['coconutId'])
        expect(page.locator('#atlas-results button')).to_have_count(1)
        page.locator('#atlas-results button').click()
        expect(page.locator('#atlas-detail h2')).to_have_text(record['name'])
        expect(page.locator('#atlas-detail a').first).to_have_attribute('href',record['source'])
        page.wait_for_function("document.querySelector('.atlas-structure')?.naturalWidth > 0")
        expect(page.locator('.atlas-properties')).to_contain_text(record['classification'])
    page.locator('#atlas-search').fill('a')
    expect(page.locator('#atlas-results button')).to_have_count(30)
    expect(page.locator('#atlas-results')).to_contain_text('refine your search')
    page.locator('#atlas-search').fill('no-such-natural-product')
    expect(page.locator('#atlas-results')).to_contain_text('No atlas entries found')
    page.locator('#atlas-search').fill('')
    page.locator('#atlas-reset').click()
    page.locator('[data-atlas-node="alkaloids"]').click()
    expect(page.locator('#atlas-detail')).to_be_visible()
    assert page.locator('#atlas-detail').bounding_box()['y'] >= page.locator('.atlas-canvas').bounding_box()['y'] + page.locator('.atlas-canvas').bounding_box()['height']
    page.locator('#atlas-detail [data-atlas-select="sarpagine"]').click()
    page.locator('#atlas-detail [data-atlas-select="compound-sarpagine"]').click()
    page.locator('#atlas-detail [data-detail="dieckmann-condensation"]').click()
    expect(page.locator('#reaction-title')).to_contain_text('Dieckmann')
    page.locator('[data-atlas-return]').click()
    expect(page.locator('#atlas-mode')).to_have_value('synthetic')
    page.locator('#atlas-local').click()
    expect(page.locator('#atlas-local')).to_have_attribute('aria-pressed','true')
    node = page.locator('[data-atlas-node="sarpagine"]')
    bounds = node.bounding_box(); old = node.get_attribute('style')
    page.mouse.move(bounds['x']+bounds['width']/2,bounds['y']+bounds['height']/2)
    page.mouse.down();page.mouse.move(bounds['x']+bounds['width']/2+30,bounds['y']+bounds['height']/2+25,steps=4);page.mouse.up()
    assert old != node.get_attribute('style')
    expect(node).to_have_attribute('aria-pressed','true')
    page.locator('#atlas-reset').click()
    viewport = page.locator('#atlas-viewport'); viewport.focus()
    old = page.locator('#atlas-world').get_attribute('style')
    page.keyboard.press('ArrowRight');page.keyboard.press('+')
    assert old != page.locator('#atlas-world').get_attribute('style')
    page.locator('#atlas-reset').click()
    # All ten navigation links remain visible, with equal row membership at each breakpoint.
    for width, columns in [(1440,10),(1200,10),(1100,5),(900,5),(700,2),(390,1),(320,1)]:
        page.set_viewport_size({'width':width,'height':1100})
        page.wait_for_timeout(900)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        rows = {}
        for link in page.locator('.nav-item').all():
            expect(link).to_be_visible()
            box=link.bounding_box(); rows.setdefault(round(box['y']),[]).append(box)
            assert box['x'] >= 0 and box['x']+box['width'] <= width
        assert all(len(row)==columns for row in rows.values()), (width,rows)
        boxes=page.locator('.nav-item').evaluate_all('(els)=>els.map(e=>({x:e.getBoundingClientRect().x,w:e.getBoundingClientRect().width,sw:e.scrollWidth,cw:e.clientWidth}))')
        assert all(b['sw']<=b['cw']+1 for b in boxes), (width,boxes)
    page.locator('.menu-toggle').click()
    expect(page.locator('#main-navigation')).to_be_hidden()
    page.locator('.menu-toggle').click()
    page.get_by_role('button',name='Dark mode',exact=True).click()
    page.locator('#atlas-search').fill(data[0]['coconutId']);page.locator('#atlas-results button').click()
    expect(page.locator('.atlas-structure')).to_have_css('background-color','rgb(255, 255, 255)')
    page.locator('[data-page="library"]').click();expect(page.locator('h1')).to_have_text('Reaction library')
    page.locator('[data-page="natural-products"]').click();page.reload()
    expect(page.locator('.atlas-node')).to_have_count(8)
    page.set_viewport_size({'width':1440,'height':1100})
    page.screenshot(path='/tmp/coconut-atlas-desktop.png',full_page=True)
    assert not errors,errors
    assert not failures,failures
    browser.close()
    print('PASS: enriched sourced records and SVGs, all families, scoped graph, search, synthetic round trip, dragging, keyboard, header breakpoints, theme and reload.')
