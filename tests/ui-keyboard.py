"""Test the OMO keyboard path in a disposable DSH Web profile on loopback."""
from argparse import ArgumentParser
import os
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from native_ui import launch_browser, read_text, txt

parser = ArgumentParser()
parser.add_argument('--removed', action='store_true')
args = parser.parse_args()
u=Path(os.environ['DSH_HOME'])
assert re.fullmatch(r'dsh-omo-qa-keys-[a-f0-9-]{8,}', u.name)
assert u.resolve().parent == Path(os.environ['TEMP']).resolve()
url=re.search(r'http://127\.0\.0\.1:18742/\?token=[A-Za-z0-9_-]+',read_text(u/'log.out')+read_text(u/'log.err'))[0]
with sync_playwright() as pw:
    browser=launch_browser(pw)
    p=browser.new_page(viewport={'width':1480,'height':1030},locale='zh-CN')
    p.set_default_timeout(8000)
    p.goto(url)
    p.wait_for_timeout(2400)
    if txt(p,'继续').is_visible():
        txt(p,'继续').click()
        p.wait_for_timeout(900)
    if args.removed:
        txt(p, '新会话').wait_for()
        assert p.locator(".omo-composer").count()==0
        assert txt(p,'OMO').count()==0
        txt(p, '更多').click()
        p.wait_for_timeout(350)
        assert txt(p,'OMO').count()==0
        print('No OMO panel or composer after removal')
        browser.close()
        raise SystemExit(0)
    main=p.locator(".omo-composer")
    events=[]
    def observe(request):
        endpoint=request.url.split('/api/')[-1].split('?')[0]
        if endpoint in ('omoRole/select','commands/execute'):
            events.append(endpoint)
    p.on('request',observe)
    assert main.locator('option').all_text_contents()==['关闭 OMO','Sisyphus','Prometheus','Atlas','Hephaestus']
    expect(main).to_be_enabled()
    assert main.locator('option[data-label]').evaluate_all('els => els.map(e=>e.dataset.label)') == ['Ultraworker','Plan Builder','Plan Executor','Deep Agent']
    main.click()
    p.screenshot(path=str(u/'picker.png'))
    p.keyboard.press('Escape')
    main.focus()
    # Replay an unintended sweep through the options without user gestures.
    for role in ('off','sisyphus','prometheus','atlas','hephaestus','off'):
        main.select_option(role)
    main.dispatch_event('keydown',{'key':'ArrowDown'})
    main.press('a')
    p.evaluate("window.dispatchEvent(new Event('online'))")
    p.wait_for_timeout(500)
    expect(main).to_have_value("sisyphus")
    assert events==[],events
    # Highlighting, scrolling through roles and dismissing must never commit.
    main.press('ArrowDown')
    p.keyboard.press('End')
    p.keyboard.press('Home')
    p.keyboard.down('ArrowDown')
    p.keyboard.down('ArrowDown') # OS auto-repeat of a held key
    p.keyboard.up('ArrowDown')
    expect(main.locator('option:focus')).to_have_text("Prometheus")
    p.keyboard.press('Escape')
    for dismiss in ('Tab', 'outside'):
        main.click()
        p.keyboard.press('ArrowUp')
        if dismiss=='Tab':
            p.keyboard.press('Tab')
        else:
            p.mouse.click(500, 160)
        expect(main).to_have_value("sisyphus")
    assert events==[],events
    for key, role in [('Home','off'), ('ArrowDown','sisyphus'), ('Home','off')]:
        main.press('Enter')
        p.keyboard.press(key)
        expect(main.locator('option:focus')).to_have_attribute('value',role)
        assert main.input_value()!=role
        p.keyboard.press('Enter')
        expect(main).to_have_value(role)
        expect(main).to_be_enabled()
    assert events==['omoRole/select']*3,events
    print('Navigation, dismissal, synthetic changes: no writes. Enter: one request per selection.')
    txt(p,'OMO').click()
    p.locator('.omo-page').wait_for()
    p.wait_for_timeout(820)
    tabs=p.locator('.omo-tab')
    assert tabs.all_text_contents()==['智能体模型','分类模型','智能体提示词','自动工作模式']
    tabs.nth(0).focus()
    for i in range(4):
        active=p.locator('.omo-tab:focus')
        assert active.count()==1
        p.keyboard.press('Enter')
        p.wait_for_timeout(160)
        assert tabs.nth(i).get_attribute('aria-selected')=='true'
        print(tabs.nth(i).inner_text(),p.locator('.omo-row').count())
        if i==1: assert p.locator('.omo-row').count()==8
        if i<3:p.keyboard.press('Tab')
    p.keyboard.press("Shift+Tab")
    p.keyboard.press("Space")
    edit=p.get_by_label('系统提示词',exact=True)
    edit.wait_for()
    expect(tabs.nth(2)).to_have_attribute("aria-selected","true")
    p.wait_for_timeout(450)
    def save_button():
        edit.focus()
        p.keyboard.press("Tab")
        assert p.locator(':focus').inner_text()=='恢复默认'
        p.keyboard.press("Tab")
        assert p.locator(':focus').inner_text()=='保存'
        p.keyboard.press("Enter")
        expect(p.locator('.omo-actions').get_by_text('保存',exact=True)).to_be_enabled(timeout=15000)
        assert not p.locator(".omo-error").count()
    base=edit.input_value()
    assert len(base)>100 and "DSH_QA_KEYS_50" not in base
    edit.focus()
    p.keyboard.press("Control+End")
    p.keyboard.press("Enter")
    p.keyboard.type("DSH_QA_KEYS_50")
    save_button()
    expect(p.locator('.omo-prompt-layout')).to_contain_text("已自定义模板")
    tabs.nth(1).press('Enter')
    expect(tabs.nth(1)).to_have_attribute("aria-selected","true")
    expect(p.locator('.omo-row')).to_have_count(8)
    tabs.nth(2).press('Enter')
    expect(tabs.nth(2)).to_have_attribute("aria-selected","true")
    expect(edit).to_have_value(re.compile('DSH_QA_KEYS_50$'))
    assert edit.input_value().endswith("DSH_QA_KEYS_50")
    edit.focus()
    p.keyboard.press('Tab')
    p.keyboard.press('Space')
    expect(edit).to_have_value(base,timeout=15000)
    expect(p.locator('.omo-prompt-layout')).to_contain_text("默认模板")
    assert edit.input_value()==base
    print('Keyboard save and reset OK',len(base))
    browser.close()
