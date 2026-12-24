"""Exercise DSH connection loss without touching the user's desktop profile."""
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from native_ui import launch_browser, read_text, txt

home = Path(os.environ["DSH_HOME"])
assert re.fullmatch(r"dsh-omo-qa-keys-[0-9a-f]{8}", home.name)
assert home.resolve().parent == Path(os.environ["TEMP"]).resolve()
url = re.search(r"http://127\.0\.0\.1:18742/\?token=[A-Za-z0-9_-]+",
                read_text(home/"log.out") + read_text(home/"log.err"))[0]

with sync_playwright() as pw:
    browser = launch_browser(pw)
    page = browser.new_page(viewport={"width": 1255, "height": 760}, locale="zh-CN")
    page.set_default_timeout(12000)
    page.add_init_script("""
        window.qaSockets = [];
        window.WebSocket = class extends WebSocket {
            constructor(...args) {
                super(...args);
                window.qaSockets.push(this);
            }
        };
    """)
    page.goto(url)
    txt(page, "继续").click()
    picker = page.locator(".omo-composer").first
    notice = page.locator(".omo-sync")
    expect(picker).to_be_enabled()
    if picker.input_value() != "sisyphus":
        picker.select_option("sisyphus")
        expect(picker).to_have_value("sisyphus")
    expect(picker).to_be_enabled()
    page.wait_for_timeout(500)
    reads, writes = [], []
    failures = 1

    def intercept_list(route):
        global failures
        reads.append(1)
        if failures:
            failures -= 1
            route.abort("failed")
        else:
            route.continue_()

    def refresh():
        page.evaluate("window.dispatchEvent(new Event('online'))")

    def no_raw_error():
        expect(page.locator(".omo-picker")).not_to_contain_text("Failed to fetch")
        expect(page.locator(".omo-picker .omo-error")).to_have_count(0)

    page.route("**/api/commands/list", intercept_list)
    refresh()
    expect(picker).to_have_attribute("aria-busy", "true")
    expect(picker).to_have_value("sisyphus")
    no_raw_error()
    expect(picker).to_have_attribute("aria-busy", "false")
    expect(notice).to_have_count(0)
    assert len(reads) == 2, len(reads)

    failures = 12
    reads.clear()
    refresh()
    expect(notice).to_have_text("重试", timeout=9000)
    expect(picker).to_have_value("sisyphus")
    no_raw_error()
    page.wait_for_timeout(500)
    assert len(reads) == 4, len(reads)
    failures = 0
    notice.click()
    expect(notice).to_have_count(0)
    expect(picker).to_have_value("sisyphus")
    assert len(reads) == 5, len(reads)

    def drop_reply(route):
        writes.append(1)
        response = route.fetch()
        assert response.ok
        route.abort("failed")

    page.route("**/api/commands/execute", drop_reply)
    picker.select_option("off")
    expect(picker).to_have_value("off")
    expect(picker).to_be_enabled()
    expect(picker).to_have_attribute("aria-busy", "false")
    expect(notice).to_have_count(0)
    assert len(writes) == 1, len(writes)
    page.unroute("**/api/commands/execute", drop_reply)

    def reject_switch(route):
        writes.append(1)
        route.abort("failed")

    page.route("**/api/commands/execute", reject_switch)
    picker.select_option("sisyphus")
    expect(notice).to_have_text("切换失败")
    expect(picker).to_have_value("off")
    no_raw_error()
    notice.click()
    expect(notice).to_have_count(0)
    assert len(writes) == 2, len(writes)
    page.unroute("**/api/commands/execute", reject_switch)
    picker.select_option("sisyphus")
    expect(picker).to_have_value("sisyphus")
    expect(picker).to_be_enabled()
    page.wait_for_timeout(500)
    failures = 4
    refresh()
    expect(notice).to_have_text("重试", timeout=9000)
    # Only the isolated browser loses its host connection. Neither a browser
    # online event nor a synthetic OMO event is sent during reconnection.
    before = page.evaluate("""() => {
        const open = window.qaSockets.filter(s => s.readyState === WebSocket.OPEN);
        for (const socket of open) socket.close();
        return window.qaSockets.length;
    }""")
    assert before > 0
    page.wait_for_function("n => window.qaSockets.slice(n).some(s => s.readyState === WebSocket.OPEN)", arg=before)
    expect(picker).to_have_attribute("aria-busy", "false")
    expect(picker).to_have_value("sisyphus")
    expect(notice).to_have_count(0)
    print("Verified DSH WebSocket reconnection")
    print("Verified transient failure, bounded retries, manual recovery, lost reply and rejected switch")
    browser.close()
