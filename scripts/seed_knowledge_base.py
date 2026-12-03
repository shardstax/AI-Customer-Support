from pathlib import Path

from app import db

KNOWLEDGE_BASE = Path(__file__).resolve().parents[1] / "knowledge_base"


def parse(path: Path) -> list[tuple[str, str, str]]:
    entries = []
    for block in path.read_text(encoding="utf-8").split("\n## ")[1:]:
        title, _, content = block.partition("\n")
        entries.append((path.stem, title.strip(), content.strip()))
    return entries


def main() -> None:
    with db.connect() as conn, conn.transaction(), conn.cursor() as cursor:
        for path in sorted(KNOWLEDGE_BASE.glob("*.md")):
            rows = parse(path)
            cursor.executemany(
                """
                insert into knowledge_base (section, title, content) values (%s, %s, %s)
                on conflict (section, title) do update
                set content = excluded.content, updated_at = now()
                """,
                rows,
            )
            print(f"{path.stem}: {len(rows)} entries")


if __name__ == "__main__":
    main()
