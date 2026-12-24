"""Exercise only the disposable loopback DSH web profile created by native-ui-modes.ps1."""
import json, os, re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from native_ui import pick_role, launch_browser, read_text, txt

home = Path(os.environ['DSH_HOME'])
assert re.fullmatch(r'dsh-omo-qa-keys-[0-9a-f]{8}',home.name)
assert home.resolve().parent == Path(os.environ['TEMP']).resolve()
url = re.search(r'http://127\.0\.0\.1:18742/\?token=[A-Za-z0-9_-]+',read_text(home/'log.out')+read_text(home/'log.err'))[0]
with sync_playwright() as pw:
    browser = launch_browser(pw)
    page = browser.new_page(viewport={'width':1480,'height':1030},locale='zh-CN')
    page.set_default_timeout(12000)
    page.goto(url)
    page.wait_for_timeout(2400)
    if txt(page,'继续').is_visible():
        txt(page,'继续').click()
    main=page.locator('.omo-composer')
    expected=['关闭 OMO','Sisyphus','Prometheus','Hephaestus','Oracle','资料核验']
    expect(main.locator('option')).to_have_text(expected)
    colors={}
    for role,color in [('sisyphus','rgb(18, 52, 86)'),('oracle','rgb(51, 102, 153)'),('inspector','rgb(119, 68, 17)'),('off',None)]:
        pick_role(page, role)
        expect(main).to_be_enabled()
        expect(main).to_have_value(role)
        if color:
            expect(main).to_have_css('border-inline-start-color',color)
            expect(main).to_have_css('border-inline-start-width','3px')
        else:
            assert main.evaluate("(e) => e.style.borderInlineStart")=='' 
        colors[role]=color
        assert page.locator('.omo-error').count()==0
    page.reload()
    expect(main.locator('option')).to_have_text(expected)
    expect(main).to_have_value('off')
    options=main.locator('option').all_text_contents()
    txt(page,'OMO').click()
    rows=page.locator('.omo-row')
    expect(rows).to_have_count(12)
    for label, text in [('Oracle','神谕者'),('Atlas','阿特拉斯'),('资料核验','自定义主智能体 · 可委派')]:
        target=rows.filter(has=page.get_by_text(label,exact=True))
        expect(target).to_have_count(1)
        expect(target.locator('.omo-muted')).to_have_text(text)
        expect(target.locator('.omo-title .omo-help button')).to_be_visible()
    expect(rows.filter(has=page.get_by_text("Oracle",exact=True)).locator('strong').first).to_have_css('border-inline-start-color',colors['oracle'])
    (home/'ui-modes.json').write_text(json.dumps({'options':options, 'colors':colors,'afterReload':'off','rows':rows.count()},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Verified DSH selector, color accents, role grouping and OFF after reload')
    browser.close()
