# Formations — Django

Owns the public training catalogue and school operations: categories, tags,
programs, seasons, students, applications, payments, attendance and teachers.
The React client lives in [`FrontEnd/formations`](../FrontEnd/formations/README.md).

## Routes and access

- `/formations/`: public catalogue with category/tag filtering and student accounts.
- `/formations/?workspace=1`: staff workspace.
- `/formations/api/`: DRF router; catalogue, categories, tags and published programs
  are publicly readable. Writes and school operations require staff/superuser access.
- Students access their own applications, wishlist and payment/attendance records.
- `/formations/api/teachers/`: staff-only teacher CRUD.
- `/formations/api/teachers/hours/?teacher=1&from=2026-01-01&to=2026-12-31`:
  staff-only report. Dates are inclusive; every filter is optional.

## Staff workflows

1. In **Catalogue → Categories & tags**, create, rename or delete taxonomy.
   Slugs are generated when omitted; renaming keeps existing URLs.
2. In **Teachers & hours → Teacher directory**, add teachers and contact details.
   Teachers are directory records, separate from login accounts.
3. In **Catalogue → Responsible teachers**, assign a teacher to each formation.
   Public catalogue responses expose the teacher's name, not contact details.
4. Create/start a season and add class sessions. In **Attendance**, select the
   session, record its actual teacher and decimal hours, then mark it completed.
   Save this teaching record separately from student attendance/payment actions.
5. Use **Teachers & hours** to filter classes and total hours by teacher/date.
   Archived teachers retain their historical classes and report totals.

Hours belong to `ClassSession`, never to individual attendance records. Only
completed classes contribute to totals; they require a teacher and 0.01–24 hours,
and cannot be future-dated. Substitutions do not change the formation's responsible
teacher. Paginated reports return whole-filter totals, not page-only totals.
The report supports payment preparation; it does not calculate salary or record
teacher disbursements. Referenced teachers cannot be deleted; archive them instead.

## Development

Follow the root [setup guide](../README.md), then from the repository root:

```sh
python manage.py migrate
python manage.py test formations
python manage.py runserver_lan
```

Migration `0006` adds teacher and teaching-session fields. Existing sessions start
uncompleted with no assigned teacher/hours. Build the paired Vite app after UI
changes. English/French/Arabic interface copy is shared; authored catalogue text
uses its base value and optional Arabic fields.
