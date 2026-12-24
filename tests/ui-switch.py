"""Loopback-only verification of the public model patch. No production model calls."""
import json, os, re, subprocess, sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from native_ui import pick_role, launch_browser, read_text, txt, send

home = Path(os.environ['DSH_HOME'])
assert re.fullmatch(r'dsh-omo-qa-keys-[0-9a-f]{8}',home.name)
assert home.resolve().parent == Path(os.environ['TEMP']).resolve()
url = re.search(r'http://127\.0\.0\.1:18742/\?token=[A-Za-z0-9_-]+',read_text(home/'log.out')+read_text(home/'log.err'))[0]

def wait_for_root_turn(number):
    # A child or intermediate OMO_SMOKE can appear several seconds before
    # the root is idle. DSH refuses role switches during an active turn.
    subprocess.run(['node', '-e', r"""
        const fs = require('node:fs'), path = require('node:path');
        const { zstdDecompressSync } = require('node:zlib');
        const dir = path.join(process.env.DSH_HOME, 'sessions');
        const target = Number(process.argv[1]);
        const timer = setInterval(() => {
            for (const name of fs.readdirSync(dir, { recursive: true })) {
                if (path.basename(name) !== 'session.v4.jsonl.zstd') continue;
                let rows;
                try {
                    const raw = zstdDecompressSync(fs.readFileSync(path.join(dir, name)));
                    rows = raw.toString().trim().split(/\r?\n/).map(JSON.parse);
                } catch { continue; } // DSH may be appending a frame.
                if (rows[0].parentSession) continue;
                const turns = rows.filter(e => e.type === 'turn/end');
                if (turns.length < target) continue;
                if (turns[target - 1].data.reason.kind !== 'completed')
                    throw new Error('Unsuccessful root turn ' + target);
                const commands = rows.filter(e => e.type === 'command/run' &&
                    ['omo','plan'].includes(e.data.name));
                if (commands.length)
                    throw new Error('Picker submitted chat commands: ' + commands.map(e => e.data.name));
                clearInterval(timer);
                return;
            }
        }, 150);
    """, str(number)], check=True, timeout=25)

with sync_playwright() as pw:
    browser = launch_browser(pw)
    p = browser.new_page(viewport={'width':1480,'height':1030},locale='zh-CN')
    p.set_default_timeout(15000)
    p.goto(url)
    p.wait_for_timeout(2500)
    if txt(p,'继续').is_visible():
        txt(p,'继续').click()
        p.wait_for_timeout(800)
    picker=p.locator('.omo-composer').first
    expect(picker).to_have_value('sisyphus')
    primary = '--primary' in sys.argv
    sequence = [('sisyphus','ulw OMO_TEST_ULW_PAIR'),('off','OMO_TEST_SWITCH_OFF'),('sisyphus','ulw OMO_TEST_ULW_AGAIN')]
    if primary:
        sequence = [(key,'OMO_TEST_PRIMARY_'+key.upper()) for key in ('sisyphus','prometheus','atlas','hephaestus','off')]
    for number, (choice, message) in enumerate(sequence, start=1):
        if picker.input_value()!=choice:
            pick_role(p, choice)
            expect(picker).to_be_enabled()
            expect(picker).to_have_value(choice, timeout=7500)
        assert not p.locator('.omo-error').count()
        count=p.get_by_text("OMO_SMOKE",exact=True).count()
        send(p,message)
        for _ in range(70):
            if p.get_by_text("OMO_SMOKE",exact=True).count()>count: break
            p.wait_for_timeout(300)
        wait_for_root_turn(number)
        print(choice,message,'responses',p.get_by_text('OMO_SMOKE',exact=True).count())
        assert p.get_by_text("OMO_SMOKE",exact=True).count()>count
        expect(picker).to_have_value(choice)
    if primary:
        rows=[json.loads(line) for line in read_text(home/'fixture.jsonl').splitlines()]
        records=[]
        for choice, message in sequence:
            current=[r for r in rows if r.get("tag")==message and r.get("tools")]
            assert current,choice
            row=current[0]
            assert row["model"] == ("GLM-5.3-Flash" if choice=="off" else "deepseek-v4-pro")
            if choice!="off":
                assert row["effort"]=="high" and row["omo"],row["effort"]
            records.append(dict(role=choice, model=row["model"], effort=row["effort"], system=row["system_sha256"]))
        assert len({r["system"] for r in records})==len(sequence)
        (home/'primary.json').write_text(json.dumps(records,indent=2)+"\n",encoding="utf8")
    browser.close()
