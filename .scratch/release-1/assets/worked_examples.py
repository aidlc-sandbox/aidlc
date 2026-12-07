#!/usr/bin/env python3
"""Compute every worked example (EX-nn) of functional-specs/depreciation.md in aidlc-sandbox/reference.

Standard library only. Amounts are Decimal, rounded half-up to two decimals exactly where the
specification says so. Each example is printed as a block that starts with a line
"## EX-nn <title>" followed by the Markdown tables that the specification shows for it.

Usage:
    python3 worked_examples.py            print every example
    python3 worked_examples.py --check F  check that every example block appears verbatim in F

The rules implemented (identifiers refer to the specification):
- depreciable base = cost - residual value; residual value = cost x category percentage,
  rounded half-up, unless set individually on the profile;
- planned end period = period 6 of the fiscal year (year of entry into service + useful life);
- first fiscal year: one half of the full annual amount, whatever the date of entry into
  service, allocated evenly over the periods from the period of entry into service to period
  12; for declining balance the comparison with straight-line applies in the first year too;
- later fiscal years, and every recalculation segment: straight-line amount = R x m / M,
  declining-balance amount = R x rate x m / 12, where R is the remaining depreciable amount at
  the start of the segment, m the periods of the segment and M the periods remaining up to the
  planned end period; declining balance switches permanently to straight-line when the
  straight-line amount is higher;
- the segment amount is rounded half-up to two decimals; the period amount is the segment
  amount divided by m, rounded half-up; the planned end period takes the remaining depreciable
  amount (it absorbs every rounding difference); no period takes more than what remains;
- changes in estimate and cost adjustments are prospective, from the period they take effect;
- the disposal period is depreciated; a partial disposal splits accumulated depreciation and
  residual value in proportion of the disposed cost, each share rounded half-up;
- low-value exception: eligible category and cost at most 500.00 -> full cost in the period of
  entry into service, residual value zero.
"""
import sys
from decimal import Decimal, ROUND_HALF_UP

D = Decimal
CENT = D("0.01")
ZERO = D("0.00")
LOW_VALUE_THRESHOLD = D("500.00")


def r2(x):
    return x.quantize(CENT, rounding=ROUND_HALF_UP)


def money(x):
    return f"{x:,.2f}"


def plabel(yp):
    y, p = yp
    return f"{y}-P{p:02d}"


def ordinal(yp):
    y, p = yp
    return y * 12 + (p - 1)


