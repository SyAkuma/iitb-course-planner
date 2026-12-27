// Compares the optimiser with plain brute force, for many departments and settings.
//   node src/test_engine.js [part] [parts]   runs one part, so parts can run side by side
const assert = require("assert"), fs = require("fs"), path = require("path"), E = require("./engine.js");
const all = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/courses.json"), "utf8"));
const PART = +process.argv[2] || 0, PARTS = +process.argv[3] || 1;
let seed = 7 + PART * 1000; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = a => a[Math.floor(rnd() * a.length)];
const DEPTS = [["EE"], ["CS"], ["ME"], ["MA", "SI"], ["DE"], ["HS"], ["EC"], ["SOM"], ["CL"], ["GS", "GP"], ["PH"], ["CE"]], TOPICS = Object.keys(E.TOPICS);
const base = { own: new Set(["EE"]), programme: "bt", taken: new Set(), fixed: [], busy: [], w: { i: 60, g: 40 }, count: 6, hasmed: 1, needA: 0, needS: 0, maxCredits: 36, minOwn: 400, minLevel: 300, prereq: "warn", k: 10, done: new Set(), pin: new Set(), exclude: new Set() };
const interests = ts => all.forEach(c => { c.i = E.interest(c, ts, []).score; });
const get = c => all.find(x => x.code === c), n = (p, k) => p.items.filter(x => x.c.kind === k).length;
function valid(p, cfg) {
  assert(p.items.length === cfg.count && p.credits <= cfg.maxCredits && n(p, "H") === cfg.hasmed && n(p, "A") >= cfg.needA && n(p, "S") >= cfg.needS);
  p.items.forEach((x, i) => { assert(!E.blocked(x.c, cfg)); assert(x.c.kind !== "A" || cfg.own.has(x.c.dept)); cfg.fixed.forEach(f => assert(!E.optsClash(f, x.opt))); p.items.slice(i + 1).forEach(y => assert(!E.optsClash(x.opt, y.opt))); });
}
function brute(cs, cfg) {
  const p = E.pool(cs, cfg), best = new Map();
  (function rec(i, items) {
    if (items.length === cfg.count) {
      const q = { items };
      if (n(q, "H") !== cfg.hasmed || !E.meetsGoals(items, cfg) || items.reduce((s, x) => s + x.c.credits, 0) > cfg.maxCredits || [...cfg.pin].some(c => !items.some(x => x.c.code === c))) return;
      const key = items.filter(x => x.c.kind !== "H").map(x => x.c.code).sort().join(), t = items.reduce((s, x) => s + x.u, 0);
      if (!(best.get(key) >= t)) best.set(key, t); return;
    }
    for (let j = i; j < p.length; j++) for (const o of p[j].opts) if (!items.some(y => E.optsClash(o, y.opt))) rec(j + 1, [...items, { ...p[j], opt: o }]);
  })(0, []);
  return [...best.values()].sort((a, b) => b - a).slice(0, cfg.k);
}
const lv = (code, done, extra) => E.prereq(get(code), { ...base, done: new Set(done), ...extra }).level;
assert.equal(lv("EE705", []), "missing"); assert.equal(lv("EE705", ["EE671"]), "ok"); assert.equal(lv("CS773", ["CS683"]), "consent");
assert.equal(lv("CS614", []), "unclear"); assert.notEqual(lv("CS614", [], { own: new Set(["CS"]) }), "unclear");
assert.equal(lv("EE679", ["EE603"]), "unclear"); assert.equal(lv("EE679", ["EE603"], { programme: "dd" }), "ok");
const adv = c => E.blocked(get(c), base) === "Advanced course of another department";
assert(adv("CS219")); assert(!E.blocked(get("CS219"), { ...base, own: new Set(["CS"]) }));
console.log("Tags and prerequisite rules: ok");
let some = 0, pinned = 0, cases = 0;
for (let t = 0; t < 500 / PARTS; t++) {
  interests([any(TOPICS), any(TOPICS)]);
  const own = new Set(any(DEPTS)), f = get(any(["EE350", "ME766", "HS101", "CS219"])), fx = f && rnd() < .5 ? f.opts.slice(0, 1).filter(o => o.meet.length) : [];
  const cfg = { ...base, own, fixed: fx, taken: new Set(fx.length ? [f.code] : []), w: any([{ i: 60, g: 40 }, { i: 0, g: 40 }, { i: 100, g: 0 }]), count: 1 + Math.floor(rnd() * 4), hasmed: any([0, 1, 1, 2]), needA: any([0, 0, 1, 2]), needS: any([0, 0, 1]), maxCredits: any([12, 18, 24, 30]), k: 1 + Math.floor(rnd() * 10), busy: any([[], ["1", "6", "X"]]), prereq: any(["warn", "missing"]) };
  if (cfg.count < cfg.hasmed + cfg.needA + cfg.needS) continue;
  let can = all.filter(c => !E.blocked(c, cfg) && !E.skipped(c, cfg)); const A = can.filter(c => c.kind === "A"), H = can.filter(c => c.kind === "H");
  const cs = [...new Set([...can.filter(() => rnd() < .06), ...A.filter(() => rnd() < .3), ...H.filter(() => rnd() < .2)])].slice(0, 42);
  if (rnd() < .4 && cs.length) { cfg.pin = new Set([any(cs).code]); pinned++; }
  const r = E.solve(cs, cfg).plans, a = r.map(p => p.total), b = brute(cs, cfg); cases++;
  assert.equal(a.length, b.length, `case ${t}`); a.forEach((x, i) => assert(Math.abs(x - b[i]) < 1e-6, `case ${t}: ${x} vs ${b[i]}`)); r.forEach(p => valid(p, cfg)); if (a.length) some++;
}
console.log(`Optimiser matches brute force: ${cases} cases, ${some} solvable, ${pinned} with a picked course`);
// Full-size runs for every department: valid, and quick enough to feel instant.
let worst = [0, ""], runs = 0, swaps = 0;
for (const d of DEPTS.filter((_, i) => i % PARTS === PART)) for (const ts of [[], [TOPICS[0]], ["Design and media", "Psychology and society"], TOPICS.slice(0, 6)]) for (const [count, maxCredits, extra] of [[4, 24, {}], [6, 36, { hasmed: 0 }], [6, 33, { hasmed: 2 }], [8, 48, { needA: 1, needS: 2 }], [5, 26, { needA: 2 }], [8, 48, { busy: ["1", "3", "6", "8", "X"] }], [6, 24, {}]]) {
  interests(ts);
  const cfg = { ...base, own: new Set(d), w: ts.length ? base.w : { i: 0, g: 40 }, count, maxCredits, ...extra }, t0 = Date.now(), r = E.solveAround(all, cfg), ms = Date.now() - t0; runs++;
  assert(r.plans.length, d + ts + count); r.plans.forEach(p => valid(p, r.cfg)); if (ms > worst[0]) worst = [ms, `${d} ${count} courses, topics ${ts.join("/") || "none"}`];
  if (count !== 4) continue;
  const p = r.plans[0];
  for (const x of p.items) for (const b of E.slotBackups(all, r.cfg, p, x.opt.slots[0]).filter(b => !b.no).filter((_, i) => i % 5 === 0)) {
    const rest = p.items.filter(y => y !== x), only = Object.fromEntries(rest.map(y => [y.c.code, y.opt.slots[0]])); only[b.c.code] = x.opt.slots[0];
    const s = E.solveAround(all, { ...r.cfg, pin: new Set(Object.keys(only)), only, exclude: new Set([x.c.code]) }); swaps++;
    assert.equal(s.plans[0]?.items.map(y => y.c.code).sort().join(), Object.keys(only).sort().join(), `${x.c.code} -> ${b.c.code}: ${s.error}`);
  }
}
console.log(`Full runs: ${runs} valid, slowest ${worst[0]} ms (${worst[1]}). Backup swaps: all ${swaps} work`);
