"""Check the native @ menu, command dispatch and category binding in a disposable profile."""
import json
import os
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from native_ui import discover, launch_browser, read_text, txt

home = Path(os.environ["DSH_HOME"])
assert home.resolve().parent == Path(os.environ["TEMP"]).resolve()
assert re.fullmatch(r"dsh-omo-qa-keys-[0-9a-f]{8}", home.name)
url = re.search(r"http://127\.0\.0\.1:18742/\?token=[A-Za-z0-9_-]+",
                read_text(home / "log.out") + read_text(home / "log.err"))[0]
with sync_playwright() as pw:
    browser = launch_browser(pw)
    page = browser.new_page(viewport={"width": 1500, "height": 980}, locale="zh-CN")
    page.set_default_timeout(15000)
    page.goto(url)
    txt(page, "继续").click()
    picker = page.locator(".omo-composer").first
    expect(picker).to_have_value("sisyphus")
    expect(picker).to_have_attribute("aria-busy", "false")
    assert not picker.locator("option[value=writer]").count()
    box = discover(page)
    box.press_sequentially("@writer", delay=90)
    expect(box).to_have_text("@writer")
    menu = page.get_by_text("Writing · 写作", exact=False).first
    expect(menu).to_be_visible(timeout=12000)
    expect(picker).to_have_attribute("aria-busy", "false")
    menu.click()
    expect(menu).to_have_count(0)
    # Claiming @writer resolves asynchronously in the native composer.
    expect(box).to_have_attribute("data-phase", "claimed", timeout=12000)
    expect(box.locator('[data-composer-command="omo-wake"]')).to_have_text("@writer")
    page.keyboard.insert_text("OMO_TEST_DSH_WRITER_MENU 编写 guide.md")
    page.keyboard.press("Enter")
    for _ in range(180):
        rows = [json.loads(line) for line in read_text(home/"fixture.jsonl").splitlines() if line.endswith("}")]
        calls = [r for r in rows if r.get("tag") == "OMO_TEST_DSH_WRITER_MENU" and r.get("tool_call") == "write"]
        if calls and list((home/"work").rglob("guide.md")):
            break
        page.wait_for_timeout(150)
    assert len(calls) == 1, (calls, page.locator("body").inner_text()[-350:])
    assert calls[0]["model"] == "gpt-5.5-omo-test" and calls[0]["effort"] == "medium"
    assert "QA_DOCUMENT_BODY" in next((home/"work").rglob("guide.md")).read_text(encoding="utf-8")
    expect(picker).to_have_value("sisyphus")
    browser.close()
    print("PASS: @writer selects Writing, uses its model and writes guide.md once")
