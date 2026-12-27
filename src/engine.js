// Pure scheduling logic: no DOM, so it can be tested in Node.
// Course: {code, kind:'A' Advanced|'S' Interdisciplinary STEM|'H' HASMED, dept, num, credits, taught, minorOnly, est, i, opts:[{meet:[[day,start,end]], slots, half}]}
// c.i is the 0-10 interest score, set by the page from interest().
(function (root) {
  "use strict";
  const DAY = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4 };
  const M = (d, a, b) => { const t = x => +x.slice(0, 2) * 60 + +x.slice(3); return [DAY[d], t(a), t(b)]; };
  const SLOTS = {
    "1": [M("Mon", "09:30", "10:25"), M("Tue", "09:30", "10:25"), M("Thu", "09:30", "10:25")],
    "2": [M("Mon", "10:35", "11:30"), M("Tue", "10:35", "11:30"), M("Thu", "10:35", "11:30")],
    "3": [M("Mon", "11:35", "12:30"), M("Tue", "11:35", "12:30"), M("Thu", "11:35", "12:30")],
    "4": [M("Tue", "08:00", "09:25"), M("Thu", "08:00", "09:25")],
    "5": [M("Wed", "08:00", "09:25"), M("Fri", "08:00", "09:25")],
    "6": [M("Wed", "09:30", "10:55"), M("Fri", "09:30", "10:55")],
    "7": [M("Wed", "11:05", "12:30"), M("Fri", "11:05", "12:30")],
    "8": [M("Mon", "14:00", "15:25"), M("Thu", "14:00", "15:25")],
    "9": [M("Mon", "15:30", "16:55"), M("Thu", "15:30", "16:55")],
    "10": [M("Tue", "14:00", "15:25"), M("Fri", "14:00", "15:25")],
    "11": [M("Tue", "15:30", "16:55"), M("Fri", "15:30", "16:55")],
    "12": [M("Mon", "17:05", "18:00"), M("Tue", "17:05", "18:00"), M("Thu", "17:05", "18:00")],
    "X": [M("Wed", "14:00", "16:55")],
    "L1": [M("Mon", "14:00", "16:55")],
    "L2": [M("Tue", "14:00", "16:55")],
    "L3": [M("Thu", "14:00", "16:55")],
    "L4": [M("Fri", "14:00", "16:55")],
    "L5": [M("Wed", "09:30", "12:30")],
    "L6": [M("Fri", "09:30", "12:30")],
  };
  const overlap = (a, b) => a.some(x => b.some(y => x[0] === y[0] && x[1] < y[2] && y[1] < x[2]));
  function optsClash(a, b) {
    if ([a.half, b.half].sort().join() === "FirstHalf,SecondHalf") return false;
    return overlap(a.meet, b.meet);
  }
  const gradeScore = est => Math.max(0, Math.min(10, (est - 6) / 3.5 * 10));

  const TOPICS = {
    "AI and machine learning": /machine learning|deep learning|artificial intelligence|neural net\w*|reinforcement learning|computer vision|natural language|generative|\bAI\b|\bML\b/gi,
    "Data and statistics": /statistic\w*|data science|data analy\w*|regression|probability|stochastic|time series|bayesian|data mining/gi,
    "Programming and software": /programming|software|algorithm\w*|data structures?|compilers?|operating systems?|databases?|\bC\+\+|python/gi,
    "Computer systems and networks": /computer architecture|computer networks?|distributed systems?|parallel|high performance|\bGPUs?\b|cloud|cryptograph\w*|security|processors?/gi,
    "Electronics and chips": /VLSI|circuits?|semiconductors?|FPGA|analog|microelectronic\w*|transistors?|embedded|integrated circuit/gi,
    "Signals and communication": /signal processing|communications? systems?|wireless|image processing|speech|information theory|antennas?|radar/gi,
    "Robotics and control": /robot\w*|control systems?|control theory|adaptive control|optimal control|autonomous|mechatronics|\bUAVs?\b|drones?/gi,
    "Finance and trading": /financ\w*|trading|derivative pricing|portfolio|investment\w*|stock|market microstructure|valuations?|risk management/gi,
    "Economics and policy": /econom\w*|public policy|policy|governance|game theory|mechanism design|welfare/gi,
    "Business and startups": /entrepreneur\w*|startups?|venture|marketing|leadership|business|management|supply chain|strategy/gi,
    "Optimisation and operations": /optimi[sz]ation|operations research|linear programming|integer programming|logistics|scheduling|simulation/gi,
    "Mathematics": /algebra\w*|topolog\w*|calculus|number theory|differential equations?|geometry|functional analysis|combinatorics|graph theory/gi,
    "Physics and quantum": /quantum|physics|relativity|astro\w*|cosmolog\w*|particle|optics|photonic\w*|plasma/gi,
    "Chemistry": /chemistry|spectroscop\w*|organic|catalys\w*|polymers?|synthesis|electrochem\w*/gi,
    "Biology and health": /biolog\w*|biomedical|medical|health\w*|genom\w*|protein\w*|neuro\w*|\bcells?\b|drug/gi,
    "Energy": /solar|energy|batter(?:y|ies)|wind power|power systems?|nuclear|hydrogen|fuel cells?|renewable/gi,
    "Climate and environment": /climate|environment\w*|pollution|sustainab\w*|water resources|wastewater|atmospher\w*|ecolog\w*|remote sensing/gi,
    "Materials and manufacturing": /materials|metallurg\w*|manufactur\w*|composites?|alloys?|corrosion|additive|machining|casting/gi,
    "Mechanics and fluids": /fluid\w*|thermodynamics|heat transfer|solid mechanics|turbulen\w*|aerodynamic\w*|combustion|vibrations?|finite element/gi,
    "Structures and construction": /structural|concrete|geotechnical|construction|transportation|earthquake|bridges?|soil/gi,
    "Earth and space": /geolog\w*|geophys\w*|petrolog\w*|satellites?|spacecraft|seismic|mineral\w*|planetary/gi,
    "Design and media": /design thinking|visual|typograph\w*|animation|film|user experience|interaction design|ideation|\bcraft|pottery|\bVR\b|game design|photograph\w*/gi,
    "Psychology and society": /psycholog\w*|sociolog\w*|society|social|gender|culture|cultural|anthropolog\w*|cognitive/gi,
    "Literature, language, philosophy": /literature|language learning|linguistic\w*|philosoph\w*|ethics|history|writing|poetry|fiction/gi,
  };
  // How well a course matches the chosen topics and the student's own words. A match in the course
  // name counts most; in the description, more distinct matching words count for more.
  function interest(c, topics, words) {
    const res = topics.filter(t => TOPICS[t]).map(t => [t, TOPICS[t]]);
    for (const w of words) res.push([w, new RegExp((/^\w/.test(w) ? "\\b" : "") + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi")]);
    let best = 0; const hits = [];
    for (const [label, re] of res) {
      const uniq = s => new Set((s.match(re) || []).map(x => x.toLowerCase())).size, n = uniq(c.name), d = uniq(c.desc);
      const s = n ? 8 + (d > 1 ? 1 : 0) : [0, 3, 5, 6][Math.min(d, 3)];
      if (s) { hits.push(label); best = Math.max(best, s); }
    }
    return { score: best ? Math.min(10, best + (hits.length - 1)) : 0, hits };
  }

  function utility(c, w) {
    const t = w.i + w.g;
    return t ? (w.i * c.i + w.g * gradeScore(c.est)) / t : 0;
  }
  // Sections that avoid the busy slots and the courses already taken (cfg.fixed).
  // cfg.only[code] limits a course to the slot it was picked for.
  function freeOpts(c, cfg) {
    const b = cfg.busy.flatMap(s => SLOTS[s] || []), only = cfg.only && cfg.only[c.code];
    return c.opts.filter(o => o.meet.length && !overlap(o.meet, b) && !cfg.fixed.some(f => optsClash(f, o)) && (!only || o.slots.includes(only)));
  }
  const holds = (need, done) => !need || (typeof need === "string" ? done.has(need) :
    need[0] === "and" ? need.slice(1).every(n => holds(n, done)) : need.slice(1).some(n => holds(n, done)));
  const codesIn = need => !need ? [] : typeof need === "string" ? [need] : need.slice(1).flatMap(codesIn);
  // What the prerequisite file says for this student. Levels, mildest first:
  // "none" no rule, "ok" met, "consent" needs the prof's consent, "unclear" rule covers other students only,
  // "ask" prerequisite missing but consent can waive it, "missing" prerequisite missing, "same" already did an equivalent.
  const LEVELS = ["none", "ok", "consent", "unclear", "ask", "missing", "same"];
  function prereq(c, cfg) {
    const mine = c.rules.filter(r => (r.dept === "all" || (r.dept === "self") === cfg.own.has(c.dept)) && r.progs.includes(cfg.programme));
    const eq = c.rules.filter(r => r.type === "equivalent" && codesIn(r.need).some(x => cfg.done.has(x) || cfg.taken.has(x)));
    if (eq.length) return { level: "same", rule: eq[0] };
    if (!c.rules.length) return { level: "none", rule: null };
    if (!mine.length) return { level: "unclear", rule: c.rules[0] };
    // Several rules for the same student are alternatives, so the mildest one counts.
    return mine.map(rule => {
      const met = rule.type === "equivalent" || holds(rule.need, cfg.done);
      return { rule, level: met ? (rule.consent === "always" ? "consent" : "ok") : rule.consent === "never" ? "missing" : "ask" };
    }).sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level))[0];
  }
  // Why a course cannot be taken at all, or "" if it can.
  function blocked(c, cfg) {
    if (cfg.taken.has(c.code)) return "You're already taking it";
    if (!c.taught) return "Project, general seminar or non-credit";
    if (cfg.done.has(c.code)) return "Already done";
    if (cfg.exclude.has(c.code)) return "You dropped it";
    if (c.minorOnly) return "Minor section only";
    if (c.kind === "A" && !cfg.own.has(c.dept)) return "Advanced course of another department";
    const pre = cfg.prereq === "warn" ? "" : prereq(c, cfg).level;
    if (["ask", "missing", "same"].includes(pre)) return pre === "same" ? "You did an equivalent course" : "Prerequisite not done";
    if (cfg.prereq === "strict" && ["consent", "unclear"].includes(pre)) return "Needs the prof's consent";
    if (!c.opts.some(o => o.meet.length)) return "No class time listed";
    if (!freeOpts(c, cfg).length) return "Clashes with your busy slots or current courses";
    return "";
  }
  // Allowed, but not suggested automatically. Picking a course overrides this.
  function skipped(c, cfg) {
    if (cfg.pin.has(c.code)) return "";
    if (cfg.own.has(c.dept) && c.num < cfg.minOwn) return `Your department, below ${cfg.minOwn} level`;
    return c.num < cfg.minLevel ? `Below ${cfg.minLevel} level` : "";
  }
  function pool(courses, cfg) {
    return courses.filter(c => !blocked(c, cfg) && !skipped(c, cfg))
      .map(c => ({ c, u: utility(c, cfg.w), opts: freeOpts(c, cfg), pin: cfg.pin.has(c.code) }))
      .sort((a, b) => b.pin - a.pin || b.u - a.u || (a.c.code < b.c.code ? -1 : 1));
  }
  const tally = (items, k) => items.filter(x => x.c.kind === k).length;
  const meetsGoals = (items, cfg) => tally(items, "A") >= cfg.needA && tally(items, "S") >= cfg.needS;

  // Drop courses that can never appear in the best cfg.k plans: among courses of one tag with the same
  // class times and credits, any lower-ranked one can be swapped for a better one.
  function trim(list, k, count) {
    const seen = new Map();
    return list.filter(x => {
      if (x.pin) return true;
      const key = x.c.kind + x.c.credits + JSON.stringify(x.opts.map(o => o.half + JSON.stringify([...o.meet].sort())).sort());
      const n = (seen.get(key) || 0) + 1; seen.set(key, n);
      return n <= (x.opts.length === 1 ? k : k + count);
    });
  }
  // Give courses that all meet at one moment the same group number: a plan can hold only one of each group.
  function group(list) {
    let left = list.filter(x => x.opts.length === 1 && x.opts[0].half === "FullSemester"), g = 0;
    list.forEach((x, i) => { x.g = -1 - i; });
    while (left.length) {
      const n = new Map(), at = (x, d, t) => x.opts[0].meet.some(m => m[0] === d && m[1] <= t && t < m[2]);
      for (const x of left) for (const m of x.opts[0].meet) n.set(m[0] + "," + m[1], 0);
      for (const key of n.keys()) { const [d, t] = key.split(",").map(Number); n.set(key, left.filter(x => at(x, d, t)).length); }
      const [d, t] = [...n].sort((a, b) => b[1] - a[1])[0][0].split(",").map(Number);
      left = left.filter(x => { if (!at(x, d, t)) return true; x.g = g; return false; }); g++;
    }
  }

  // Exact branch and bound. Returns up to cfg.k plans, best first, each with a different set of
  // non-HASMED courses, so the list does not fill up with one plan and ten HASMED swaps.
  function solve(courses, cfg) {
    const all = pool(courses, cfg), H = cfg.hasmed, T = cfg.count - H;
    const tech = trim(all.filter(x => x.c.kind !== "H"), cfg.k, cfg.count), hum = trim(all.filter(x => x.c.kind === "H"), 1, H);
    const fail = error => ({ plans: [], error });
    const lost = [...cfg.pin].filter(p => !all.some(x => x.c.code === p));
    if (lost.length) return fail(`Picked but not possible: ${lost.map(p => { const c = courses.find(x => x.code === p); return `${p} (${c ? blocked(c, cfg) : "not running"})`; }).join(", ")}.`);
    if (T < 0) return fail("The total must be at least the number of HASMED courses.");
    if (cfg.needA + cfg.needS > T) return fail("The tag minimums add up to more than the total number of courses.");
    if (tech.filter(x => x.pin).length > T || hum.filter(x => x.pin).length > H) return fail("You picked more courses than the plan has room for.");
    group(tech); group(hum);

    const best = new Map(), EPS = 1e-9; // set of non-HASMED codes -> plan
    let floor = -Infinity;
    // With cfg.budget (ms) the search stops when time is up and returns the best plans so far, marked `late`.
    const end = cfg.budget ? Date.now() + cfg.budget : Infinity;
    let late = false, tick = 0;
    // Highest total `need` more items could add: every pick, then the best of each group.
    function bound(list, j, need) {
      let t = 0; const used = new Set();
      for (let i = j; i < list.length && need; i++) if (list[i].pin || !used.has(list[i].g)) { used.add(list[i].g); t += list[i].u; need--; }
      return need ? -Infinity : t;
    }
    // The same when `a` Advanced and `s` STEM courses must be among them; impossible gives -Infinity.
    function goalBound(list, j, need, a, s) {
      const rest = list.slice(j), top = (k, m) => m ? bound(rest.filter(x => x.c.kind === k), 0, m) : 0, t = top("A", a) + top("S", s);
      return t === -Infinity || rest.some(x => x.pin) ? t === -Infinity ? t : Infinity : t + bound(rest, 0, need - a - s);
    }
    // Upper bound that charges `rate` points per credit, so it stays tight when credits are scarce.
    function creditBound(list, need, left, rate) {
      const top = new Map();
      for (const x of list) { const v = x.u - rate * x.c.credits; if (!(top.get(x.g) >= v)) top.set(x.g, v); }
      return [...top.values()].sort((a, b) => b - a).slice(0, need).reduce((s, v) => s + v, 0) + rate * left;
    }
    const cheapest = (list, need) => list.map(x => x.c.credits).sort((a, b) => a - b).slice(0, need).reduce((s, x) => s + x, 0);
    const topH = bound(hum, 0, H), minH = cheapest(hum, H);
    if (topH === -Infinity) return fail("Not enough HASMED courses fit your free slots.");

    // list holds only courses that still fit with `chosen`.
    function pick(list, need, chosen, total, credits, goals, extra, extraCr, leaf) {
      if (late || (end < Infinity && ++tick % 8 === 0 && Date.now() > end)) { late = true; return; }
      if (!need) { if (!list.some(x => x.pin)) leaf(chosen, total, credits); return; }
      let a = 0, s = 0;
      if (goals) {
        a = Math.max(0, goals.A - tally(chosen, "A")); s = Math.max(0, goals.S - tally(chosen, "S"));
        if (a + s > need) return;
        if (a + s === need) { const wanted = x => x.c.kind === "A" ? a : x.c.kind === "S" ? s : 0; if (list.some(x => x.pin && !wanted(x))) return; list = list.filter(wanted); }
      }
      if (credits + cheapest(list, need) + extraCr > cfg.maxCredits) return;
      if (floor > -Infinity && [0.3, 0.7, 1.2, 2].some(r => total + creditBound(list, need, cfg.maxCredits - credits - extraCr, r) + extra <= floor + EPS)) return;
      for (let j = 0; j < list.length; j++) {
        const most = Math.min(bound(list, j, need), a + s ? goalBound(list, j, need, a, s) : Infinity);
        if (most === -Infinity || total + most + extra <= floor + EPS) return;
        if (late) return;
        const x = list[j];
        if (credits + x.c.credits + extraCr <= cfg.maxCredits) for (const o of x.opts) {
          const rest = [];
          let ok = true;
          for (let i = j + 1; i < list.length; i++) {
            const y = list[i], opts = y.opts.filter(q => !optsClash(o, q));
            if (opts.length) rest.push(opts.length === y.opts.length ? y : { ...y, opts }); else if (y.pin) { ok = false; break; }
          }
          if (ok) pick(rest, need - 1, [...chosen, { c: x.c, u: x.u, opt: o }], total + x.u, credits + x.c.credits, goals, extra, extraCr, leaf);
        }
        if (x.pin) return; // a picked course may not be passed over
      }
    }
    pick(tech, T, [], 0, 0, { A: cfg.needA, S: cfg.needS }, topH, minH, (t, tu, tc) => {
      const key = t.map(x => x.c.code).sort().join();
      const free = [];
      for (const y of hum) { const opts = y.opts.filter(q => !t.some(x => optsClash(x.opt, q))); if (opts.length) free.push({ ...y, opts }); else if (y.pin) return; }
      pick(free, H, t, tu, tc, null, 0, 0, (items, total, credits) => {
        const old = best.get(key);
        if (old && old.total >= total - EPS) return;
        best.set(key, { items, total, credits, score: total / items.length });
        if (best.size > cfg.k) { let w = null; for (const [k, p] of best) if (!w || p.total < best.get(w).total) w = k; best.delete(w); }
        floor = best.size < cfg.k ? -Infinity : Math.min(...[...best.values()].map(p => p.total));
      });
    });
    const plans = [...best.values()].sort((a, b) => b.total - a.total);
    if (late && !plans.length) return { plans, late, error: "This combination took too long to work out. Try fewer courses, or free up a slot." };
    return { plans, late, error: plans.length ? "" : "No timetable meets every rule. Free up a slot, set a slot back to the planner's choice, lower a tag minimum, or raise the credit limit." };
  }

  // Solve, making way for the user's own picks: raise the counts to fit them, then try fewer courses,
  // and only then give up the tag minimums. `note` says what was relaxed.
  function solveAround(courses, cfg) {
    const pins = courses.filter(c => cfg.pin.has(c.code)), ph = pins.filter(c => c.kind === "H").length;
    const hasmed = Math.max(cfg.hasmed, ph), least = Math.max(1, pins.length - ph + hasmed), count = Math.max(cfg.count, least);
    const stop = Date.now() + (cfg.budget || 0);
    let first = null, slow = false; // slow: a bigger plan ran out of time, so it may still exist
    for (const goals of cfg.needA + cfg.needS ? [true, false] : [true]) {
      for (let n = count; n >= least; n--) {
        const c = { ...cfg, hasmed, count: n, ...(goals ? {} : { needA: 0, needS: 0 }), ...(cfg.budget ? { budget: Math.max(150, (stop - Date.now()) / 2) } : {}) }, r = solve(courses, c);
        first = first || r;
        slow = slow || (r.late && !r.plans.length);
        if (r.plans.length) {
          const note = [n < count && slow ? `Finding ${count} courses took too long, so this has ${n}.` : n < count ? `Only ${n} course${n > 1 ? "s" : ""} fit${n > 1 ? "" : "s"}, not ${count}.` : "", goals ? "" : "Your picks and limits leave no room for the Advanced and STEM minimums, so those are off here.", r.late ? "This was a hard one, so the planner stopped early. These timetables work, but there may be slightly better ones." : ""].filter(Boolean).join(" ");
          return { ...r, note, cfg: c };
        }
      }
    }
    return { ...first, note: "", cfg };
  }

  // The best part of a plan to keep after dropping to `credits`: tag minimums first, then total score.
  function keepers(plan, credits, cfg) {
    let best = null;
    for (let bits = 1; bits < 1 << plan.items.length; bits++) {
      const set = plan.items.filter((_, i) => bits >> i & 1);
      if (set.reduce((s, x) => s + x.c.credits, 0) > credits || (cfg.hasmed && !tally(set, "H"))) continue;
      const rank = [meetsGoals(set, cfg) ? 1 : 0, set.reduce((s, x) => s + x.u, 0)];
      if (!best || rank[0] > best.rank[0] || (rank[0] === best.rank[0] && rank[1] > best.rank[1])) best = { rank, set };
    }
    return new Set((best ? best.set : []).map(x => x.c.code));
  }

  // Courses that could replace the plan's course in `slot` with everything else unchanged, best first.
  // `no` says why one that meets in the slot would still not work.
  function slotBackups(courses, cfg, plan, slot) {
    const main = plan.items.find(x => x.opt.slots.includes(slot));
    if (!main) return [];
    const rest = plan.items.filter(x => x !== main), credits = rest.reduce((s, x) => s + x.c.credits, 0);
    return courses.filter(c => !plan.items.some(x => x.c === c) && c.opts.some(o => o.slots.includes(slot))).flatMap(c => {
      const own = { ...cfg, pin: new Set(), only: { [c.code]: slot } };
      if (blocked(c, own)) return [];
      const after = [...rest, { c }];
      const no = !freeOpts(c, own).some(o => rest.every(y => !optsClash(o, y.opt))) ? "clashes with this timetable" :
        credits + c.credits > cfg.maxCredits ? "too many credits" :
        tally(after, "H") < cfg.hasmed ? "leaves you short of a HASMED" :
        !meetsGoals(after, cfg) ? "breaks a tag minimum" : "";
      return [{ c, u: utility(c, cfg.w), no, same: c.kind === main.c.kind }];
    }).sort((a, b) => b.u - a.u || (a.c.code < b.c.code ? -1 : 1));
  }
  // The n best backups worth suggesting: same tag as the main course, prerequisites not a problem, not in `have`.
  const suggest = (list, cfg, have, n) => list.filter(r => !r.no && r.same && !have.includes(r.c.code) && !skipped(r.c, cfg) &&
    !["ask", "missing", "same"].includes(prereq(r.c, cfg).level)).slice(0, n);

  const api = { SLOTS, TOPICS, interest, optsClash, gradeScore, utility, blocked, skipped, pool, meetsGoals, solve, solveAround, keepers, prereq, codesIn, freeOpts, slotBackups, suggest };
  if (typeof module !== "undefined") module.exports = api; else root.Engine = api;
})(this);
