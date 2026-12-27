"""Build index.html (planner) and stats.html (course stats) from the public ASC course data.

  python build.py            use the saved copy of the data
  python build.py --refresh  download the latest data first

Prerequisites come from data/Prerequisite.xlsx. To update them, replace that file and run this again.
"""
import collections, csv, datetime, gzip, io, json, pathlib, re, sys, urllib.request

import prereqs

HERE = pathlib.Path(__file__).parent
GRADES = dict(AP=10, AA=10, AB=9, BB=8, BC=7, CC=6, CD=5, DD=4, FF=0, FR=0)
SHRINK = 30  # a past average counts as much as this many "typical" students
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def load(name, refresh):
    path = HERE / "data" / f"{name}.csv"
    if refresh or not path.exists():
        with urllib.request.urlopen(f"https://nirraaav.github.io/asc/data/{name}.bin", timeout=60) as r:
            raw = r.read()
        key = b"asc-course-data"
        text = gzip.decompress(bytes(b ^ key[i % len(key)] for i, b in enumerate(raw))).decode("utf-8")
        path.write_text(text, encoding="utf-8", newline="")
    return list(csv.DictReader(io.StringIO(path.read_text(encoding="utf-8"), newline="")))


norm = lambda code: re.sub(r"\s", "", code).upper()
base = lambda code: norm(code.split("-")[0])
clean = lambda s: re.sub(r"\s+", " ", (s or "").replace("\ufffd", "-")).strip()
people = lambda s: [clean(x) for x in re.split(r"\n|,", s or "") if x.strip()]
keyset = lambda names: {n.lower() for n in names}


def stats(rows):
    n = {g: sum(int(r[g] or 0) for r in rows) for g in GRADES}
    t = sum(n.values())
    if not t:
        return None
    return {"mean": sum(GRADES[g] * n[g] for g in GRADES) / t, "n": t,
            "top": 100 * (n["AP"] + n["AA"] + n["AB"]) / t,
            "low": 100 * sum(n[g] for g in ("CD", "DD", "FF", "FR")) / t}


def shrink(s, prior):
    return (s["mean"] * s["n"] + prior * SHRINK) / (s["n"] + SHRINK) if s else prior


def meetings(text):
    out = []
    for m in filter(None, (text or "").split("; ")):
        d, h1, m1, h2, m2 = re.match(r"(\w+) (\d+):(\d+)-(\d+):(\d+)", m).groups()
        out.append([DAYS.index(d), int(h1) * 60 + int(m1), int(h2) * 60 + int(m2)])
    return out


def is_taught(info, secs):
    """A real class, as opposed to a project, a generic seminar or a non-credit course."""
    if info["Type"] in ("Theory", "Lab"):
        return not re.match(r"seminar|supervised learning", info["Name"], re.I)
    # ASC files a few ordinary courses (CS6103, DE338) as seminars or projects. They have class times and a topic.
    return (info["Type"] in ("Seminar", "Other Project") and any(s["Meetings"] for s in secs)
            and not re.search(r"seminar|project|field work", info["Name"], re.I))


def slot_names(secs):
    """The slots a section meets in, e.g. ["7"] or ["L1", "L3"], from labels such as 7A, X2 and LX."""
    labels = [m.split(" @")[0].split(" ")[2] for s in secs for m in filter(None, s["Meetings"].split("; "))]
    return list(dict.fromkeys("X" if re.match(r"LX|X\d", x) else re.sub(r"[A-C]$", "", x) for x in labels if x not in ("XA", "XB")))


def options(secs):
    """One main section, plus one lab batch (P1, P2...) where the course has them."""
    batch = [s for s in secs if re.match(r"P\d", s["Section"])]
    main = [s for s in secs if s not in batch]
    groups = [g for g in (main, batch) if g]
    combos = [[]]
    for g in groups:
        combos = [c + [s] for c in combos for s in g]
    out = []
    for c in combos:
        half = {s["Half"] for s in c}
        o = {"sec": "+".join(s["Section"] for s in c if s["Section"]), "slot": " + ".join(dict.fromkeys(s["Slot"] for s in c if s["Slot"])),
             "slots": slot_names(c), "half": half.pop() if len(half) == 1 else "FullSemester", "meet": [m for s in c for m in meetings(s["Meetings"])]}
        if not any(o["meet"] == p["meet"] and o["half"] == p["half"] for p in out):
            out.append(o)
    return out


