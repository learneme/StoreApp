# Courses — React + TypeScript + Vite

Public `/courses/` page explaining the current learning options and linking to
formations and articles. Backend: [`courses`](../../courses/README.md).
No separate self-paced course authoring or enrollment flow is implemented.

Uses `../shared/SiteChrome.tsx`, account discovery, product styles and persistent
English/French/Arabic localization.

## Development

Install Node.js 22+, start Django on port 8000 using the root setup guide, then:

```sh
npm ci
npm run dev
npm run lint
npm run build
```

Run these commands here. Development URL: `http://127.0.0.1:5177/static/courses/`.
The build type-checks and writes `courses/static/courses/` and
`courses/templates/courses/index.html`. Use `/courses/` on Django after building,
and run `collectstatic` for deployment. Backend check: `python manage.py check`
from the repository root.
