"""Run python3 export_web.py after updating hoge.db. Publish docs/ only."""
import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent

def export(db):
    editions = {}
    rows = db.execute("""
        SELECT f.year, f.round_stage, f.performance_order, c.combi_id,
               c.combi_name, c.agency, CAST(strftime('%Y', c.formation_date) AS INTEGER),
               f.total_score, j.judge_name, s.score
        FROM final_performances f JOIN combis c USING(combi_id)
        JOIN judge_scores s USING(performance_id) JOIN judges j USING(judge_id)
        ORDER BY f.year DESC, f.round_stage, f.performance_order, s.id
    """)
    for year, stage, order, cid, name, agency, formation_year, total, judge, score in rows:
        event = editions.setdefault(year, {"judges": [], "first": {}, "final": {}})
        if judge not in event["judges"]:
            event["judges"].append(judge)
        group = event[{"1st": "first", "Final": "final"}[stage]]
        item = group.setdefault(order, dict(id=cid, name=name, agency=agency.removeprefix("プロ（").removesuffix("）"),
                                            order=order, total=total, scores={}))
        if formation_year:
            item["formationYear"] = formation_year
        if item["id"] != cid or judge in item["scores"]:
            raise ValueError((year, stage, order, judge))
        item["scores"][judge] = score
    count = 0
    for year, event in editions.items():
        for stage in ("first", "final"):
            items = list(event[stage].values())
            if not items:
                raise ValueError((year, stage))
            event[stage] = items
            for item in items:
                count += 1
                item["scores"] = [item["scores"][j] for j in event["judges"]]
                diff = item["total"] - sum(item["scores"])
                if year == 2001 and stage == "first":
                    item["audience"] = diff
                elif diff:
                    raise ValueError((year, item["name"], diff))
        for votes in zip(*(c["scores"] for c in event["final"])):
            if sum(votes) != 1:
                raise ValueError((year, votes))
    if count != db.execute("SELECT count(*) FROM final_performances").fetchone()[0]:
        raise ValueError("Unmatched performance")
    return editions

if __name__ == "__main__":
    with sqlite3.connect((ROOT / "hoge.db").as_uri() + "?mode=ro", uri=True) as db:
        data = export(db)
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    (ROOT / "docs" / "data.js").write_text("const editions = " + payload + ";\n", encoding="utf8")