def build(refresh=False):
    history = collections.defaultdict(list)
    by_prof = collections.defaultdict(list)
    for h in load("history", refresh):
        history[base(h["Code"])].append(h)
        # Projects and seminars are graded leniently and say little about how a prof grades a class.
        if not re.search(r"project|seminar|communication skills|thesis|dissertation|supervised", h["Name"], re.I):
            for p in keyset(people(h["Instructor"])):
                by_prof[p].append(h)
    sections = collections.OrderedDict()
    for r in load("courses", refresh):
        sections.setdefault(norm(r["Code"]), []).append(r)

    overall = stats([h for hs in by_prof.values() for h in hs])["mean"]
    rules, names = prereqs.load(HERE / "data" / "Prerequisite.xlsx")
    for h in history:
        names.setdefault(h, clean(history[h][0]["Name"]))
    out = []
    for code, secs in sections.items():
        # Extra sections leave name, type and credits blank.
        info = {k: next((s[k] for s in secs if s[k]), "") for k in ("Name", "Type", "Credits", "Description", "Hours")}
        dept, num = re.match(r"([A-Z]+)(\d+)", code).groups()
        regular = [s for s in secs if s["Section"] != "M"]
        use = regular or secs
        tag = collections.Counter(s["Tag"] for s in use if s["Tag"]).most_common(1)
        tag = tag[0][0] if tag else next((h["Tag"] for h in history[code] if h["Tag"]), "")
        profs = list(dict.fromkeys(p for s in use for p in people(s["Instructor"])))
        past = history[code]
        same = [h for h in past if keyset(people(h["Instructor"])) & keyset(profs)]
        elsewhere = [h for p in keyset(profs) for h in by_prof[p]]
        a, o, e = stats(past), stats(same), stats(elsewhere)
        if o:
            basis, est = "prof", shrink(o, shrink(a, overall))
        elif a:
            basis, est = "course", shrink(a, overall)
        else:
            basis, est = ("other" if e else "none"), shrink(e, overall)
        limits = [int(float(s["Limit"])) for s in use if s["Limit"]]
        pre = re.search(r"(pre-?\s?requisites?|exposure to)\b.{0,160}", clean(info["Description"]), re.I)
        r1 = lambda s: s and {k: round(v, 2) for k, v in s.items()}
        out.append({
            "code": code, "name": clean(info["Name"]), "dept": dept, "num": int(num[:3]) if len(num) == 3 else int(num) // 10,
            "kind": "H" if "HASMED" in tag else "S" if "STEM" in tag else "A" if "Advanced" in tag else "?",
            "credits": float(info["Credits"] or 0), "profs": profs, "limit": sum(limits) or None,
            "taught": is_taught(info, use),
            "minorOnly": not regular, "opts": options(use),
            "est": round(est, 3), "basis": basis, "all": r1(a), "own": r1(o), "other": r1(e) if basis == "other" else None,
            "rules": rules.get(code, []),
            "desc": clean(info["Description"])[:900], "pre": pre.group(0) if pre else "",
            "hist": [[h["Semester"], ", ".join(people(h["Instructor"])), round(st["mean"], 2), st["n"], h in same]
                     for h in past if (st := stats([h]))][:12],
        })
    used = set(re.findall(r"[A-Z]{2,4}\d{3,4}", json.dumps([c["rules"] for c in out])))
    names.update({c["code"]: c["name"] for c in out})
    return out, {c: names[c] for c in sorted(used) if c in names}


