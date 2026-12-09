# Formations — React + TypeScript + Vite

Public catalogue and student area, plus the school staff workspace.
Backend: [`formations`](../../formations/README.md).

## Use

- `/formations/`: search/filter by category, tag and level with searchable
  dropdowns; view formations/programs, sign in/register and apply to a season.
- `/formations/?workspace=1`: staff navigation for applications, seasons, students,
  attendance, catalogue, programs and **Teachers & hours**.
- **Catalogue → Categories & tags**: search, create, edit and delete categories
  and tags. Formation category/tag fields use searchable multi-select menus.
- **Teachers & hours → Teacher directory**: add/edit/archive teachers.
- **Catalogue → Responsible teachers**: assign formation responsibility.
- **Attendance → Teacher & teaching hours**: record the actual teacher, decimal
  hours and completion status for a selected class. Save the teaching record
  separately from attendance.
- **Teachers & hours**: filter classes by teacher/date; totals cover all pages
  and include completed classes only. Edit teaching records from the report.

## Develop and build

Install Node.js 22+ and run Django on port 8000 using the root setup guide.
From this directory:

```sh
npm ci
npm run dev
npm run lint
npm run build
```

Open the Vite URL printed in the terminal at `/static/formations/`. For integrated
account/navigation checks, build and use Django's `/formations/`.
The build type-checks and writes `formations/static/formations/` and
`formations/templates/formations/index.html`. Deploy with `collectstatic`.

`src/App.tsx` contains the catalogue/workspace screens; `components/Teachers.tsx`
and `TaxonomyManager.tsx` hold the new directory/report controls.
`lib/api.ts` handles JWT/session/CSRF and paginated API lists.
Backend checks: `python manage.py test formations` from the repository root.

English/French/Arabic UI, persistent language selection, shared header/footer and
responsive styles come from `../shared`. Base and Arabic authored content are
preserved; changing interface language does not translate user-entered text.
