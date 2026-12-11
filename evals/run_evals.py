from pydantic_evals import Dataset
from pydantic_evals.evaluators import Evaluator, EvaluatorContext

from app import db
from app.ai.decide import decide
from evals.golden_emails import GOLDEN_EMAILS


class SectionMatches(Evaluator):
    def evaluate(self, ctx: EvaluatorContext) -> bool:
        return ctx.output.section == ctx.expected_output["section"]


class ActionMatches(Evaluator):
    def evaluate(self, ctx: EvaluatorContext) -> bool:
        return ctx.output.action == ctx.expected_output["action"] and (
            "proposed_action" not in ctx.expected_output
            or ctx.output.proposed_action == ctx.expected_output["proposed_action"]
        )


if __name__ == "__main__":
    with db.connect() as conn:
        if conn.execute("select 1 from knowledge_base limit 1").fetchone() is None:
            raise SystemExit("Seed the knowledge base before running the evals.")

    dataset = Dataset(
        name="golden-emails", cases=GOLDEN_EMAILS, evaluators=[SectionMatches(), ActionMatches()]
    )
    report = dataset.evaluate_sync(decide, max_concurrency=2, task_timeout=90)
    report.print()
    if report.failures or any(
        not result.value for case in report.cases for result in case.assertions.values()
    ):
        raise SystemExit(1)
