# Courses — Django

Serves `/courses/`, a public learning information page that directs users to
instructor-led formations and articles. This app has no active standalone
self-paced course catalogue, enrollment API or content-management workflow.

The page uses the same English/French/Arabic navigation and account-aware chrome
as the rest of Learn Me. Manage current learning offerings in `formations`.

## Development

Use the root [setup guide](../README.md). Run from the repository root:

```sh
python manage.py check
python manage.py runserver_lan
```

Build [`FrontEnd/courses`](../FrontEnd/courses/README.md) to update
`courses/templates/courses/index.html` and `courses/static/courses/`.
