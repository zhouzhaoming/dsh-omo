"""DSH web acceptance helpers. Only use with the isolated QA profile."""
from contextlib import contextmanager
import os, re, json, time, sys, tempfile
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

QA = Path(tempfile.gettempdir())/'dsh-omo-qa-rc4'
REVIEW = Path(__file__).resolve().parents[1]/'review'

def launch_browser(pw):
    channel = "msedge" if sys.platform == "win32" else None
    return pw.chromium.launch(channel=channel, headless=True)

def read_text(path):
    data=path.read_bytes()
    return data.decode('utf-16' if data.startswith(b'\xff\xfe') else 'utf-8-sig')

def requests():
    lines=read_text(QA/'fixture.jsonl').replace('}{','}\n{').splitlines()
    return [json.loads(row) for row in lines if row.endswith('}')]

def snapshot(p,name):
    p.screenshot(path=str(REVIEW/('live-omo-'+name+'.png')),full_page=True)

def txt(p,s):
    return p.get_by_text(s,exact=True).first

def discover(p):
    return p.locator('[contenteditable=true]').last

def send(p,line,delay=900):
    box=discover(p)
    box.fill(line)
    box.press('Enter')
    p.wait_for_timeout(delay)

def new(p):
    txt(p,'新会话').click()
    p.wait_for_timeout(700)
    return p.locator('.omo-composer').first

def pick_role(p,role):
    # select_option synthesizes a change event. Exercise actual user input.
    s=p.locator('.omo-composer').first
    expect(s).to_be_enabled()
    if s.input_value()==role:
        return
    s.click()
    option=s.locator(f'option[value="{role}"]')
    expect(option).to_be_visible()
    box=option.bounding_box()
    p.mouse.click(box['x']+12, box['y']+box['height']/2)

def mode(p,role):
    s=p.locator('.omo-composer').first
    pick_role(p,role)
    expect(s).to_be_enabled()
    expect(s).to_have_value(role)

def settings(p,tab='智能体模型'):
    panel = p.locator(".omo-page")
    if not panel.is_visible():
        # Wait for DSH to finish restoring the conversation before navigation.
        expect(p.locator(".omo-composer").first).to_be_enabled(timeout=15000)
        txt(p,'OMO').click()
    target = panel.get_by_role("tab",name=tab,exact=True)
    target.click()
    expect(target).to_have_attribute("aria-selected", "true")

@contextmanager
def opened():
    url = re.search(r'http://127\.0\.0\.1:18732/\?token=[A-Za-z0-9_-]+',read_text(QA/'qa.log'))[0]
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        p=browser.new_page(viewport={'width':1480,'height':1030},locale="zh-CN")
        p.set_default_timeout(5000)
        p.on("pageerror",lambda error:print('client-error',str(error)[:190]))
        p.goto(url)
        p.wait_for_timeout(1800)
        if txt(p,'继续').is_visible():
            txt(p,'继续').click()
            p.wait_for_timeout(700)
        try:
            yield p
        except Exception:
            snapshot(p,'qa-error')
            raise
        finally:
            browser.close()