def kind(tag):
    return "H" if "HASMED" in tag else "S" if "STEM" in tag else "A" if "Advanced" in tag else "?"


def build_stats(courses):
    """Every course with grades or running now. A run is [semester index, prof indexes, students per grade]."""
    history = load("history", False)
    sems = sorted({h["Semester"] for h in history}, key=lambda s: (s[:7], "Spring" in s), reverse=True)
    order = ["AP", "AA", "AB", "BB", "BC", "CC", "CD", "DD", "FF", "FR"]
    profs, runs, first = {}, collections.defaultdict(dict), {}
    for h in history:
        code = base(h["Code"])
        first.setdefault(code, {"name": clean(h["Name"]), "tag": ""})
        first[code]["tag"] = first[code]["tag"] or h["Tag"]
        who = tuple(profs.setdefault(p, len(profs)) for p in people(h["Instructor"]))
        row = runs[code].setdefault((sems.index(h["Semester"]), who), [0] * len(order))  # sections of one run are added up
        for i, g in enumerate(order):
            row[i] += int(h[g] or 0)
    keep = ("code", "name", "dept", "num", "kind", "credits", "profs", "limit", "taught", "opts", "rules", "desc")
    out = [{**{k: c[k] for k in keep}, "now": True} for c in courses]
    for code in sorted(set(first) - {c["code"] for c in courses}):
        m = re.match(r"([A-Z]+)(\d+)", code)
        if m:
            dept, num = m.groups()
            name = first[code]["name"]
            out.append({"code": code, "name": name, "dept": dept, "num": int(num[:3]), "kind": kind(first[code]["tag"]),
                        "taught": not re.search(r"project|seminar|thesis|dissertation|supervised|communication skills|field work|internship|training", name, re.I)})
    for c in out:
        c["runs"] = [[s, list(w), g] for (s, w), g in sorted(runs[c["code"]].items()) if sum(g)]
    return {"sems": sems, "profs": list(profs), "courses": [c for c in out if c.get("now") or c["runs"]]}


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    data, names = build("--refresh" in sys.argv)
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    (HERE / "data" / "courses.json").write_text(blob, encoding="utf-8")
    page = (HERE / "src" / "page.html").read_text(encoding="utf-8")
    counter = (HERE / "src" / "count.js").read_text(encoding="utf-8")
    theme = (HERE / "src" / "theme.html").read_text(encoding="utf-8")
    page = page.replace("/*THEME*/", theme).replace("/*COUNT*/", counter).replace("/*ENGINE*/", (HERE / "src" / "engine.js").read_text(encoding="utf-8")).replace("/*DATE*/", datetime.date.fromtimestamp((HERE / "data" / "courses.csv").stat().st_mtime).strftime("%d %b %Y")).replace("/*DATA*/", blob).replace("/*NAMES*/", json.dumps(names, ensure_ascii=False).replace("<", "\\u003c"))
    (HERE / "index.html").write_text(page, encoding="utf-8")
    planner = (HERE / "src" / "page.html").read_text(encoding="utf-8")
    stats_page = (HERE / "src" / "stats.html").read_text(encoding="utf-8")
    stats_data = build_stats(data)
    for mark, text in {"/*THEME*/": theme, "/*COUNT*/": counter, "/*PAGECSS*/": re.search(r"<style>(.*?)</style>", planner, re.S)[1], "/*DEPTS*/": re.search(r"const DEPTS=(\{.*?\});", planner)[1],
                       "/*ENGINE*/": (HERE / "src" / "engine.js").read_text(encoding="utf-8"), "/*DATE*/": datetime.date.fromtimestamp((HERE / "data" / "courses.csv").stat().st_mtime).strftime("%d %b %Y"),
                       "/*STATS*/": json.dumps(stats_data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")}.items():
        stats_page = stats_page.replace(mark, text)
    (HERE / "stats.html").write_text(stats_page, encoding="utf-8")
    print(f"Built stats.html with {len(stats_data['courses'])} courses")
    print(f"Built index.html with {len(data)} courses")
