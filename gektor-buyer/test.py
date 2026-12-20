import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8111/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=sys.argv[2] if len(sys.argv)>2 else None)
    page = browser.new_page()
    for w in (320,390,691,921,1120,1440):
        page.set_viewport_size(dict(width=w,height=900))
        page.goto(url)
        page.wait_for_selector('tbody tr')
        print(w,page.evaluate('document.documentElement.scrollWidth'))
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert page.locator('tbody tr').count()==10
        assert '131 786 ₽' in page.inner_text('aside strong').replace('\xa0',' ')
        page.click('#company')
        assert 'buyer@example.com' in page.inner_text('dialog')
        page.keyboard.press('Escape')
        page.click('#filters button:last-child')
        assert page.locator('tbody tr').count()==1 and '₽' not in page.inner_text('tbody')
        with page.expect_download() as download:
            page.click('a')
        assert download.value.path().read_bytes()==Path('docs/invoice-demo.pdf').read_bytes()
        for index,n in [(0,0),(2,10),(1,9)]:
            page.select_option('select',index=index)
            assert page.locator('tbody em').count()==10-n
    browser.close()
