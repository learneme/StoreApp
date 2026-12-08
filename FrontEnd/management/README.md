# Management — React + TypeScript + Vite

Task board and reminders at `/management/`, backed by
[`management`](../../management/README.md).

Staff see their own/group tasks and personal reminders. Superusers can assign,
edit and delete tasks, manage staff reminders and open **Manage groups** on the
task board. Create a group, select staff members and assign it a task without
opening Django admin. Group edits update the task form's choices immediately.
Groups referenced by tasks must have those tasks reassigned before deletion.

`src/App.tsx` controls the workspace; `components/` contains task/reminder forms
and the group editor; `lib/api.ts` uses Django sessions and CSRF.
Shared chrome and English/French/Arabic localization live in `../shared`.

## Development

Use Node.js 22+ and Django on port 8000 (root setup guide). From this directory:

```sh
npm ci
npm run dev
npm run lint
npm run build
```

Open the printed Vite URL at `/static/management/`. For integrated login, build
and open Django `/management/`. The build type-checks and writes
`management/static/management/` and `management/templates/management/index.html`.
Deploy with `collectstatic`. Backend tests: `python manage.py test management`
from the repository root.
