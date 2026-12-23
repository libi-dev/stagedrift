"""Smoke test the local source page, or pass a standalone HTML filename."""
from pathlib import Path
import sys
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None
if not source:
    raise SystemExit('Pass a demo report generated with --demo --report NEW.html')
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('CHROME_CHANNEL', 'chrome'), headless=True)
    page = browser.new_page(viewport={'width': 1360, 'height': 1000}, offline=True)
    page.set_default_timeout(4500)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
    page.goto(source.as_uri())
    assert not errors, errors
    if os.getenv('PREVIEW'):
        page.screenshot(path=str(root / 'docs' / 'preview.png'), full_page=True)
    page.set_viewport_size({'width':390, 'height':844})
    assert page.evaluate('document.documentElement.scrollWidth <= 390'), 'mobile overflow'
    page.set_viewport_size({'width':1360, 'height':1000})
    assert page.locator('article:visible').count()==4
    page.select_option('#filter','case')
    assert page.locator('article:visible').count()==1
    assert 'Navbar.tsx' in page.inner_text('article:visible')
    page.fill('#q', 'Config')
    assert page.locator('article:visible').count()==0
    page.select_option('#filter','')
    assert page.locator('article:visible').count()==1
    page.fill('#q','')
    assert page.locator('article:visible').count()==4
    page.goto((root / 'docs/demo.html').as_uri())
    page.set_viewport_size({'width':375, 'height':812})
    assert page.evaluate('document.documentElement.scrollWidth <= 375')
    page.set_viewport_size({'width':1024, 'height':720})
    page.click('#forward')
    assert '@/ui/Navbar' in page.inner_text('#editor')
    assert '@/ui/navbar' in page.inner_text('#index')
    assert page.inner_text('#kind').startswith('Wrong case')
    page.click('#forward')
    assert page.locator('#finding.ok').count() == 1
    page.click('#back')
    assert page.locator('#finding.ok').count() == 0
    page.click('#full')
    assert page.locator('article:visible').count() == 4
    page.click('#replay')
    assert page.is_visible('#forward')
    assert not errors, errors
    browser.close()
    print(source.name, 'passed offline browser checks')
