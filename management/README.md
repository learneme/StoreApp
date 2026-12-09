# Management — Django

Team tasks, reminders and task-assignment groups.
Frontend: [`FrontEnd/management`](../FrontEnd/management/README.md).

## Routes and permissions

`/management/` serves the workspace. `/management/api/` exposes `me/`, `tasks/`,
`reminders/`, `groups/` and `workers/`.

- Superusers create/edit/delete tasks, manage groups and membership, and access
  staff directory and reminders.
- Staff see tasks assigned to themselves or their groups, and can mark them done.
- Staff create and manage their own reminders.
- Visitors and customer/student accounts cannot use this workspace.

On the task board, superusers open **Manage groups**, create a named group and
select its staff members, then assign a task to that group. Group name/membership
can be edited in the same panel. Groups with assigned tasks cannot be deleted
until those tasks are reassigned. Group API writes do not expose Django permission
assignment. Account provisioning and privilege administration remain in Django admin.

## Development

Use the root [setup guide](../README.md). From the repository root:

```sh
python manage.py migrate
python manage.py test management
python manage.py runserver_lan
```

`models.py` enforces one task assignment target (user or group).
`api.py` scopes visibility; `serializers.py` validates assignments/members.
Build the paired Vite app after frontend changes.
