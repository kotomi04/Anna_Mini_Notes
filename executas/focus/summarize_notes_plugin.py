"""Minimal stdio plugin for the Mini Notes Anna App."""

import json
import sys

MANIFEST = {
    "name": "summarize_notes",
    "display_name": "Mini Notes Summary Tool",
    "version": "0.1.0",
    "description": "Summarize the current Mini Notes list using simple local rules.",
    "author": "Jason",
    "tags": ["notes", "summary", "example"],
    "tools": [
        {
            "name": "summarize_notes",
            "description": "Summarize a list of notes into one short Chinese overview.",
            "parameters": [
                {
                    "name": "notes",
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "A list of note strings in their current display order.",
                    "required": True,
                }
            ],
        }
    ],
    "runtime": {"type": "uv", "min_version": "0.1.0"},
}


def _categorize(note: str) -> str:
    text = note.lower()
    if any(word in text for word in ("bug", "fix", "login", "修复", "开发", "代码")):
        return "开发"
    if any(word in text for word in ("client", "follow", "需求", "沟通", "设计", "客户")):
        return "协作"
    if any(word in text for word in ("workshop", "提纲", "内容", "idea", "想法", "总结")):
        return "内容准备"
    return "其他事项"


def _build_summary(notes: list[str]) -> str:
    cleaned = [note.strip() for note in notes if isinstance(note, str) and note.strip()]
    if not cleaned:
        return "当前没有可总结的笔记。"

    categories: dict[str, int] = {}
    for note in cleaned:
        key = _categorize(note)
        categories[key] = categories.get(key, 0) + 1

    ordered = sorted(categories.items(), key=lambda item: (-item[1], item[0]))
    labels = "、".join(name for name, _ in ordered[:3])
    first_items = "；".join(cleaned[:3])

    return (
        f"当前共有 {len(cleaned)} 条笔记，主要集中在{labels}。"
        f" 目前记录包括：{first_items}。"
    )


def invoke(method: str, args: dict) -> dict:
    # Tool methods MUST return the dispatcher contract envelope:
    #   {"success": True,  "data":  <payload-dict>}
    #   {"success": False, "error": "<reason>"}
    # Anything else surfaces to the iframe as `tool_failed`.
    if method == "summarize_notes":
        notes = args.get("notes")
        if not isinstance(notes, list):
            return {"success": False, "error": "`notes` must be an array of strings"}
        return {"success": True, "data": {"summary": _build_summary(notes)}}
    return {"success": False, "error": f"unknown method: {method}"}


def main() -> None:
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        req = json.loads(line)
        try:
            if req.get("method") == "describe":
                result = MANIFEST
            elif req.get("method") == "health":
                result = {"status": "ok"}
            elif req.get("method") == "invoke":
                result = invoke(req["params"]["tool"], req["params"].get("arguments", {}))
            else:
                raise ValueError(f"unknown rpc: {req.get('method')}")
            sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": req.get("id"), "result": result}, ensure_ascii=False) + "\n")
        except Exception as e:
            sys.stdout.write(
                json.dumps(
                    {
                        "jsonrpc": "2.0",
                        "id": req.get("id"),
                        "error": {"code": -32601, "message": str(e)},
                    }
                )
                + "\n"
            )
        sys.stdout.flush()


if __name__ == "__main__":
    main()
