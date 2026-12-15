"""Dense atlas readability, centered markers, unfolding, and reduced motion."""
import os
from playwright.sync_api import sync_playwright


def readable_labels(page):
    labels = page.locator('.atlas-node:not(.label-hidden) > span').evaluate_all(
        '(els) => els.map(e => { const r=e.getBoundingClientRect(); '
        'return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}; })'
    )
    assert labels
    for i, a in enumerate(labels):
        for b in labels[i + 1:]:
            assert not (a['left'] < b['right'] and a['right'] > b['left']
                        and a['top'] < b['bottom'] and a['bottom'] > b['top'])


with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 1440, 'height': 1100})
    page.route('https://www.googletagmanager.com/**', lambda route: route.abort())
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(os.environ.get('ATLAS_TEST_URL', 'http://127.0.0.1:8767/#natural-products'))
    page.wait_for_selector('[data-atlas-node="terpenoids"]')
    before = page.evaluate('''() => {
        document.querySelector('[data-atlas-node="terpenoids"]').click();
        if (!document.querySelector('#atlas-world').classList.contains('is-unfolding'))
            throw new Error('Expected outward animation');
        return document.querySelector('.atlas-node.atlas-scaffold').getAttribute('style');
    }''')
    page.wait_for_function("!document.querySelector('#atlas-world').classList.contains('is-unfolding')")
    assert before != page.locator('.atlas-node.atlas-scaffold').first.get_attribute('style')
    assert page.locator('.atlas-node.atlas-scaffold').count() == page.evaluate('atlasChildren("terpenoids").length')
    positions = page.locator('.atlas-node').evaluate_all('(els)=>els.map(e=>e.style.left+","+e.style.top)')
    assert len(set(positions)) == len(positions)
    page.mouse.move(0, 0)
    readable_labels(page)

    def marker():
        return page.locator('[data-atlas-node="terpenoids"]').evaluate('''e => {
            const button=getComputedStyle(e), dot=getComputedStyle(e,'::before');
            const scale=Number(getComputedStyle(document.querySelector('#atlas-world')).getPropertyValue('--atlas-scale'));
            return {x:parseFloat(dot.left)-parseFloat(button.width)/2,
                    y:parseFloat(dot.top)-parseFloat(button.height)/2,
                    size:parseFloat(dot.width)*scale};
        }''')

    initial = marker()
    assert abs(initial['x']) < .1 and abs(initial['y']) < .1
    for _ in range(5):
        page.locator('[data-atlas-zoom="1.35"]').click()
    readable_labels(page)
    assert abs(marker()['size'] - initial['size']) < .1
    page.emulate_media(reduced_motion='reduce')
    page.locator('#atlas-reset').click()
    page.locator('[data-atlas-node="terpenoids"]').click()
    assert not page.locator('.is-unfolding').count()
    page.set_viewport_size({'width': 390, 'height': 844})
    page.wait_for_timeout(200)
    readable_labels(page)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors, errors
    browser.close()
    print('PASS: dense layout, nonoverlapping labels, centered constant-size markers, unfolding and reduced motion.')
