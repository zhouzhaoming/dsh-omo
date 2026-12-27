"""Scripted responses for the primary-role regression. No live model or web access."""
import json
import re
from pathlib import Path

CASES = json.loads(Path(__file__).with_name("primary-cases.json").read_text(encoding="utf-8"))
BY_REQUEST = {message: (kind, case) for kind, entries in CASES.items() for case, message in entries.items()}


def match_job(users, text):
    for user in reversed(users):
        message = text(user)
        if "OMO_TEST_DSH_JOBKID_" in message:
            return None
        for request, (kind, case) in BY_REQUEST.items():
            if request in message:
                return kind, case, request
    return None


def dispatch(job, calls, tools, system, receipts, verify_document):
    kind, case, request = job
    if kind == 'ui' and 'DSH Plan ·' in system:
        if calls or 'exit_plan_mode' not in tools:
            return None
        return 'exit_plan_mode', {'plan': '# 工作计划\n\n1. ' + request + '\n2. 核对产出和完成状态。'}
    if kind == 'ui' and 'exit_plan_mode' in calls:
        calls = calls[calls.index('exit_plan_mode') + 1:]

    def read(name):
        return 'read', {'file_path': name}

    def write(name, content):
        return 'write', {'file_path': name, 'content': content}

    def delegate(role, label=None, **args):
        label = label or case
        options = dict(description='Check ' + label, prompt='OMO_TEST_DSH_JOBKID_' + label,
                       run_in_background=False, **args)
        if role:
            options['subagent_type'] = role
        return 'subagent', options

    def parallel():
        first = delegate("explore", case + "_CODE")
        first[1]['parallel'] = [dict(description='Check public references', subagent_type='librarian',
                                     prompt='OMO_TEST_DSH_JOBKID_' + case + '_DOCS')]
        return first

    steps = {
        'INVOICE': [read('invoice.txt')],
        'RANGE': [('read',dict(file_path='service.log',offset=2,limit=1))],
        'GLOB': [('glob',dict(pattern='*.env.example'))],
        'GREP': [('grep',dict(pattern='MAX_RETRIES',path='settings.py'))],
        'MISSING': [read('missing-release.md')],
        'MULTI': [read('dev.ini'),read('prod.ini')],
        'UNICODE': [read('发布 说明.md')],
        'CSV': [read('sales.csv')],
        'JSON': [read('payload.json')],
        'GOAL': [('get_goal',{})],
        'SKILL': [('skill',dict(name='git-master'))],
        'NOSKILL': [('skill',dict(name='qa-missing-skill'))],
        'NOTE': [write('handover.md','# 交接\n\n部署前检查配置。')],
        'FIX': [read('shipping.js'),('edit',dict(file_path='shipping.js',old_string='price - fee',new_string='price + fee'))],
        'REPLACE': [read('announcement.txt'),write('announcement.txt','V2 发布完成')],
        'GUARD': [write('archive.md','must not overwrite')],
        'PATCH': [('apply_patch',{'input':'*** Begin Patch\n*** Add File: version.ts\n+export const version = "1.0";\n*** End Patch'})],
        'JSONOUT': [write('logging.json','{"level":"info"}'),read('logging.json')],
        'ORACLE':[delegate('oracle')], 'METIS':[delegate('metis')], 'MOMUS':[delegate('momus')],
        'CUSTOM':[delegate('access-review')], 'BADROLE':[delegate('removed-auditor')],
        'NOCLASS':[delegate(None,category='legacy-quick')],
        'AMBIGUOUS':[delegate('librarian',category='writing')],
        'VISUAL':[delegate(None,category='visual-engineering')],
        'DOC':[delegate(None,category='writing')],
        'PARALLEL':[parallel()], 'RESUME':[delegate('explore')],
        'SKILLCHILD':[delegate('explore',load_skills=['git-master'])],
        'SOURCE':[read('product.txt')],
        'MARKDOWN':[write('changes.md','# 版本摘要\n\n已校正发布配置。'),read('changes.md')],
        'MODULE':[write('normalize.mjs','export const normalize = s => s.trim().toLowerCase();'),read('normalize.mjs')],
        'SETTINGS':[write('demo.json','{"debug":false}'),read('demo.json')],
        'AUDIT':[delegate('explore')], 'EXTERNAL':[delegate('librarian')],
        'DESIGN':[delegate('oracle')], 'SPLIT':[parallel()],
        'AUTHOR':[delegate(None,category='writing')],
        'CHECK':[('todo_write',{'todos':[{'content':'核实验收样例','status':'in_progress'}]}),read('acceptance.txt'),
                 ('todo_write',{'todos':[{'content':'核实验收样例','status':'completed'}]})],
    }[case]
    if case == "NOTE" and verify_document:
        steps.append(read("handover.md"))
    if case == 'RESUME' and len(calls) == 1 and receipts:
        ref = re.search(r'to continue: subagent\(session_id="([a-f0-9-]{36})"',receipts[-1])
        if ref:
            steps.append(delegate(None, 'FOLLOW',session_id=ref[1]))
    if len(calls) >= len(steps):
        return None
    name, args = steps[len(calls)]
    return (name, args) if name in tools else None


def member_task(tag, calls, tools):
    if calls or "write" not in tools:
        return None
    if tag == "OMO_TEST_DSH_JOBKID_DOC":
        return 'write',dict(file_path='onboarding.md',content='# 入职指南\n\n先核对开发环境。')
    if tag == "OMO_TEST_DSH_JOBKID_AUTHOR":
        return 'write',dict(file_path='service-guide.md',content='# 服务交接\n\n检查配置和运行状态。')
