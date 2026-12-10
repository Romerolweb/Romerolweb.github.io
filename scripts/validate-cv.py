#!/usr/bin/env python3
"""Validate cv.json against the vendored JSON Resume v1.0.0 schema. No dependencies.

Also checks that every service in a sibling services.json names, as evidence,
a work or project entry from cv.json, that every `graph` on a project or
service only joins labels it declares, and that the <head> of each page still
names the person in cv.json.

Usage: python3 scripts/validate-cv.py [path/to/cv.json]
"""
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TYPES = {"string": str, "number": (int, float), "integer": int, "object": dict, "array": list, "boolean": bool, "null": type(None)}


def resolve(ref, root):
    node = root
    for part in ref.lstrip("#/").split("/"):
        node = node[part]
    return node


def validate(value, schema, root, path, errors):
    if "$ref" in schema:
        schema = resolve(schema["$ref"], root)
    expected = schema.get("type")
    if expected and not isinstance(value, TYPES[expected]) or (expected == "integer" and isinstance(value, bool)):
        errors.append(f"{path}: expected {expected}, got {type(value).__name__}")
        return
    if isinstance(value, str):
        if "pattern" in schema and not re.search(schema["pattern"], value):
            errors.append(f"{path}: {value!r} does not match {schema['pattern']}")
        fmt = schema.get("format")
        if fmt == "email" and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
            errors.append(f"{path}: {value!r} is not an email address")
        if fmt == "uri" and not re.match(r"^[a-z][a-z0-9+.-]*:", value, re.I):
            errors.append(f"{path}: {value!r} is not a URI")
    if isinstance(value, dict):
        props = schema.get("properties", {})
        for key in schema.get("required", []):
            if key not in value:
                errors.append(f"{path}: missing required property {key!r}")
        for key, item in value.items():
            if key in props:
                validate(item, props[key], root, f"{path}.{key}", errors)
            elif schema.get("additionalProperties") is False:
                errors.append(f"{path}: property {key!r} is not allowed here")
    if isinstance(value, list) and "items" in schema:
        for index, item in enumerate(value):
            validate(item, schema["items"], root, f"{path}[{index}]", errors)


def check_graph(graph, where, errors):
    """A graph is {layers: [[label, ...], ...], edges: [[from, to], ...]}; every edge must join two labels."""
    if graph is None:
        return
    layers, edges = graph.get("layers"), graph.get("edges", [])
    if not isinstance(layers, list) or not all(isinstance(layer, list) and layer for layer in layers):
        errors.append(f"{where}.graph.layers: must be a list of non-empty lists of labels")
        return
    labels = [label for layer in layers for label in layer]
    if len(labels) != len(set(labels)):
        errors.append(f"{where}.graph.layers: labels must be unique")
    for edge in edges:
        if not isinstance(edge, list) or len(edge) != 2 or any(end not in labels for end in edge):
            errors.append(f"{where}.graph.edges: {edge!r} must join two labels from layers")


def main():
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "cv.json"
    schema = json.loads((ROOT / "schema" / "resume.schema.json").read_text())
    data = json.loads(target.read_text())
    errors = []
    validate(data, schema, schema, "resume", errors)
    for job in data.get("work", []):
        for role, items in job.get("categorized_highlights", {}).items():
            if not isinstance(items, list) or not all(isinstance(i, str) for i in items):
                errors.append(f"work[{job.get('name')}].categorized_highlights.{role}: must be a list of strings")
    for project in data.get("projects", []):
        check_graph(project.get("graph"), f"projects[{project.get('name')}]", errors)
    # The pages take the name and headline from cv.json at run time. The <head> cannot,
    # because crawlers and link previews do not run scripts, so it is checked here instead.
    name, label = data["basics"]["name"], html.escape(data["basics"].get("label", ""))
    for page in ("index.html", "views/cv.html"):
        page_file = target.parent / page
        if not page_file.exists():
            continue
        head = page_file.read_text().split("</head>")[0]
        title = re.search(r"<title>(.*?)</title>", head, re.S)
        if not title or not title.group(1).strip().startswith(name):
            errors.append(f"{page}: <title> must start with basics.name ({name!r})")
        description = re.search(r'<meta name="description" content="([^"]*)"', head)
        if not description or name not in description.group(1):
            errors.append(f"{page}: the meta description must mention basics.name ({name!r})")
        elif page == "index.html" and label not in description.group(1):
            errors.append(f"{page}: the meta description must carry basics.label ({label!r})")
    services_file = target.parent / "services.json"
    if services_file.exists():
        built = {entry["name"] for entry in data.get("work", []) + data.get("projects", [])}
        for service in json.loads(services_file.read_text()):
            check_graph(service.get("graph"), f"services.json[{service.get('name')}]", errors)
            evidence = service.get("evidence") or []
            if not evidence:
                errors.append(f"services.json[{service.get('name')}]: needs evidence, a work or project entry that backs it")
            for item in evidence:
                if item.get("name") not in built:
                    errors.append(f"services.json[{service.get('name')}].evidence: '{item.get('name')}' is not a work or project name in {target.name}")
    if errors:
        print(f"{target.name}: {len(errors)} problem(s)")
        print("\n".join(f"  - {e}" for e in errors))
        sys.exit(1)
    print(f"{target.name}: valid JSON Resume v1.0.0 ({len(data.get('work', []))} work entries)")


if __name__ == "__main__":
    main()
