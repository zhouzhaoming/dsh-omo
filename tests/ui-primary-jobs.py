"""Exercise the native composer and approve only plans from the temporary loopback fixture."""
import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from native_ui import launch_browser, mode, new, read_text, send, txt
from primary_jobs import CASES

home = Path(os.environ["DSH_HOME"])
assert re.fullmatch(r"dsh-omo-qa-keys-[0-9a-f]{8}", home.name)
assert home.resolve().parent == Path(os.environ["TEMP"]).resolve()
url = re.search(r"http://127\.0\.0\.1:18742/\?token=[A-Za-z0-9_-]+",
                read_text(home / "log.out") + read_text(home / "log.err"))[0]
role = sys.argv[1]
executor = "sisyphus" if role == "prometheus" else role
review = role in ("prometheus", "atlas")


def records(case):
    rows = [json.loads(line) for line in read_text(home / "fixture.jsonl").splitlines() if line.endswith("}")]
    return [r for r in rows if r.get("tag") == "OMO_TEST_DSH_JOB_" + case and r.get("tools")]


with sync_playwright() as pw:
    browser = launch_browser(pw)
    p = browser.new_page(viewport={"width": 1560, "height": 980}, locale="zh-CN")
    p.set_default_timeout(20000)
    expect.set_options(timeout=20000)
    p.goto(url)
    txt(p, "继续").click()
    picker = p.locator(".omo-composer").first
    expect(picker).to_have_value("sisyphus")
    for index, (case, request) in enumerate(CASES["ui"].items()):
        print("START", role, case, flush=True)
        if index:
            new(p)
            # Don't click the previous conversation's composer during navigation.
            expect(txt(p, "OMO_FINISHED_" + previous)).not_to_be_visible()
            expect(picker).to_have_value("sisyphus")
        mode(p, role)
        if role == "atlas":
            mode(p, "prometheus")
        send(p, request, 300)
        if review:
            approve = txt(p, "同意执行")
            expect(approve).to_be_visible()
            expect(picker).to_have_value("prometheus")
            before = records(case)
            assert len(before) == 1 and before[0]["plan"] and before[0]["planner"]
            assert before[0]["tool_call"] == "exit_plan_mode"
            approve.click()
        expect(picker).to_have_value(executor)
        expect(txt(p, "OMO_FINISHED_" + case)).to_be_visible()
        rows = records(case)
        assert len(rows) >= 1 + int(review) and not rows[-1]["tool_call"]
        for after in rows[int(review):]:
            assert after["approved"] == review and not after["plan"] and not after["planner"]
            assert after["atlas"] == (role == "atlas") and not after["waiting"]
        print("PASS", role, case, flush=True)
        previous = case
    # Finish the last conversation's writes before tearing down the browser.
    p.close()
    browser.close()
