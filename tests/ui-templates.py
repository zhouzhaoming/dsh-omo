"""Verify persisted templates against real DSH requests to the loopback fixture."""
import json, os, re, sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from native_ui import launch_browser, new, read_text, send, txt

home = Path(os.environ['DSH_HOME'])
assert re.fullmatch(r'dsh-omo-qa-keys-[0-9a-f]{8}', home.name)
assert home.resolve().parent == Path(os.environ['TEMP']).resolve()
url = re.search(r'http://127\.0\.0\.1:18742/\?token=[A-Za-z0-9_-]+',
                read_text(home/'log.out') + read_text(home/'log.err'))[0]

with sync_playwright() as pw:
    browser = launch_browser(pw)
    page = browser.new_page(viewport={'width': 1440, 'height': 960}, locale='zh-CN')
    page.set_default_timeout(12000)
    panel = page.locator('.omo-page')
    dialog = panel.get_by_role('dialog')
    area = panel.get_by_label('系统提示词', exact=True)
    def button(where, label):
        return where.get_by_role('button', name=label, exact=True)
    def tab(title):
        if not panel.is_visible():
            expect(page.locator('.omo-composer').first).to_have_value('sisyphus')
            txt(page, 'OMO').click()
        panel.get_by_role('tab', name=title, exact=True).click()
    def finish():
        button(dialog, '保存').click()
        expect(dialog).to_have_count(0)
        expect(panel.get_by_role('alert')).to_have_count(0)
    def config(value, create=False):
        button(panel, '全局变量').click()
        if create:
            button(dialog, '添加变量').click()
            dialog.get_by_label('变量名 1').fill('project')
        dialog.get_by_label('变量值 1').fill(value)
        if create:
            page.screenshot(path=str(home/'variables.png'))
        finish()
    def request(tag):
        expect(new(page)).to_have_value("sisyphus")
        send(page, tag)
        expect(txt(page, 'OMO_SMOKE')).to_be_visible(timeout=25000)
        for _ in range(60):
            records = [json.loads(line) for line in read_text(home/'fixture.jsonl').splitlines() if line.endswith('}')]
            result = {r['tag']:r for r in records if r.get('template')}
            if tag in result and (tag != 'OMO_TEST_BUDGET' or 'OMO_TEST_LIMITED_CONTEXT' in result):
                return result
            page.wait_for_timeout(200)
        raise AssertionError((tag,list(result)))
    try:
        page.goto(url)
        txt(page, '继续').click()
        tab('智能体提示词')
        expect(area).to_have_value(re.compile('## Intent Gate'))
        core = area.input_value().split('</omo-model-core>')[0] + '</omo-model-core>'
        assert '{{system.workstation}}' in core and '{{omo.modelCore}}' not in core
        tip = panel.locator('.omo-value-tip')
        panel.locator('.omo-original summary').click()
        for lang in ['英文', '中文']:
            panel.get_by_role('tab', name=lang, exact=True).click()
            panel.locator('.omo-original mark[data-field="system.workstation"]').hover()
            expect(tip.locator('pre')).to_contain_text(sys.platform)
            if lang == '中文':
                page.screenshot(path=str(home/'workstation.png'))
            page.keyboard.press('Escape')
            panel.locator('.omo-original mark[data-field="model.id"]').hover()
            expect(tip).to_contain_text('当前模型标识')
            expect(tip.locator('pre')).to_contain_text('omo-fixture')
            page.keyboard.press('Escape')
        panel.locator('.omo-original summary').click()
        area.fill(core+'\nQA_TMPL[{{role.id}}|{{model.full}}|{{system.platform}}|project]')
        area.select_text()
        area.evaluate('e => e.setSelectionRange(e.value.length-8, e.value.length-1)')
        config('first', True)
        area.evaluate('e => e.setSelectionRange(e.value.length-8, e.value.length-1)')
        panel.get_by_label('插入变量').select_option('var.project')
        template = core+'\nQA_TMPL[{{role.id}}|{{model.full}}|{{system.platform}}|{{var.project}}]'
        expect(area).to_have_value(template)
        def hover_field(key, expected):
            token = panel.locator('.omo-code-area mark[data-field="'+key+'"]').first
            box = token.bounding_box()
            page.mouse.move(box['x']+8,box['y']+6)
            expect(tip.locator('pre')).to_have_text(expected)
        area.evaluate('e=>e.scrollTop=e.scrollHeight')
        expect(panel.locator('.omo-code-area mark[data-field="var.project"]')).to_be_in_viewport()
        hover_field('var.project','first')
        hover_field('model.full','omo-fixture/omo-fixture')
        hover_field('system.platform',sys.platform)
        page.screenshot(path=str(home/'hover.png'))
        page.keyboard.press('Escape')
        button(panel, '保存').click()
        expect(panel.get_by_text('已自定义模板', exact=True)).to_be_visible()
        page.screenshot(path=str(home/'role-template.png'))
        tab('分类模型')
        button(panel.locator('[data-id="quick"]'), '设置').click()
        dialog.get_by_label('模型', exact=True).select_option(label='OMO reasoning fixture')
        dialog.get_by_label('推理等级').select_option('low')
        field = dialog.get_by_label('提示词', exact=True)
        field.fill('QA_TMPL[{{category.id}}|{{model.id}}|{{model.reasoningEffort}}|{{var.project}}]')
        finish()
        page.reload()
        tab('智能体提示词')
        expect(area).to_have_value(template)
        first = request('OMO_TEST_BUDGET')
        parent = first['OMO_TEST_BUDGET']
        child = first['OMO_TEST_LIMITED_CONTEXT']
        assert parent['template'] == [f'sisyphus|omo-fixture/omo-fixture|{sys.platform}|first'], parent['template']
        assert child['template'] == ['quick|omo-think|low|first'], child['template']
        assert json.loads(parent['core'][0])['id'] == 'omo-fixture'
        tab('智能体提示词')
        config('second')
        tab('智能体模型')
        panel.locator('[data-id="sisyphus"]').get_by_label('模型', exact=True).select_option(
            label='OMO model variant fixture')
        expect(panel.locator('[data-id="sisyphus"]').get_by_label('推理等级')).to_be_visible()
        tab('智能体提示词')
        expect(area).to_have_value(template)
        second = request('OMO_TEST_TEMPLATE_SWITCH')['OMO_TEST_TEMPLATE_SWITCH']
        assert second['template'] == [f'sisyphus|omo-fixture/gpt-5.5-omo-test|{sys.platform}|second'], second['template']
        assert json.loads(second['core'][0])['id'] == 'gpt-5.5-omo-test'
        tab('智能体提示词')
        button(panel, '恢复默认').click()
        expect(panel.get_by_text('默认模板', exact=True)).to_be_visible()
        expect(area).to_have_value(re.compile(r'\{\{omo.environment\}\}$'))
        button(panel, '全局变量').click()
        button(dialog, '删除').click()
        finish()
        expect(panel.locator('option[value="var.project"]')).to_have_count(0)
        tab('自动工作模式')
        pick = panel.get_by_label('默认智能体', exact=True)
        expect(panel.locator('.omo-setting').first).to_contain_text('默认智能体')
        expect(pick.locator('option')).to_have_text(['关闭 OMO','Sisyphus','Hephaestus','Prometheus','Atlas'])
        expect(pick).to_have_value('sisyphus')
        def set_default(role):
            pick.select_option(role)
            expect(pick).to_be_enabled()
            expect(pick).to_have_value(role)
            expect(panel.locator('.omo-error')).to_have_count(0)
        set_default('atlas')
        page.reload()
        tab('自动工作模式')
        expect(pick).to_have_value('atlas')
        page.screenshot(path=str(home/'default-role.png'))
        expect(new(page)).to_have_value('atlas')
        send(page,'OMO_TEST_PRIMARY_ATLAS')
        expect(page.locator('.omo-composer').first).to_have_value('atlas')
        txt(page,'OMO').click()
        panel.get_by_role('tab', name='自动工作模式', exact=True).click()
        set_default('off')
        expect(new(page)).to_have_value('off')
        expect(page.locator('.omo-composer').first.locator('option')).to_have_count(5)
        # The loopback provider names every saved session OMO_SMOKE, newest first.
        txt(page,'OMO_SMOKE').click()
        expect(txt(page,'OMO_TEST_PRIMARY_ATLAS')).to_be_visible()
        expect(page.locator('.omo-composer').first).to_have_value('atlas')
        print('Verified new session defaults, OFF and unchanged existing Atlas session')
        evidence = [r['template'] for r in (parent, child, second)]
        (home/'templates.json').write_text(json.dumps(evidence, indent=2), encoding='utf8')
        print('Verified DSH variable storage, reload, role and category requests, model switch and reset', evidence)
    except Exception:
        page.screenshot(path=str(home/'template-failure.png'))
        print(panel.locator('.omo-error').all_text_contents())
        raise
    finally:
        browser.close()
