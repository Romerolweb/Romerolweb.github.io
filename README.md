# Sebastian Romero Laguna - Professional Resume

[![Live Site](https://img.shields.io/badge/Live-Site-purple)](https://romerolweb.github.io/)
[![Built with HTML/JS](https://img.shields.io/badge/Built%20with-HTML%2FJS-yellow)](https://developer.mozilla.org/en-US/docs/Web/HTML)

Responsive resume/portfolio website built with vanilla HTML, CSS, and JavaScript. No build step.

## 🚀 Features

- **No dependencies**: Vanilla HTML/CSS/JS with a small token-based design system (`assets/css/tokens.css`)
- **Responsive Design**: Perfect on desktop, tablet, and mobile devices
- **Data Driven**: All content is loaded from `cv.json`, a valid [JSON Resume](https://jsonresume.org/schema/) v1.0.0 file, plus `services.json`
- **Role-Based CV**: Dynamically filter resume content based on target role
- **Graphs from data**: Each project and service draws its own inline SVG graph from a small `graph` object, and the page closes on a career graph built from `work`
- **Scroll-driven motion in CSS**: A reading progress bar, sticky job cards and the languages band use `animation-timeline`; browsers without it, and visitors who prefer reduced motion, get the same content standing still
- **ATS-friendly CV**: `views/cv.html` renders a single-column, icon-free, printable CV for applicant tracking systems and OCR
- **Professional Sections**: Profile, Experience, Projects, Skills, Education, Languages, Services, Contact

## 🛠️ Technologies Used

- **Vanilla HTML/CSS/JavaScript** - no framework, no build step
- **Self-hosted fonts** - Montserrat, JetBrains Mono and Instrument Serif in `assets/fonts/` (SIL Open Font License, see `assets/fonts/LICENSES.md`); no CDN, no icon font
- **Native `<dialog>` and `<details>`** - the menu, the project and service sheets, and the foldable job highlights need no library
- **Design tokens** - colours, type scale, spacing, radii and shadows live in `assets/css/tokens.css` and are consumed by `assets/css/site.css` (portfolio) and `assets/css/cv.css` (printable CV)

## 🔁 Use It for Your Own CV

Everything you need to change lives in two JSON files. There is no build step.

1. Fork or clone this repository.
2. Replace the contents of `cv.json` with your own data. It follows the [JSON Resume v1.0.0 schema](schema/resume.schema.json) with a few optional extensions, all read by the portfolio page only except the first: `work[].categorized_highlights` (see below); `basics.facts`, short phrases shown as tags above the summary and set in bold where the summary repeats them; `projects[].graph` (see Graphs below); and `education[].resources`, a list of `{ "title", "url", "type", "credit", "poster" }` links. The first YouTube resource becomes a muted, click-to-play video with its credit as the caption. A line break (`\n`) in `basics.summary` starts a new paragraph. Leave `endDate` out for a current role.
3. Replace `services.json` with the services you offer, each with `evidence` naming the job or project in `cv.json` that backs it (the validator checks this) and an optional `graph`, or an empty array `[]` to hide the section.
4. Replace `featured.json` with one video and a few posts you want visitors to see first, or delete the file to hide them. The video sits in the hero as a portrait card; its `"poster": "assets/img/your-photo.jpg"` is the portrait, and pressing it puts LinkedIn's player in its place. The posts open on the page, in a sheet, and load from LinkedIn only then. Each shows a link to its source.
5. Update the `<title>` and the description tags in the `<head>` of `index.html` and `views/cv.html`. Everything visible on the pages (name, headline, location) is filled from `cv.json`; the `<head>` is the one place that cannot be, because search engines and link previews do not run scripts. The validator fails if the two drift apart.
6. Validate: `python3 scripts/validate-cv.py` (no dependencies).
7. Preview locally: `python3 -m http.server 8000`, then open `http://localhost:8000`.
8. Swap the icons in `assets/img/` (`favicon.svg`, `favicon.png`, `apple-touch-icon.png`) and the social card `assets/img/og.jpg`, and change the colours in `assets/css/tokens.css` if you like.
9. Replace the GoatCounter address in the `<script data-goatcounter>` tag at the end of `index.html` and `views/cv.html` with your own, or delete the tag to count nothing.
10. Push to a repository named `<your-user>.github.io` and GitHub Pages serves it. For a custom domain, edit `CNAME` and point your DNS at GitHub Pages.

When you change a CSS or JS file, bump the `?v=` number on its link in `index.html` and `views/cv.html`. GitHub Pages lets browsers keep files for ten minutes, and without the bump a returning visitor can get the new page with the old styles.

The printable CV at `views/cv.html` is deliberately plain so that applicant tracking systems and OCR tools can read it. Keep it that way: no icons, no columns, no images.

If you use Claude Code, the repository ships a skill under `.claude/skills/` that walks through these steps and checks the result.

## 🕸️ Graphs

A project or a service may carry a `graph`. The page draws it as an inline SVG, so there are no image files to keep in step with the text.

```json
"graph": {
  "layers": [["Web app"], ["API"], ["PostgreSQL", "Redis"]],
  "edges": [["Web app", "API"], ["API", "PostgreSQL"], ["API", "Redis"]]
}
```

`layers` are columns, left to right, each a list of node labels. `edges` join two labels. Keep labels short (two words at most) and unique within the graph; the validator rejects an edge that names a label the layers do not have.

## 🎯 Role-Based Resume Generation

This portfolio supports generating role-specific views of your resume by filtering the content in `cv.json`. This is useful for tailoring your CV for specific job applications (e.g., "DevOps Engineer" vs "Software Engineer").

### How to Use

Append the `?role=<role_name>` query parameter to the URL.

**Examples:**
- `https://romerolweb.github.io/?role=DevOps` (Shows DevOps highlights)
- `https://romerolweb.github.io/?role=Software Engineer` (Shows Software Engineer highlights)
- `https://romerolweb.github.io/views/cv.html?role=do` (Use alias 'do' for DevOps in the print view)

### Supported Aliases

You can use the following abbreviations in the URL:

| Role | Aliases |
|------|---------|
| **DevOps** | `do`, `devops` |
| **Software Engineer** | `se`, `sf`, `swe`, `software engineer` |
| **Leadership** | `lead`, `leadership` |
| **Data** | `da`, `data` |

### `cv.json` Structure

To support this feature, the `work` entries in `cv.json` use a `categorized_highlights` object instead of a flat `highlights` array (though the legacy `highlights` array is still supported as a fallback/addition).

```json
"work": [
  {
    "name": "Company Name",
    "position": "Role",
    "categorized_highlights": {
      "DevOps": [
        "Kubernetes cluster management...",
        "CI/CD pipeline optimization..."
      ],
      "Software Engineer": [
        "Developed REST API in Go...",
        "React frontend implementation..."
      ]
    }
  }
]
```

- **No Role Selected:** All highlights are shown. In the portfolio view, they are tagged with their category (e.g., `[DevOps]`).
- **Role Selected:** Only highlights matching the role are shown. Tags are hidden for a cleaner look.

## 📱 Sections

1. **Hero** - Introduction with animated background
2. **About** - Professional summary
3. **Experience** - Work history (filterable)
4. **Skills** - Technical expertise
5. **Education** - Academic background
6. **Services** - Professional services offered
7. **Contact** - Contact information

## 👨‍💻 About Me

Software Engineer with professional experience since 2017 across full-stack development, AI-assisted engineering, application security, and cloud infrastructure. Master of Information Technology (Cybersecurity), CQUniversity, Australia (2025). Currently a Software Developer at PRX Vault, Brisbane.

### Connect With Me

- 🌐 Portfolio: [romerolweb.github.io](https://romerolweb.github.io/)
- 💼 LinkedIn: [sebastian-romerol](https://www.linkedin.com/in/sebastian-romerol/)
- 🐙 GitHub: [Romerolweb](https://github.com/Romerolweb)
- 🏆 Torre: [Romerolweb](https://torre.co/Romerolweb)

## 📄 License

[MIT](LICENSE). Use it, change it, ship it. Replace my data with yours before you publish.

## 🙏 Credit (optional)

Attribution is not required by the licence. If you want to leave a trace, a line like this in your README is plenty:

```markdown
Built from [Romerolweb/Romerolweb.github.io](https://github.com/Romerolweb/Romerolweb.github.io) (MIT).
```
