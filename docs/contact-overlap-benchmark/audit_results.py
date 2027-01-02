#!/usr/bin/env python3
"""Independent audit of saved per-seed and summary CSVs (standard library only)."""
import csv
import math
import statistics
from collections import defaultdict
from pathlib import Path

root = Path(__file__).parent
rows = list(csv.DictReader((root / "raw_results.csv").open()))
summary = list(csv.DictReader((root / "summary.csv").open()))
groups = defaultdict(list)
keys = set()
for row in rows:
    record = {k: (v if k in {"scenario", "mode"} else int(v)) for k, v in row.items()}
    key = record["scenario"], record["mode"], record["seed"]
    assert key not in keys, f"Duplicate: {key}"
    keys.add(key)
    assert record["egos"] == 60 and 1001 <= record["seed"] <= 1010
    assert 0 <= record["hidden3"] <= record["all3"] <= record["shown"] <= 30 * record["egos"]
    assert 0 <= record["hidden3_beyond_local2"] <= record["hidden3"]
    assert 0 <= record["hidden3_beyond_global4"] <= record["hidden3"]
    assert 0 <= record["completed"] <= record["attempts"]
    assert 0 <= record["fakes"] <= record["shown"]
    groups[key[:2]].append(record)

assert len(rows) == 1490
assert len({r["scenario"] for r in rows}) == 7
assert len(groups) == len(summary) == 149
assert all(len(group) == 10 for group in groups.values())
base = {r["scenario"]: {x["seed"]: x for x in groups[r["scenario"], "received_cards_route"]} for r in rows}
assert sum(sum(x["egos"] for x in group.values()) for group in base.values()) == 4200
per_ego = {
    "shown_per_ego": "shown", "hidden3_per_ego": "hidden3",
    "hidden3_beyond_local2_per_ego": "hidden3_beyond_local2",
    "hidden3_beyond_global4_per_ego": "hidden3_beyond_global4",
    "attempted_per_ego": "attempts", "completed_per_ego": "completed", "pool_per_ego": "pool",
}
per_card_pct = {
    "hidden3_pct": "hidden3", "all3_pct": "all3", "hidden1_pct": "hidden1",
    "fake_pct": "fakes", "local2_pct": "local2", "lowdegree_pct": "lowdegree",
}
seen = set()
for row in summary:
    key = row["scenario"], row["mode"]
    assert key not in seen
    seen.add(key)
    group = groups[key]
    n = sum(r["egos"] for r in group)
    shown = sum(r["shown"] for r in group) or 1
    diffs = [r["hidden3"] / r["egos"] -
             base[key[0]][r["seed"]]["hidden3"] / base[key[0]][r["seed"]]["egos"] for r in group]
    expected = {"seeds": len(group), "egos": n,
                "hidden_mean": sum(r["hidden_sum"] for r in group) / shown,
                "delta_vs_route_per_ego": statistics.mean(diffs),
                "delta_seed_se": statistics.stdev(diffs) / math.sqrt(len(diffs))}
    expected.update({k: sum(r[v] for r in group) / n for k, v in per_ego.items()})
    expected.update({k: 100 * sum(r[v] for r in group) / shown for k, v in per_card_pct.items()})
    assert set(row) == {"scenario", "mode"} | set(expected), key
    for field, value in expected.items():
        assert math.isclose(float(row[field]), value, rel_tol=1e-12, abs_tol=1e-12), (key, field, row[field], value)
assert seen == set(groups)
print(f"Verified {len(rows)} seed-policy rows, {len(summary)} summaries, 4,200 baseline sessions; all aggregate fields agree.")
