# cv.json guide

`cv.json` is a [JSON Resume v1.0.0](https://jsonresume.org/schema/) document. The vendored copy of the schema is `schema/resume.schema.json`; `scripts/validate-cv.py` checks the file against it with no dependencies. The top level accepts only the schema's sections (`basics`, `work`, `volunteer`, `education`, `awards`, `certificates`, `publications`, `skills`, `languages`, `interests`, `references`, `projects`, `meta`). Anything else, such as services, goes in its own file.

## One extension: categorized_highlights

Each work entry may carry `categorized_highlights`, an object whose keys are role names and whose values are arrays of strings. The plain `highlights` array is still accepted and is always shown. Use the same role names across entries so the filter chips stay short.

```json
"categorized_highlights": {
  "Software Engineer": ["..."],
  "DevOps": ["..."],
  "Leadership": ["..."]
}
```


## Optional extension: education resources

An education entry may carry `resources`, an array of links shown under it on the portfolio page (not in the printable CV):

```json
"resources": [
  { "title": "Study a Master of Information Technology", "url": "https://youtu.be/8SMNwDQ84_s", "type": "Video", "credit": "CQUniversity", "poster": "assets/img/education-cqu.jpg" }
]
```

`title` and `url` are required; `type` is a short label such as Video, Article or Certificate. The first YouTube link becomes a click-to-play video that starts muted, with `poster` as its still frame and `credit` (whoever made it) in the caption; nothing loads from YouTube until the visitor presses play. Other links are listed under the entry.

## Field notes

| Section | Keep in mind |
|---|---|
| `basics` | `name`, `label`, `summary`, `url`, `location`, `profiles`. Leave `email` and `phone` out unless you want them public; the pages show them only when present. Each profile needs `network`, `username`, `url`. A `\n` in `summary` starts a new paragraph on the portfolio. The optional `facts` array holds a few short phrases, shown as tags above the summary and set in bold where the summary repeats them. |
| `work` | `name`, `position`, `startDate`, optional `endDate`, `location`, `summary`, `url`, `highlights` or `categorized_highlights`. Reverse-chronological order; the pages render in file order. |
| `education` | `institution`, `studyType`, `area`, dates, optional `score`, `courses`, `url`. The pages print `studyType, area`, so "Master" + "Information Technology" reads as "Master, Information Technology". |
| `skills` | Groups with `name` and `keywords`. |
| `projects` | `name`, `description`, optional `highlights`, `keywords`, `url`, and the optional `graph` described below. Link only to things that are public; a private repository is a dead link on a CV. |
| `certificates`, `awards`, `publications`, `languages` | Standard schema fields. Sections with no entries are hidden on the CV page. |
| `meta` | Keep `canonical` and `version` as they are; bump `lastModified` when you edit. |

Dates are `YYYY-MM-DD`, `YYYY-MM`, or `YYYY`. Never `"Present"`, never `""`.

## A complete work entry

```json
{
  "name": "Acme Payments",
  "position": "Senior Software Engineer",
  "url": "https://acme.example",
  "startDate": "2024-02",
  "location": "Melbourne, Australia (Hybrid)",
  "summary": "Payments platform serving 2 million monthly users (Go, PostgreSQL, Kubernetes).",
  "categorized_highlights": {
    "Software Engineer": [
      "Cut checkout latency 40% for all merchants by moving fraud scoring from a synchronous call to an event-driven pipeline.",
      "Led the migration of the ledger service from Python to Go, retiring 30k lines and halving on-call pages."
    ],
    "DevOps": [
      "Introduced progressive delivery with Argo Rollouts, bringing failed-release rollback from 25 minutes to under 2."
    ],
    "Leadership": [
      "Mentored two graduates through their first production launches and wrote the team's incident review template."
    ]
  }
}
```

Notice what each bullet does: outcome first, a number where one exists, the technology named once, nothing an outsider should not know.

## services.json

An array of `{ "name", "keywords": [], "description", "evidence": [{ "name", "detail" }], "graph" }`. The portfolio shows the graph, the name and the keywords on a card, and the description plus the evidence in a sheet that opens on click. Each `evidence.name` must match a `work` or `project` name in cv.json; the validator fails a service with no evidence, because a service nothing backs is just words. Use `[]` to hide the section.

## Graphs

A project or a service may carry `graph`, which the portfolio draws as an inline SVG:

```json
"graph": {
  "layers": [["Web app"], ["API"], ["PostgreSQL", "Redis"]],
  "edges": [["Web app", "API"], ["API", "PostgreSQL"], ["API", "Redis"]]
}
```

`layers` are columns from left to right; `edges` join two labels. Draw what the text of the entry already says, nothing more: a graph that shows a component the description never mentions is a claim nobody can check. Keep labels to two short words and unique within the graph. Four columns and eight nodes is about the limit before labels collide. The validator rejects an edge whose label is not in `layers`.
