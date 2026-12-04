"""Compare the grading model with a person.

uv run python -m evals.review export    write 20 conversations to evals/results/review.csv
uv run python -m evals.review score     compare your answers (yes or no) with the grading model's
"""

import csv
import json
import random
import sys
from pathlib import Path

from .run import RESULTS

QUESTIONS = ("matches_outcome", "follows_policy")
REVIEW = RESULTS / "review.csv"


def export(report: dict, path: Path) -> None:
    if path.exists():
        raise SystemExit(f"{path} already exists. Move or delete it first, so no grades are lost.")
    scored = [run for run in report["runs"] if run["status"] == "scored"]
    with open(path, "w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(["report", "case_id", "rep", "conversation", "what_happened", *QUESTIONS])
        for run in random.Random(0).sample(scored, min(20, len(scored))):
            turns = zip(run["messages"], run["replies"])
            conversation = "\n\n".join(f"Customer: {message}\nAgent: {reply}" for message, reply in turns)
            steps = "\n".join(f"{s['tool']} {json.dumps(s['input'])}: {json.dumps(s['result'])}" for s in run["steps"])
            writer.writerow([report["created_at"], run["case_id"], run["rep"], conversation, steps, "", ""])


def read_rows(path: Path) -> list[dict]:
    with open(path, newline="", encoding="utf-8-sig") as file:  # Excel adds a byte-order mark.
        return list(csv.DictReader(file))


def agreement(rows: list[dict], report: dict) -> tuple[int, int, list[str]]:
    """Returns answers that agree, answers compared, and where they differ."""
    if any(row["report"] != report["created_at"] for row in rows):
        raise SystemExit("These grades are for an older test run. Export the new conversations and grade those.")
    verdicts = {(run["case_id"], str(run["rep"])): run.get("verdict") for run in report["runs"]}
    agreed, total, different = 0, 0, []
    for row in rows:
        for question in QUESTIONS:
            answer = row[question].strip().lower()
            if answer not in ("yes", "no"):
                continue
            total += 1
            if (answer == "yes") == verdicts[row["case_id"], row["rep"]][question]:
                agreed += 1
            else:
                different.append(f"{row['case_id']}, run {row['rep']}: {question}")
    return agreed, total, different


def main() -> None:
    report = json.loads((RESULTS / "latest.json").read_text())
    match sys.argv[1:]:
        case ["export"]:
            export(report, REVIEW)
            print(f"Fill in yes or no in the last two columns of {REVIEW}")
        case ["score"]:
            agreed, total, different = agreement(read_rows(REVIEW), report)
            print(f"The grading model agrees with {agreed} of {total} answers.", *different, sep="\n")
        case _:
            raise SystemExit(__doc__)


if __name__ == "__main__":
    main()
