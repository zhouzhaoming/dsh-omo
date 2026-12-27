"""Use a temporary DSH web profile and the loopback model. Never send real prompts."""
import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from native_ui import launch_browser, mode, new, read_text, send, settings, txt

home = Path(os.environ["DSH_HOME"])
assert re.fullmatch(r"dsh-omo-qa-keys-[0-9a-f]{8}", home.name)
assert home.resolve().parent == Path(os.environ["TEMP"]).resolve()
url = re.search(r"http://127\.0\.0\.1:18742/\?token=[A-Za-z0-9_-]+",
                read_text(home / "log.out") + read_text(home / "log.err"))[0]


def records(case):
    rows = [json.loads(line) for line in read_text(home / "fixture.jsonl").splitlines() if line.endswith("}")]
    return [r for r in rows if r.get("tag") == "OMO_TEST_DSH_" + case and r.get("tools")]


with sync_playwright() as pw:
    browser = launch_browser(pw)
    p = browser.new_page(viewport={"width": 1560, "height": 980}, locale="zh-CN")
    p.set_default_timeout(12000)
    p.goto(url)
    if "--resume" not in sys.argv:
        txt(p, "继续").click()
    picker = p.locator(".omo-composer").first

    def request(line):
        send(p, line, 300)

    def settled():
        expect(txt(p, "OMO_SMOKE")).to_be_visible()
        p.wait_for_timeout(450)

    def row(case, count=1):
        for _ in range(100):
            rows = records(case)
            if len(rows) >= count:
                return rows[count-1]
            p.wait_for_timeout(100)
        raise AssertionError((case, count, len(rows), p.locator("body").inner_text()[-460:]))

    def review(case, command=""):
        request(command + "OMO_TEST_DSH_" + case)
        expect(txt(p, "同意执行")).to_be_visible()
        expect(picker).to_have_value("prometheus")
        start = row(case)
        assert start["plan"] and start["planner"] and not start["goal"] and not start["legacy"]
        assert start["model"] == "omo-think" and start["effort"] == "high"
        assert start["tool_call"] == "exit_plan_mode"

    def approve(case, goal=False, executor="sisyphus"):
        txt(p, "同意执行").click()
        expect(picker).to_have_value(executor)
        after = row(case, 2)
        assert after["approved"] and not after["plan"] and not after["planner"]
        assert after["model"] == "omo-fixture" and after["effort"] is None
        assert after["goal"] == goal and after["omo"]
        assert after["atlas"] == (executor == "atlas") and not after["legacy"]
        assert after["plan_body"]
        settled()

    if "--resume" in sys.argv:
        txt(p, "Atlas resume QA").click()
        expect(picker).to_have_value("atlas")
        assert len(records("REVIEW_COLD")) == 3
        request("OMO_TEST_DSH_RESTORED")
        after = row("RESTORED")
        assert after["atlas"] and after["plan_body"] and after["native_todo"]
        assert not after["legacy"] and not after["planner"] and not after["waiting"]
        assert not after["tool_call"] and len(records("REVIEW_COLD")) == 3
        assert not list((home / "work").rglob(".omo"))
        browser.close()
        print("PASS: cold restore of native plan and task history without duplicate dispatch")
        sys.exit(0)

    expect(picker).to_have_value("sisyphus")
    if "--goal-switch" in sys.argv:
        toggle = p.get_by_role("checkbox", name="自动创建 Goal", exact=True)
        settings(p, "自动工作模式")
        expect(toggle).to_be_checked()
        # The checkbox reflects the async settings response after DSH saves the patch.
        toggle.click()
        expect(toggle).not_to_be_checked()
        p.wait_for_timeout(600)
        new(p)
        request("OMO_TEST_DSH_MANUAL_ONLY 帮我创建 Goal")
        manual = row("MANUAL_ONLY")
        assert manual["omo"] and "create_goal" not in manual["tools"]
        assert {"get_goal", "update_goal"} <= set(manual["tools"])
        settled()
        new(p)
        request("/goal OMO_TEST_DSH_FINISH")
        finish = row("FINISH", 3)
        assert [r["tool_call"] for r in records("FINISH")] == ["get_goal", "update_goal", None]
        assert row("FINISH")["goal"] and finish["complete"]
        assert all("create_goal" not in r["tools"] for r in records("FINISH"))
        settled()
        new(p)
        mode(p, "off")
        request("OMO_TEST_DSH_NATIVE_TOOLS")
        native = row("NATIVE_TOOLS")
        assert not native["omo"] and "create_goal" in native["tools"]
        settled()
        settings(p, "自动工作模式")
        expect(toggle).not_to_be_checked()
        toggle.click()
        expect(toggle).to_be_checked()
        p.wait_for_timeout(600)
        new(p)
        mode(p, "sisyphus")
        request("OMO_TEST_DSH_AUTO_RESTORED")
        restored = row("AUTO_RESTORED")
        assert restored["omo"] and "create_goal" in restored["tools"]
        browser.close()
        print("PASS: default on, manual /goal completion, native OFF tools and re-enable")
        sys.exit(0)
    # Use the editable profile layer. A --patch on dsh-omo would lock the
    # namespace and prevent later template edits through native settings.
    settings(p)
    planner = p.locator('.omo-row[data-id="prometheus"]')
    model = planner.get_by_label("模型", exact=True)
    effort = planner.get_by_label("推理等级")
    # Hold the first save open until the UI has committed to its busy state.
    # DSH may notify the panel before the mutation response comes back.
    saves = []
    def delayed_save(route):
        response = route.fetch()
        assert response.ok
        saves.append(1)
        if len(saves) == 1:
            expect(model).to_be_disabled()
        route.fulfill(response=response)
    p.route("**/api/settings/mutate", delayed_save)
    model.select_option(label="OMO reasoning fixture")
    effort.select_option("high")
    expect(effort).to_be_enabled()
    expect(effort).to_have_value("high")
    assert len(saves) == 2, saves
    p.unroute("**/api/settings/mutate", delayed_save)
    new(p)
    mode(p, "prometheus")
    review("REVIEW_ROLE")
    approve("REVIEW_ROLE")
    mode(p, "atlas")
    request("OMO_TEST_DSH_LATER")
    assert row("LATER")["atlas"] and row("LATER")["plan_body"]

    new(p)
    mode(p, "atlas")
    request("OMO_TEST_DSH_NO_PLAN")
    settled()
    assert row("NO_PLAN")["waiting"] and not row("NO_PLAN")["atlas"]
    if row("NO_PLAN")["tool_call"] == "write":
        assert row("NO_PLAN", 2)["denied"]
    assert not list((home / "work").rglob("must-not-exist.txt"))

    new(p)
    mode(p, "atlas")
    mode(p, "prometheus")
    review("REVIEW_ATLAS")
    approve("REVIEW_ATLAS", executor="atlas")
    assert row("ATLAS_WORKER")["omo"]
    assert len(records("ATLAS_WORKER")) == 1
    assert row("REVIEW_ATLAS", 3)["atlas"]
    mode(p, "prometheus")
    request("OMO_TEST_DSH_REPLAN")
    settled()
    send(p, "/plan off")
    expect(picker).to_have_value("atlas")
    request("OMO_TEST_DSH_SUPERSEDED")
    assert row("SUPERSEDED")["waiting"] and not row("SUPERSEDED")["atlas"]

    new(p)
    review("REVIEW_SLASH", "/plan ")
    txt(p, "要求修改").click()
    p.wait_for_timeout(600)
    request("OMO_TEST_DSH_REVISE")
    settled()
    assert row("REVISE")["planner"]
    send(p, "/plan off")
    expect(picker).to_have_value("sisyphus")
    request("OMO_TEST_DSH_LEFT")
    left = row("LEFT")
    assert not left["plan"] and not left["approved"] and not left["goal"]
    settled()
    mode(p, "atlas")
    request("OMO_TEST_DSH_DECLINED")
    assert row("DECLINED")["waiting"] and not row("DECLINED")["atlas"]

    new(p)
    mode(p, "hephaestus")
    mode(p, "prometheus")
    request("OMO_TEST_DSH_CONSULT")
    child = row("READONLY")
    assert child["inline_review"] and child["consult"] and not child["planner"]
    assert not set(child["tools"]).intersection({"write", "edit", "pwsh", "bash", "subagent"})
    assert row("CONSULT", 2)["planner"]
    settled()
    send(p, "/plan off")
    expect(picker).to_have_value("hephaestus")

    new(p)
    request("/plan OMO_TEST_DSH_SETUP")
    settled()
    send(p, "/goal OMO_TEST_DSH_BOTH")
    expect(txt(p, "已暂停的目标")).to_be_visible()
    assert records("BOTH") == []
    review("REVIEW_BOTH")
    approve("REVIEW_BOTH", True)
    assert row("BOTH", 2)["rounds"] == 2
    assert all(r["goal"] and not r["plan"] for r in records("BOTH"))

    new(p)
    settings(p, "智能体提示词")
    panel = p.locator(".omo-page")
    area = panel.get_by_label("系统提示词", exact=True)
    button = lambda name: panel.get_by_role("button", name=name, exact=True)
    button("Goal 目标增强").click()
    original = area.input_value()
    panel.locator(".omo-original summary").click()
    panel.get_by_role("tab", name="中文").click()
    expect(panel.locator(".omo-original pre")).to_contain_text("逐项验收")
    template = "{{omo.default}}\nQA_GOAL[{{role.id}}|{{model.id}}]"
    area.fill(template)
    button("保存").click()
    expect(button("保存")).to_be_enabled()
    assert not panel.get_by_role("alert").count(), panel.get_by_role("alert").all_inner_texts()
    expect(txt(panel, "已自定义模板")).to_be_visible()
    new(p)
    request("/goal OMO_TEST_DSH_FINISH")
    last = row("FINISH", 3)
    settled()
    assert [r["tool_call"] for r in records("FINISH")] == ["get_goal", "update_goal", None]
    assert row("FINISH")["custom"] and last["complete"] and not last["goal"]
    settings(p, "智能体提示词")
    button("Goal 目标增强").click()
    expect(area).to_have_value(template)
    button("恢复默认").click()
    expect(area).to_have_value(original)

    new(p)
    request("/goal ulw OMO_TEST_DSH_ULW")
    assert row("ULW")["tool_call"] == "subagent"
    assert row("CODE")["omo"] and row("SCOPE")["omo"]
    expect(txt(p, "受阻的目标")).to_be_visible(timeout=18000)
    assert records("ULW")[-1]["rounds"] == 2
    assert records("ULW")[-1]["ulw_waves"] == 1

    new(p)
    mode(p, "prometheus")
    mode(p, "off")
    request("OMO_TEST_DSH_OFFPLAN")
    settled()
    off = row("OFFPLAN")
    assert off["plan"] and not off["omo"] and not off["planner"]
    assert "exit_plan_mode" in off["tools"]
    send(p, "/plan off")
    request("/goal OMO_TEST_DSH_OFFGOAL")
    off = row("OFFGOAL", 2)
    assert not off["goal"] and not off["plan"] and not off["omo"] and off["rounds"] == 2
    new(p)
    mode(p, "off")
    request("/plan OMO_TEST_DSH_REVIEW_NATIVE")
    expect(txt(p, "同意执行")).to_be_visible()
    assert not row("REVIEW_NATIVE")["omo"]
    txt(p, "同意执行").click()
    assert row("REVIEW_NATIVE", 2)["approved"]
    settled()
    mode(p, "atlas")
    request("OMO_TEST_DSH_ADOPT")
    adopted = row("ADOPT")
    assert adopted["atlas"] and adopted["plan_body"] and not adopted["legacy"]
    settled()
    settings(p, "自动工作模式")
    default_role = panel.get_by_label("默认智能体", exact=True)
    default_role.select_option("prometheus")
    expect(default_role).to_be_enabled()
    expect(default_role).to_have_value("prometheus")
    new(p)
    expect(picker).to_have_value("prometheus")
    review("REVIEW_DEFAULT")
    approve("REVIEW_DEFAULT")
    new(p)
    mode(p, "atlas")
    mode(p, "prometheus")
    review("REVIEW_COLD")
    approve("REVIEW_COLD", executor="atlas")
    assert row("REVIEW_COLD", 3)["native_todo"]
    assert not list((home / "work").rglob(".omo"))
    p.wait_for_timeout(1000)
    browser.close()
    print("PASS: native review, revision, exit, model restoration, Goal handoff, template and OMO off")