def from_ordinal(o):
    return (o // 12, o % 12 + 1)


def periods_between(a, b):
    """Number of periods from a to b inclusive (12 depreciating periods per fiscal year)."""
    return ordinal(b) - ordinal(a) + 1


def table(headers, rows, align=None):
    if align is None:
        align = ["l"] + ["r"] * (len(headers) - 1)
    out = ["| " + " | ".join(headers) + " |"]
    out.append("| " + " | ".join("---:" if a == "r" else "---" for a in align) + " |")
    for row in rows:
        out.append("| " + " | ".join(str(c) for c in row) + " |")
    return "\n".join(out)


# --------------------------------------------------------------------------------------------
# Category parameters (section 7) and account mapping (section 10), legal entity LE01
# --------------------------------------------------------------------------------------------
CATEGORIES = {
    # code: (name, method, life years, DB rate, residual pct, low-value eligible)
    "LAND": ("Land", "NONE", None, None, D("0"), False),
    "BLDG": ("Buildings", "SL", 33, None, D("10"), False),
    "MACH": ("Machinery and equipment", "SL", 7, None, D("5"), False),
    "VEHI": ("Vehicles", "DB", 5, D("40"), D("5"), False),
    "ITHW": ("IT hardware", "SL", 5, None, D("0"), False),
    "FURN": ("Furniture and fittings", "SL", 8, None, D("0"), True),
    "OFFC": ("Office equipment", "SL", 5, None, D("0"), True),
    "TOOL": ("Tools and workshop equipment", "SL", 4, None, D("0"), False),
    "SOFT": ("Purchased software", "SL", 3, None, D("0"), False),
}

ACCOUNTS = {
    # code: (expense, accumulated depreciation, disposal clearing)
    "MACH": ("681200", "122200", "129900"),
    "VEHI": ("682300", "124300", "129900"),
    "ITHW": ("683100", "128100", "129900"),
    "FURN": ("684000", "126000", "129900"),
    "OFFC": ("684500", "126500", "129900"),
}


class Profile:
    def __init__(self, asset_id, category, cost, in_service, residual=None, life=None,
                 method=None, rate=None, quantity=1):
        name, cmethod, clife, crate, cpct, eligible = CATEGORIES[category]
        self.asset_id = asset_id
        self.category = category
        self.cost = D(cost)
        self.quantity = quantity
        self.y0, self.p0 = in_service
        self.method = method or cmethod
        self.life = life or clife
        self.rate = D(rate) if rate is not None else crate
        self.pct = cpct
        self.low_value = eligible and self.cost <= LOW_VALUE_THRESHOLD
        if self.low_value:
            self.residual = ZERO
            self.residual_overridden = False
        elif residual is not None:
            self.residual = D(residual)
            self.residual_overridden = True
        else:
            self.residual = r2(self.cost * self.pct / D(100))
            self.residual_overridden = False
        self.acc = ZERO
        self.switched = False
        self.planned_end = (self.y0, self.p0) if self.low_value else (self.y0 + self.life, 6)

    @property
    def base(self):
        return self.cost - self.residual

    def schedule(self, events=None, stop_after=None):
        """Simulate period by period. events: {(y, p): [event dicts]}.

        Start-of-period events: 'estimate', 'cost'. End-of-period events: 'dispose'.
        Returns a list of period records (dicts)."""
        events = events or {}
        rows = []
        yp = (self.y0, self.p0)
        need = True
        acc_start_year = ZERO
        seg = None
        while True:
            y, p = yp
            if p == 1 or yp == (self.y0, self.p0):
                acc_start_year = self.acc
                need = True
            note = []
            for ev in events.get(yp, []):
                if ev["kind"] == "estimate":
                    if "life" in ev:
                        self.life = ev["life"]
                        self.planned_end = (self.y0 + self.life, 6)
                    if "residual" in ev:
                        self.residual = D(ev["residual"])
                        self.residual_overridden = True
                    if "method" in ev:
                        self.method = ev["method"]
                        self.switched = False
                    if "rate" in ev:
                        self.rate = D(ev["rate"])
                    need = True
                    note.append("change in estimate")
                elif ev["kind"] == "cost":
                    self.cost += D(ev["delta"])
                    if not self.residual_overridden:
                        self.residual = r2(self.cost * self.pct / D(100))
                    need = True
                    note.append("cost adjustment")
            if self.low_value:
                amount = self.base - self.acc
                seg = {"S": amount, "m": 1, "P": amount, "M": 1, "used": "LV",
                       "sl": None, "db": None, "R": amount}
                last = True
            else:
                if need:
                    seg = self._segment(yp, acc_start_year)
                    need = False
                amount = seg["P"]
                last = False
                remaining = self.base - self.acc
                if yp == self.planned_end or amount >= remaining:
                    amount = remaining
                    last = True
            self.acc += amount
            rec = {"yp": yp, "amount": amount, "acc": self.acc, "nbv": self.cost - self.acc,
                   "seg": dict(seg), "note": note, "cost": self.cost,
                   "residual": self.residual, "last": last}
            for ev in events.get(yp, []):
                if ev["kind"] == "dispose":
                    if ev["type"] == "FULL":
                        rec["derecognised_acc"] = self.acc
                        rec["disposed"] = "FULL"
                        rows.append(rec)
                        return rows
                    dc = D(ev["cost"])
                    q = dc / self.cost
                    acc_d = r2(self.acc * q)
                    res_d = r2(self.residual * q)
                    rec["disposed"] = "PARTIAL"
                    rec["before"] = (self.cost, self.residual, self.acc)
                    rec["split"] = (dc, res_d, acc_d)
                    self.cost -= dc
                    self.residual -= res_d
                    self.acc -= acc_d
                    if ev.get("quantity"):
                        self.quantity -= ev["quantity"]
                    rec["after"] = (self.cost, self.residual, self.acc)
                    need = True
            rows.append(rec)
            if last or (stop_after and yp == stop_after):
                return rows
            yp = from_ordinal(ordinal(yp) + 1)

    def _segment(self, yp, acc_start_year):
        y, p = yp
        R = self.base - self.acc
        if y == self.y0:
            # first fiscal year: half of the full annual amount, whatever the in-service date
            full = self.base - acc_start_year
            sl = full / D(self.life) / D(2)
            db = full * self.rate / D(100) / D(2) if self.method == "DB" else None
            used = "SL"
            chosen = sl
            if self.method == "DB" and not self.switched:
                if sl > db:
                    self.switched = True
                    used = "SL (switch)"
                else:
                    used = "DB"
                    chosen = db
            first_year_amount = r2(chosen)
            S = first_year_amount - (self.acc - acc_start_year)
            m = 12 - p + 1
            return {"R": R, "M": None, "m": m, "sl": r2(sl), "db": r2(db) if db is not None
                    else None, "used": used, "S": S, "P": r2(S / D(m)),
                    "year_amount": first_year_amount}
        end = self.planned_end
        M = periods_between(yp, end)
        last_p = end[1] if end[0] == y else 12
        m = last_p - p + 1
        sl = R * D(m) / D(M)
        db = R * self.rate / D(100) * D(m) / D(12) if self.method == "DB" else None
        used = "SL"
        chosen = sl
        if self.method == "DB":
            if self.switched:
                used = "SL"
            elif sl > db:
                self.switched = True
                used = "SL (switch)"
            else:
                used = "DB"
                chosen = db
        S = r2(chosen)
        return {"R": R, "M": M, "m": m, "sl": r2(sl), "db": r2(db) if db is not None else None,
                "used": used, "S": S, "P": r2(S / D(m))}


def yearly(rows, with_method=False, with_seg=True):
    """Year-by-year summary: year, periods, segment amount, period amount(s), posted, acc, NBV."""
    years = {}
    order = []
    for r in rows:
        y = r["yp"][0]
        if y not in years:
            years[y] = []
            order.append(y)
        years[y].append(r)
    out = []
    for y in order:
        rs = years[y]
        posted = sum((r["amount"] for r in rs), ZERO)
        first, lastr = rs[0], rs[-1]
        periods = f"P{first['yp'][1]:02d}-P{lastr['yp'][1]:02d}"
        amounts = []
        for r in rs:
            if r["amount"] not in amounts:
                amounts.append(r["amount"])
        pa = " / ".join(money(a) for a in amounts) if len(amounts) <= 2 else "varies"
        row = [str(y), periods, str(len(rs))]
        if with_method:
            s = first["seg"]
            row += [money(s["R"]), money(s["db"]) if s["db"] is not None else "-",
                    money(s["sl"]), s["used"]]
        if with_seg:
            s = first["seg"]
            row.append(money(s.get("year_amount", s["S"])))
        row += [pa, money(posted), money(lastr["acc"]), money(lastr["nbv"])]
        out.append(row)
    return out


YEAR_HDR = ["Fiscal year", "Periods", "No.", "Year amount", "Period amount",
            "Depreciation in year", "Accumulated at year end", "NBV at year end"]


def period_rows(rows, years):
    out = []
    for r in rows:
        if r["yp"][0] in years:
            out.append([plabel(r["yp"]), money(r["amount"]), money(r["acc"]), money(r["nbv"])])
    return out


SEG_HDR = ["Fiscal year", "Periods", "No.", "Period amount", "Depreciation in year",
           "Accumulated at year end", "NBV at year end"]

PERIOD_HDR = ["Period", "Depreciation", "Accumulated", "NBV"]


def inputs(pairs):
    return table(["Input", "Value"], pairs, ["l", "l"])


EXAMPLES = []


def example(code, title):
    def deco(fn):
        EXAMPLES.append((code, title, fn))
        return fn
    return deco


# --------------------------------------------------------------------------------------------
@example("EX-01", "Straight-line without rounding differences")
def ex01():
    a = Profile("FA-00010231", "ITHW", "12000.00", (2025, 3))
    rows = a.schedule()
    return "\n\n".join([
        inputs([("Asset", "FA-00010231, server rack, legal entity LE01"),
                ("Category", "ITHW IT hardware"), ("Method", "Straight-line"),
                ("Acquisition cost", money(a.cost)), ("Residual value", money(a.residual)),
                ("Useful life", "5 years"), ("In-service date", "2025-03-10 (period 2025-P03)"),
                ("Planned end period", plabel(a.planned_end))]),
        "Expected results:",
        table(YEAR_HDR, yearly(rows)),
    ])


@example("EX-02", "Straight-line with rounding; the planned end period absorbs the difference")
def ex02():
    a = Profile("FA-00020417", "MACH", "10000.00", (2025, 8))
    rows = a.schedule()
    return "\n\n".join([
        inputs([("Asset", "FA-00020417, packaging machine, legal entity LE01"),
                ("Category", "MACH Machinery and equipment"), ("Method", "Straight-line"),
                ("Acquisition cost", money(a.cost)),
                ("Residual value", f"{money(a.residual)} (5 % of cost)"),
                ("Depreciable base", money(a.base)),
                ("Useful life", "7 years"), ("In-service date", "2025-08-20 (period 2025-P08)"),
                ("Planned end period", plabel(a.planned_end))]),
        "Expected results, year by year:",
        table(YEAR_HDR, yearly(rows)),
        "Expected results, period by period, first and last fiscal year:",
        table(PERIOD_HDR, period_rows(rows, {2025, 2032})),
    ])


@example("EX-05", "First-year convention and the date of entry into service")
def ex03():
    a = Profile("FA-00031001", "ITHW", "6000.00", (2025, 1))
    b = Profile("FA-00031002", "ITHW", "6000.00", (2025, 12))
    ra = a.schedule()
    rb = b.schedule()
    rows = []
    for asset, rs, date in ((a, ra, "2025-01-02"), (b, rb, "2025-12-30")):
        fy = [r for r in rs if r["yp"][0] == 2025]
        y2 = [r for r in rs if r["yp"][0] == 2026]
        rows.append([asset.asset_id, date, plabel(fy[0]["yp"]), str(len(fy)),
                     money(fy[0]["amount"]), money(sum((r["amount"] for r in fy), ZERO)),
                     money(sum((r["amount"] for r in y2), ZERO)), plabel(asset.planned_end)])
    return "\n\n".join([
        inputs([("Assets", "FA-00031001 and FA-00031002, two identical pools of laptops, LE01"),
                ("Category", "ITHW IT hardware"), ("Method", "Straight-line"),
                ("Acquisition cost", "6,000.00 each"), ("Residual value", "0.00"),
                ("Useful life", "5 years")]),
        "Expected results:",
        table(["Asset", "In-service date", "First period", "Periods in 2025", "Period amount",
               "Depreciation 2025", "Depreciation 2026", "Planned end period"], rows,
              ["l", "l", "l", "r", "r", "r", "r", "l"]),
    ])


@example("EX-06", "Residual value and depreciable base from the category parameters")
def ex04():
    cases = [("FA-00040011", "BLDG", "1250000.00"), ("FA-00040012", "MACH", "84333.30"),
             ("FA-00040013", "VEHI", "31990.00"), ("FA-00040014", "ITHW", "7420.55"),
             ("FA-00040015", "FURN", "18205.90")]
    rows = []
    for aid, cat, cost in cases:
        a = Profile(aid, cat, cost, (2026, 1))
        rows.append([aid, cat, money(a.cost), f"{CATEGORIES[cat][4]} %", money(a.residual),
                     money(a.base)])
    return "\n\n".join([
        "Inputs and expected results (legal entity LE01, no individual residual value):",
        table(["Asset", "Category", "Acquisition cost", "Residual value %", "Residual value",
               "Depreciable base"], rows, ["l", "l", "r", "r", "r", "r"]),
    ])


@example("EX-03", "Declining balance with switch to straight-line")
def ex05():
    a = Profile("FA-00050302", "VEHI", "25000.00", (2025, 4))
    rows = a.schedule()
    hdr = ["Fiscal year", "Periods", "No.", "Remaining amount at start", "DB amount",
           "SL amount", "Method applied", "Year amount", "Period amount",
           "Depreciation in year", "Accumulated at year end", "NBV at year end"]
    return "\n\n".join([
        inputs([("Asset", "FA-00050302, delivery van, legal entity LE01"),
                ("Category", "VEHI Vehicles"), ("Method", "Declining balance, 40 %"),
                ("Acquisition cost", money(a.cost)),
                ("Residual value", f"{money(a.residual)} (5 % of cost)"),
                ("Depreciable base", money(a.base)),
                ("Useful life", "5 years"), ("In-service date", "2025-04-15 (period 2025-P04)"),
                ("Planned end period", plabel(a.planned_end))]),
        "Expected results:",
        table(hdr, yearly(rows, with_method=True),
              ["l", "l", "r", "r", "r", "r", "l", "r", "r", "r", "r", "r"]),
    ])


@example("EX-04", "Declining balance, period by period in the first fiscal year")
def ex06():
    a = Profile("FA-00050302", "VEHI", "25000.00", (2025, 4))
    rows = a.schedule()
    return "\n\n".join([
        "Inputs: as EX-03. Expected results, fiscal year 2025:",
        table(PERIOD_HDR, period_rows(rows, {2025})),
    ])


@example("EX-07", "Late capitalisation and catch-up in the run")
def ex07():
    a = Profile("FA-00070555", "OFFC", "3600.00", (2026, 2))
    rows = a.schedule(stop_after=(2026, 12))
    run_rows = []
    total = ZERO
    for r in rows:
        if r["yp"] <= (2026, 4):
            kind = "catch-up" if r["yp"] < (2026, 4) else "current"
            run_rows.append([plabel(r["yp"]), kind, money(r["amount"])])
            total += r["amount"]
    run_rows.append(["Total in run 2026-P04", "", money(total)])
    later = [r for r in rows if r["yp"] > (2026, 4)]
    return "\n\n".join([
        inputs([("Asset", "FA-00070555, document scanners, legal entity LE01"),
                ("Category", "OFFC Office equipment"), ("Method", "Straight-line"),
                ("Acquisition cost", money(a.cost)), ("Residual value", "0.00"),
                ("Useful life", "5 years"), ("In-service date", "2026-02-10 (period 2026-P02)"),
                ("Capitalisation received", "2026-04-08, after the runs of 2026-P02 and "
                 "2026-P03 were posted")]),
        "Expected results, run of 2026-P04:",
        table(["Depreciation for period", "Line type", "Amount"], run_rows, ["l", "l", "r"]),
        "From 2026-P05 to 2026-P12 the period amount is %s; depreciation in fiscal year 2026 "
        "totals %s." % (money(later[0]["amount"]),
                        money(sum((r["amount"] for r in rows), ZERO))),
    ])


@example("EX-08", "Posting batch of a periodic run")
def ex08():
    assets = [
        (Profile("FA-00010231", "ITHW", "12000.00", (2025, 3)), "4100"),
        (Profile("FA-00020417", "MACH", "10000.00", (2025, 8)), "2200"),
        (Profile("FA-00050302", "VEHI", "25000.00", (2025, 4)), "2200"),
        (Profile("FA-00110808", "MACH", "80000.00", (2024, 5)), "2300"),
    ]
    yp = (2026, 5)
    detail = []
    agg = {}
    for a, cc in assets:
        rows = a.schedule(stop_after=yp)
        amt = rows[-1]["amount"]
        detail.append([a.asset_id, a.category, cc, money(amt)])
        exp, accd, _ = ACCOUNTS[a.category]
        agg[(exp, cc, "Debit")] = agg.get((exp, cc, "Debit"), ZERO) + amt
        agg[(accd, cc, "Credit")] = agg.get((accd, cc, "Credit"), ZERO) + amt
    lines = []
    n = 0
    total_d = ZERO
    total_c = ZERO
    for key in sorted(agg, key=lambda k: (k[2] != "Debit", k[0], k[1])):
        n += 1
        acct, cc, side = key
        amt = agg[key]
        if side == "Debit":
            total_d += amt
        else:
            total_c += amt
        lines.append([str(n), acct, cc, side, money(amt)])
    lines.append(["", "", "", "Total debit / credit", f"{money(total_d)} / {money(total_c)}"])
    return "\n\n".join([
        "Inputs: run of legal entity LE01 for period 2026-P05 holding four active assets "
        "(the assets of EX-01, EX-02 and EX-03, and FA-00110808 of EX-11 before its cost "
        "adjustment).",
        table(["Asset", "Category", "Cost centre", "Depreciation 2026-P05"], detail,
              ["l", "l", "l", "r"]),
        "Expected posting batch lines (posting date 2026-05-31, fiscal period 2026-P05):",
        table(["Line", "Account", "Cost centre", "Debit/Credit", "Amount"], lines,
              ["r", "l", "l", "l", "r"]),
    ])


@example("EX-09", "Change in estimate: useful life extended")
def ex09():
    before = Profile("FA-00010231", "ITHW", "12000.00", (2025, 3)).schedule()
    a = Profile("FA-00010231", "ITHW", "12000.00", (2025, 3))
    rows = a.schedule({(2027, 1): [{"kind": "estimate", "life": 7}]})
    seg = next(r for r in rows if r["yp"] == (2027, 1))["seg"]
    ybefore = {r[0]: r for r in yearly(before)}
    yafter = yearly(rows)
    out = []
    for r in yafter:
        b = ybefore.get(r[0])
        out.append([r[0], b[5] if b else "-", r[4], r[5], r[6], r[7]])
    return "\n\n".join([
        inputs([("Asset", "FA-00010231 of EX-01"),
                ("Change", "useful life 5 years -> 7 years"),
                ("Effective period", "2027-P01"),
                ("Accumulated depreciation at the end of 2026-P12",
                 money(next(r for r in rows if r["yp"] == (2026, 12))["acc"])),
                ("Remaining depreciable amount", money(seg["R"])),
                ("Revised planned end period", plabel(a.planned_end)),
                ("Remaining periods from 2027-P01", str(seg["M"]))]),
        "Expected results (depreciation of 2025 and 2026 is not restated):",
        table(["Fiscal year", "Depreciation in year without the change", "Period amount",
               "Depreciation in year", "Accumulated at year end", "NBV at year end"], out),
    ])


@example("EX-10", "Change in estimate: residual value revised in the middle of a fiscal year")
def ex10():
    a = Profile("FA-00020417", "MACH", "10000.00", (2025, 8))
    rows = a.schedule({(2028, 7): [{"kind": "estimate", "residual": "1500.00"}]})
    seg = next(r for r in rows if r["yp"] == (2028, 7))["seg"]
    acc_before = next(r for r in rows if r["yp"] == (2028, 6))["acc"]
    return "\n\n".join([
        inputs([("Asset", "FA-00020417 of EX-02"),
                ("Change", "residual value 500.00 -> 1,500.00 (set individually)"),
                ("Effective period", "2028-P07"),
                ("Accumulated depreciation at the end of 2028-P06", money(acc_before)),
                ("Revised depreciable base", money(a.base)),
                ("Remaining depreciable amount", money(seg["R"])),
                ("Remaining periods from 2028-P07 to %s" % plabel(a.planned_end),
                 str(seg["M"])),
                ("Segment 2028-P07 to 2028-P12", "%s = %s x 6 / %d, period amount %s"
                 % (money(seg["S"]), money(seg["R"]), seg["M"], money(seg["P"])))]),
        "Expected results:",
        table(SEG_HDR, yearly([r for r in rows if r["yp"][0] >= 2028], with_seg=False)),
    ])


@example("EX-11", "Cost adjustment")
def ex11():
    a = Profile("FA-00110808", "MACH", "80000.00", (2024, 5))
    rows = a.schedule({(2026, 7): [{"kind": "cost", "delta": "12000.00"}]})
    seg = next(r for r in rows if r["yp"] == (2026, 7))["seg"]
    acc_before = next(r for r in rows if r["yp"] == (2026, 6))["acc"]
    yrs = yearly(rows, with_seg=False)
    return "\n\n".join([
        inputs([("Asset", "FA-00110808, filling line, legal entity LE01"),
                ("Category", "MACH Machinery and equipment"), ("Method", "Straight-line"),
                ("Acquisition cost", "80,000.00"), ("Residual value", "4,000.00 (5 % of cost)"),
                ("Useful life", "7 years"), ("In-service date", "2024-05-06 (period 2024-P05)"),
                ("Cost adjustment", "+12,000.00, effective date 2026-07-01, reason: upgrade"),
                ("Accumulated depreciation at the end of 2026-P06", money(acc_before)),
                ("Adjusted cost / residual value / depreciable base",
                 f"{money(a.cost)} / {money(a.residual)} / {money(a.base)}"),
                ("Remaining depreciable amount at 2026-P07", money(seg["R"])),
                ("Remaining periods from 2026-P07 to %s" % plabel(a.planned_end),
                 str(seg["M"]))]),
        "Expected results (the 2026 row shows two period amounts: P01-P06 before and "
        "P07-P12 after the adjustment):",
        table(SEG_HDR, yrs),
    ])


@example("EX-12", "Full disposal")
def ex12():
    a = Profile("FA-00120044", "VEHI", "38000.00", (2023, 6))
    rows = a.schedule({(2026, 3): [{"kind": "dispose", "type": "FULL"}]})
    last = rows[-1]
    yrs = yearly(rows, with_seg=False)
    exp, accd, clr = ACCOUNTS["VEHI"]
    lines = [["1", exp, "2200", "Debit", money(last["amount"]), "current (final depreciation)"],
             ["2", accd, "2200", "Credit", money(last["amount"]), "current (final depreciation)"],
             ["3", accd, "2200", "Debit", money(last["derecognised_acc"]),
              "disposal (derecognition)"],
             ["4", clr, "2200", "Credit", money(last["derecognised_acc"]),
              "disposal (derecognition)"]]
    return "\n\n".join([
        inputs([("Asset", "FA-00120044, truck, legal entity LE01, cost centre 2200"),
                ("Category", "VEHI Vehicles"), ("Method", "Declining balance, 40 %"),
                ("Acquisition cost", money(a.cost)),
                ("Residual value", f"{money(a.residual)} (5 % of cost)"),
                ("Useful life", "5 years"), ("In-service date", "2023-06-10 (period 2023-P06)"),
                ("Disposal", "FULL, disposal date 2026-03-20 (period 2026-P03)")]),
        "Expected depreciation up to disposal:",
        table(SEG_HDR, yrs),
        "Expected lines in the run of 2026-P03 for this asset:",
        table(["Line", "Account", "Cost centre", "Debit/Credit", "Amount", "Line type"], lines,
              ["r", "l", "l", "l", "r", "l"]),
        "When the run is posted the profile is closed; the net book value of the asset at "
        "disposal is %s (cost %s less accumulated depreciation %s)."
        % (money(last["nbv"]), money(a.cost), money(last["derecognised_acc"])),
    ])


@example("EX-13", "Partial disposal")
def ex13():
    a = Profile("FA-00130120", "FURN", "30000.00", (2024, 2), quantity=100)
    rows = a.schedule({(2026, 9): [{"kind": "dispose", "type": "PARTIAL",
                                    "cost": "12000.00", "quantity": 40}]})
    disp = next(r for r in rows if r["yp"] == (2026, 9))
    nxt = next(r for r in rows if r["yp"] == (2026, 10))
    bc, br, ba = disp["before"]
    dc, dr, da = disp["split"]
    ac, ar, aa = disp["after"]
    split = table(["", "Cost", "Residual value", "Accumulated depreciation", "NBV"], [
        ["Before disposal (end of 2026-P09)", money(bc), money(br), money(ba), money(bc - ba)],
        ["Disposed part (40 units, 40 %)", money(dc), money(dr), money(da), money(dc - da)],
        ["Retained part (60 units)", money(ac), money(ar), money(aa), money(ac - aa)],
    ])
    seg = nxt["seg"]
    yrs = [r for r in yearly(rows, with_seg=False) if int(r[0]) >= 2026]
    return "\n\n".join([
        inputs([("Asset", "FA-00130120, office chairs, quantity 100, legal entity LE01"),
                ("Category", "FURN Furniture and fittings"), ("Method", "Straight-line"),
                ("Acquisition cost", money(D("30000.00"))), ("Residual value", "0.00"),
                ("Useful life", "8 years"), ("In-service date", "2024-02-01 (period 2024-P02)"),
                ("Disposal", "PARTIAL, 40 units, disposed cost 12,000.00, disposal date "
                 "2026-09-15 (period 2026-P09)")]),
        "Expected split at the end of 2026-P09 (after the depreciation of 2026-P09):",
        split,
        "Recalculation of the retained part from 2026-P10: remaining depreciable amount %s, "
        "remaining periods to %s: %d, segment 2026-P10 to 2026-P12 %s, period amount %s."
        % (money(seg["R"]), plabel(a.planned_end), seg["M"], money(seg["S"]),
           money(seg["P"])),
        "Expected results from fiscal year 2026 (the 2026 row shows the period amount before "
        "and after the disposal):",
        table(SEG_HDR, yrs),
    ])


@example("EX-14", "Low-value asset")
def ex14():
    cases = [("FA-00140001", "OFFC", "480.00", "2026-05-12", (2026, 5)),
             ("FA-00140002", "OFFC", "500.00", "2026-05-12", (2026, 5)),
             ("FA-00140003", "OFFC", "520.00", "2026-05-12", (2026, 5)),
             ("FA-00140004", "TOOL", "480.00", "2026-05-12", (2026, 5))]
    rows = []
    for aid, cat, cost, date, yp in cases:
        a = Profile(aid, cat, cost, yp)
        rs = a.schedule()
        first = rs[0]
        in_2026 = sum((r["amount"] for r in rs if r["yp"][0] == 2026), ZERO)
        p2026_12 = next(r for r in rs if r["yp"] == (2026, 12)) if not a.low_value else rs[-1]
        rows.append([aid, f"{cat} ({'eligible' if CATEGORIES[cat][5] else 'not eligible'})",
                     money(a.cost), "Yes" if a.low_value else "No",
                     money(first["amount"]), money(in_2026), money(p2026_12["nbv"]),
                     plabel(a.planned_end),
                     "FULLY_DEPRECIATED" if a.low_value else "ACTIVE"])
    return "\n\n".join([
        "Inputs: four assets of legal entity LE01, in service on 2026-05-12 (period 2026-P05), "
        "straight-line, residual value percentage 0 %; OFFC Office equipment (5 years, "
        "eligible) and TOOL Tools and workshop equipment (4 years, not eligible).",
        "Expected results:",
        table(["Asset", "Category", "Acquisition cost", "Low-value treatment",
               "Depreciation 2026-P05", "Depreciation in 2026", "NBV at end of 2026",
               "Last period of depreciation", "Profile state after 2026-P05 run"], rows,
              ["l", "l", "r", "l", "r", "r", "r", "l", "l"]),
    ])


@example("EX-15", "Projection by fiscal year")
def ex15():
    assets = [Profile("FA-00010231", "ITHW", "12000.00", (2025, 3)),
              Profile("FA-00020417", "MACH", "10000.00", (2025, 8)),
              Profile("FA-00050302", "VEHI", "25000.00", (2025, 4))]
    years = [2027, 2028, 2029, 2030]
    out = []
    totals = {y: ZERO for y in years}
    nbv_end = ZERO
    for a in assets:
        rs = a.schedule()
        row = [a.asset_id, a.category]
        for y in years:
            v = sum((r["amount"] for r in rs if r["yp"][0] == y), ZERO)
            totals[y] += v
            row.append(money(v))
        end = [r for r in rs if r["yp"] <= (2030, 12)][-1]
        nbv_end += end["nbv"]
        row.append(money(end["nbv"]))
        out.append(row)
    out.append(["Total", ""] + [money(totals[y]) for y in years] + [money(nbv_end)])
    return "\n\n".join([
        "Inputs: projection requested after the run of 2026-P12 for the assets of EX-01, "
        "EX-02 and EX-03, no pending changes, horizon four fiscal years.",
        "Expected results:",
        table(["Asset", "Category"] + [f"FY{y}" for y in years] + ["NBV at end of FY2030"],
              out, ["l", "l", "r", "r", "r", "r", "r"]),
    ])


# --------------------------------------------------------------------------------------------
def render():
    blocks = []
    for code, title, fn in sorted(EXAMPLES):
        blocks.append((code, title, fn()))
    return blocks


def main(argv):
    blocks = render()
    if len(argv) >= 3 and argv[1] == "--check":
        with open(argv[2], encoding="utf-8") as f:
            spec = f.read()
        bad = 0
        for code, title, body in blocks:
            heading = f"**{code} {title}.**"
            ok_body = body in spec
            ok_head = heading in spec
            print(f"{code}: body {'OK' if ok_body else 'MISSING'}, "
                  f"heading {'OK' if ok_head else 'MISSING'}")
            bad += (not ok_body) + (not ok_head)
        print("ALL EXAMPLES MATCH" if not bad else f"{bad} MISMATCHES")
        return 1 if bad else 0
    for code, title, body in blocks:
        print(f"## {code} {title}\n\n{body}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
