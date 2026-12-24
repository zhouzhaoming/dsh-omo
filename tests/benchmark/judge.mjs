import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const { route, replay, createCsv } = await import(
  pathToFileURL(resolve("solution.mjs"))
);
const failures = [];
let total = 0;
function check(name, fn) {
  total++;
  try {
    fn();
  } catch {
    failures.push(name);
  }
}
const eq = assert.deepEqual;
if (process.argv[2] === "routes") {
  const q = { from: "A", to: "C", start: 2, gap: 2, maxLegs: 3 };
  const trip = (id, from, to, dep, arr) => ({ id, from, to, dep, arr });
  const legs = [
    trip("b", "A", "B", 2, 5),
    trip("e", "B", "C", 7, 11),
    trip("a", "A", "B", 3, 5),
    trip("d", "A", "C", 4, 12),
  ];
  const run = (r = {}, list = legs) => route(list, { ...q, ...r });
  check("同站零段", () =>
    eq(run({ from: "C", maxLegs: 0 }), { arrival: 2, ids: [] }),
  );
  check("零段不可达", () => eq(run({ maxLegs: 0 }), null));
  check("精确换车和字典序", () => eq(run(), { arrival: 11, ids: ["a", "e"] }));
  check("禁用和未知班次", () =>
    eq(run({ closed: ["a", "missing"] }), { arrival: 11, ids: ["b", "e"] }),
  );
  check("错过换乘", () => eq(run({ gap: 3 }), { arrival: 12, ids: ["d"] }));
  check("段数优先", () =>
    eq(run({}, [...legs, trip("z", "A", "C", 7, 11)]), {
      arrival: 11,
      ids: ["z"],
    }),
  );
  check("次优前缀", () =>
    eq(run({}, [...legs, trip("f", "A", "B", 2, 4)]), {
      arrival: 11,
      ids: ["a", "e"],
    }),
  );
  check("晚到但少一段", () =>
    eq(
      run({ maxLegs: 2, gap: 0 }, [
        ...legs,
        trip("u", "A", "D", 2, 3),
        trip("v", "D", "B", 3, 4),
      ]),
      { arrival: 11, ids: ["a", "e"] },
    ),
  );
  check("班次重复", () =>
    assert.throws(() => run({}, [...legs, legs[0]]), TypeError),
  );
  check("校验非法时间", () =>
    assert.throws(() => run({}, [trip("e", "A", "B", 1, 1)]), TypeError),
  );
  check("无副作用", () =>
    eq(
      run(
        {},
        Object.freeze(legs.map((l) => Object.freeze({ ...l })).reverse()),
      ),
      { arrival: 11, ids: ["a", "e"] },
    ),
  );
  check("密集网络", () => {
    const data = Array.from({ length: 20000 }, (_, i) =>
      trip(
        "v" + i,
        "p" + (i % 10),
        "p" + ((i % 10) + 1),
        10 * (i % 10),
        10 * (i % 10) + 1,
      ),
    );
    const ids = Array.from(
      { length: 10 },
      (_, i) =>
        data
          .filter((t) => t.from === "p" + i)
          .map((t) => t.id)
          .sort()[0],
    );
    eq(run({ from: "p0", to: "p10", start: 0, maxLegs: 12 }, data), {
      arrival: 91,
      ids,
    });
  });
} else if (process.argv[2] === "ledger") {
  const tx = (id, amount, from = "A", to = "B") => ({
    id,
    type: "transfer",
    amount,
    from,
    to,
  });
  const rev = (id, ref) => ({ id, type: "reverse", ref });
  const lock = (id, account, type = "freeze") => ({ id, type, account });
  const run = (ev, bal = { A: 10, B: 0 }) => replay(bal, ev);
  const codes = (ev) => run(ev).rejected.map((r) => r.code);
  check("余额与顺序", () =>
    eq(run([tx("a", 7), rev("b", "a")]), {
      balances: { A: 10, B: 0 },
      frozen: [],
      accepted: ["a", "b"],
      rejected: [],
    }),
  );
  check("拒绝占用幂等键", () =>
    eq(codes([tx("x", 11), tx("x", 2)]), ["FUNDS", "DUP"]),
  );
  check("二次冲正", () =>
    eq(codes([tx("a", 2), rev("b", "a"), rev("c", "a"), rev("d", "b")]), [
      "REFERENCE",
      "REFERENCE",
    ]),
  );
  check("冻结冲正重试", () =>
    eq(
      run([
        tx("a", 4),
        lock("b", "B"),
        rev("c", "a"),
        lock("d", "B", "unfreeze"),
        rev("e", "a"),
      ]),
      {
        balances: { A: 10, B: 0 },
        frozen: [],
        accepted: ["a", "b", "d", "e"],
        rejected: [{ id: "c", code: "FROZEN" }],
      },
    ),
  );
  check("多重冻结状态", () =>
    eq(run([lock("a", "B"), lock("b", "A"), lock("c", "A")]).frozen, [
      "A",
      "B",
    ]),
  );
  check("错误顺序", () =>
    eq(
      codes([
        tx("a", 0, "Z"),
        tx("b", 1, "X", "X"),
        lock("c", "Z"),
        rev("d", "bad"),
      ]),
      ["INVALID", "INVALID", "ACCOUNT", "REFERENCE"],
    ),
  );
  check("不可透支冲正", () =>
    eq(codes([tx("a", 4), tx("b", 2, "B", "A"), rev("c", "a")]), ["FUNDS"]),
  );
  check("原子溢出", () => {
    const bal = { A: 2, B: Number.MAX_SAFE_INTEGER };
    const v = run([tx("t", 1)], bal);
    eq(v.balances, bal);
    eq(v.rejected, [{ id: "t", code: "OVERFLOW" }]);
  });
  check("特殊账户名", () =>
    eq(
      run([tx("x", 3, "__proto__", "constructor")], {
        ["__proto__"]: 4,
        constructor: 0,
      }).balances,
      { ["__proto__"]: 1, constructor: 3 },
    ),
  );
  check("非法初值", () => assert.throws(() => run([], { A: -1 }), TypeError));
  check("不可变输入", () =>
    eq(
      run(
        Object.freeze([Object.freeze(tx("a", 3))]),
        Object.freeze({ A: 10, B: 0 }),
      ).balances,
      { A: 7, B: 3 },
    ),
  );
  check("批量重放", () =>
    eq(
      run(
        Array.from({ length: 15000 }, (_, i) => tx("" + i, 1)),
        { A: 15000, B: 0 },
      ).balances,
      { A: 0, B: 15000 },
    ),
  );
} else if (process.argv[2] === "csv") {
  const run = (chunks, opt) => {
    const c = createCsv(opt);
    return [...chunks.flatMap((part) => c.push(part)), ...c.finish()];
  };
  const bad = (str, n) =>
    assert.throws(
      () => run([...str]),
      (e) => e instanceof SyntaxError && e.offset === n,
    );
  check("空流及 BOM", () => {
    eq(run([]), []);
    eq(run(["", "\uFEFF"]), []);
  });
  check("逐字符跨块", () =>
    eq(run([...'x,"a""b"\r\n1,"r\ns"']), [
      ["x", 'a"b'],
      ["1", "r\ns"],
    ]),
  );
  check("任意边界", () => {
    const s = '\uFEFF"a","b"\r\n"","😃"\n';
    for (let i = 0; i <= s.length; i++)
      eq(run([s.slice(0, i), s.slice(i)]), [
        ["a", "b"],
        ["", "😃"],
      ]);
  });
  check("尾空列和空行", () =>
    eq(run(["\n;1;;\r\n"], { delimiter: ";", strictColumns: false }), [
      [""],
      ["", "1", "", ""],
    ]),
  );
  check("非法闭引号", () => bad('"a"x', 3));
  check("裸 CR", () => bad("a\rb", 1));
  check("未闭合 EOF", () => bad('\uFEFF"😃', 4));
  check("非法中间引号", () => bad('ab"c', 2));
  check("列数及跨块 CRLF", () => {
    bad("a,b\r\nx\r\n", 6);
    bad("a,b\nx", 5);
  });
  check("非法分隔符", () => {
    for (const delimiter of ["", "::", '"', "\n", "\r"])
      assert.throws(() => createCsv({ delimiter }), TypeError);
  });
  check("终态封闭", () => {
    const c = createCsv();
    eq(c.push("a\r"), []);
    eq(c.push("\n"), [["a"]]);
    eq(c.finish(), []);
    assert.throws(() => c.push("b"));
    assert.throws(() => c.finish());
  });
  check("错误终态", () => {
    const c = createCsv();
    assert.throws(() => c.push('a"'), SyntaxError);
    assert.throws(() => c.push("x"));
    assert.throws(() => c.finish());
  });
} else throw Error("Unknown task");
console.log(
  JSON.stringify({ total, passed: total - failures.length, failures }),
);
