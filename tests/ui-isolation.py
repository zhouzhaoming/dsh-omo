"""Loopback-only verification of the public model patch. No production model calls."""
import json, os, re, time
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from native_ui import pick_role, launch_browser, read_text, txt, send

home = Path(os.environ['DSH_HOME'])
assert re.fullmatch(r'dsh-omo-qa-keys-[0-9a-f]{8}',home.name)
assert home.resolve().parent == Path(os.environ['TEMP']).resolve()
url = re.search(r'http://127\.0\.0\.1:18742/\?token=[A-Za-z0-9_-]+',read_text(home/'log.out')+read_text(home/'log.err'))[0]
with sync_playwright() as pw:
    browser = launch_browser(pw)
    p = browser.new_page(viewport={'width':1480,'height':1030},locale='zh-CN')
    p.set_default_timeout(15000)
    p.goto(url)
    p.wait_for_timeout(2500)
    if txt(p,'继续').is_visible():
        txt(p,'继续').click()
        p.wait_for_timeout(800)
    def request(page,tag,choice="sisyphus"):
        picker=page.locator('.omo-composer').first
        if picker.input_value()!=choice:
            pick_role(page, choice)
            expect(picker).to_be_enabled()
            expect(picker).to_have_value(choice)
        count=page.get_by_text('OMO_SMOKE',exact=True).count()
        key="OMO_TEST_ISOLATE_"+tag
        send(page,key)
        for _ in range(60):
            if page.get_by_text('OMO_SMOKE',exact=True).count()>count: break
            page.wait_for_timeout(300)
        assert page.get_by_text('OMO_SMOKE',exact=True).count()>count,key
        page.wait_for_timeout(700)
        rows=[r for r in map(json.loads,read_text(home/"fixture.jsonl").splitlines()) if r.get("tag")==key]
        assert rows,key
        return [{"omo":"omo_mcp" in r["tools"],"lsp":"mcp__lsp__status" in r["tools"],"model":r["model"],
                 "remote":[n for n in r["tools"] if n.startswith(("mcp__websearch__", "mcp__context7__", "mcp__grep_app__"))]} for r in rows]
    evidence={"first":request(p,"A")}
    b=browser.new_page(viewport={"width":1480,"height":1030},locale="zh-CN")
    b.goto(url)
    b.wait_for_timeout(2300)
    if txt(b,"继续").is_visible():
        txt(b,"继续").click()
        b.wait_for_timeout(800)
    from native_ui import new
    new(b)
    evidence["second"]=request(b,"B")
    evidence["off"]=request(b,"OFF","off")
    evidence["firstStillOn"]=request(p,"PING")
    evidence["reopen"]=request(b,"REOPEN")
    print(evidence)
    for k in ["first","second"]:
        assert not evidence[k][0]["lsp"] and evidence[k][-1]["lsp"]
    assert not evidence["off"][0]["omo"] and not evidence["off"][0]["lsp"]
    assert not evidence["off"][0]["remote"]
    assert evidence["firstStillOn"][0]["lsp"]
    assert evidence["reopen"][0]["omo"] and not evidence["reopen"][0]["lsp"]
    (home/"isolation.json").write_text(json.dumps(evidence,indent=2))
    browser.close()
