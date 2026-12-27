"""Read ASC's Prerequisite.xlsx (standard library only)."""
import collections, html, re, xml.etree.ElementTree as ET, zipfile

# Programmes a student can choose on the page -> the name used in the file.
PROGRAMMES = {"bt": "B.Tech.", "dd": "Dual Degree (B.Tech. + M.Tech.)", "bs": "B.S.", "bd": "B.Des.", "im": "Integrated M.Sc. (5-Year)", "mt": "M.Tech.", "ms": "M.Sc.", "mr": "M.S. by Research", "md": "M.Des.", "ma": "M.A.", "mb": "MBA", "mp": "Master of Public Policy", "ph": "Ph.D."}
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
TOKEN = re.compile(r"[A-Z]{2,4} ?\d{3,4}|AND|OR|[()]")


def text(s):
    s = html.unescape(s)
    try:
        s = s.encode("latin-1").decode("utf-8")  # the export double-encodes some characters
    except UnicodeError:
        pass
    return re.sub(r"\s+", " ", s).strip()


def parse(expr, own=""):
    """'( EE 325 OR EE 601 ) AND CS 101' -> ["and", ["or", "EE325", "EE601"], "CS101"]. None if empty.

    AND binds tighter than OR. The file has slips such as 'A OR OR B', 'A AND' and 'A B': stray
    operators are ignored, and two codes with nothing between them count as alternatives.
    """
    toks = [t.replace(" ", "") for t in TOKEN.findall(expr)]
    pos = 0

    def group(op, parts):
        parts = [p for p in parts if p is not None]
        return None if not parts else parts[0] if len(parts) == 1 else [op, *parts]

    def ors():
        nonlocal pos
        parts = [ands()]
        while pos < len(toks) and toks[pos] != ")":
            if toks[pos] in ("OR", "AND"):
                pos += 1
            else:
                parts.append(ands())
        return group("or", parts)

    def ands():
        nonlocal pos
        parts = [atom()]
        while pos < len(toks) and toks[pos] == "AND":
            pos += 1
            parts.append(atom())
        return group("and", parts)

    def atom():
        nonlocal pos
        if pos >= len(toks) or toks[pos] in ("OR", "AND", ")"):
            return None
        t = toks[pos]
        pos += 1
        if t != "(":
            return None if t == own else t
        inner = ors()
        if pos < len(toks) and toks[pos] == ")":
            pos += 1
        return inner

    return ors()


def load(path):
    """code -> list of rules, plus code -> name."""
    sheet = ET.fromstring(zipfile.ZipFile(path).read("xl/worksheets/sheet1.xml"))
    rows = [["".join(x.text or "" for x in c.iter() if x.tag in (NS + "t", NS + "v")).strip() for c in r.iter(NS + "c")] for r in sheet.iter(NS + "row")]
    want = ["CourseCode", "CourseName", "CourseCredit", "Type", "Courses", "Applicable forDepartment(s)", "Applicable forprogram(s)", "InstructorConsent", "Remark"]
    if rows[0][:9] != want:
        raise SystemExit(f"Prerequisite.xlsx has a new layout: {rows[0]}")
    rules, names = collections.defaultdict(list), {}
    for code, name, _, kind, expr, dept, progs, consent, remark, *_ in rows[1:]:
        code = code.replace(" ", "")
        names[code] = text(name)
        progs = {p.strip("- ").strip() for p in progs.split("\n")}
        rule = {"type": "equivalent" if kind == "equivalent" else "prereq", "need": parse(expr, code),
                "dept": {"A": "all", "O": "others", "S": "self"}[dept[0]],
                "progs": [k for k, v in PROGRAMMES.items() if v in progs],
                "consent": {"Required": "always", "Conditional": "if-missing", "Not Required": "never"}[consent], "note": text(remark)}
        if rule not in rules[code]:
            rules[code].append(rule)
    return rules, names
