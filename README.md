# GesGym

Angular 19 frontend with a plain PHP 8.2 / MySQL backend. The backend has no
Composer dependencies and runs on a stock XAMPP install.

## Setup

`php` below means `C:\xampp\php\php.exe` if PHP is not on your PATH. MySQL must be running.

```bash
npm install
php backend/bin/setup-database.php
php backend/bin/create-user.php "Your Name" you@example.com
```

Run `setup-database.php` again after updating the code: it applies new
migrations and keeps your data.

The defaults are XAMPP's (`root`, no password, database `gesgym`). To change them, copy
`backend/config/config.local.example.php` to `backend/config/config.local.php`.

## Development

Run each in its own terminal, then open http://localhost:4201:

```bash
php -S 127.0.0.1:8090 -t backend/public backend/public/index.php
npm start
```

The Angular dev server forwards `/api` to PHP (`proxy.conf.json`).

## Backups

```bash
powershell -ExecutionPolicy Bypass -File backend\bin\schedule-backup.ps1
```

This saves the database every hour while you are signed in to Windows and MySQL is running. There
is one file per day, updated by each run, and the newest 90 are kept. The dashboard shows the day
of the last backup and warns when it is more than 3 days old. `php backend/bin/backup.php` makes a
backup right away and explains what is wrong if it cannot.

Set the folder with `backup_dir` in `backend/config/config.local.php`. Choose a USB drive or a
synced folder: a copy on the same disk is lost with it. The files hold members' names and phone
numbers, so keep them private.

To go back to a backup:

```bash
php backend/bin/restore-backup.php D:/GesGym-backups/gesgym-2026-12-31.sql.gz
```

It asks before replacing anything and first saves the current data to a file ending in
`-before-restore-<time>`. It also works on a new computer where the database does not exist yet.

## Tests

```bash
npm test
php backend/tests/auth_test.php
php backend/tests/gym_test.php
php backend/tests/follow_up_test.php
php backend/tests/report_test.php
php backend/tests/backup_test.php
```

Each API test file creates its own temporary database and drops it afterwards, so they can
run at the same time.

## Structure

```
src/app/core/        services, guards and models shared by all pages
src/app/core/i18n/   English and Arabic texts (en.ts, ar.ts), dates and API errors
src/app/shared/      Kilo the mascot, empty states, success messages and WhatsApp buttons
src/app/shared/data-table/  table with search, filters, groups, cards and CSV export (see payments/)
src/app/auth/        login page
src/app/account/     change password
src/app/dashboard/   figures and income charts, the first page after signing in
src/app/reports/     daily report, made for printing
src/app/layout/      header and menu around the signed-in pages
src/app/members/     member list, form and details (subscriptions, payments)
src/app/follow-up/   memberships to renew and unpaid balances, with WhatsApp reminders
src/app/plans/       subscription plans
src/app/payments/    payments of a period, and the form that records one
src/app/receipts/    receipts that open in WhatsApp (names and texts are in core/i18n)
backend/public/      web root: index.php declares the routes
backend/src/         application code
backend/database/    migrations, applied in order by setup-database.php
backend/bin/         command-line scripts
backend/storage/     sessions, and backups unless another folder is set
```

Only `backend/public` may be reachable from the web.

## API

All bodies are JSON. Errors look like `{ "error": { "code": "...", "message": "...", "fields": { }, "params": { } } }`.

| Method | Path                | Body                  | Result                          |
| ------ | ------------------- | --------------------- | ------------------------------- |
| GET    | `/api/auth/session` |                       | `{ "user": User or null }`      |
| POST   | `/api/auth/login`   | `{ email, password }` | `{ "user": User }`, 401 or 429  |
| POST   | `/api/auth/logout`  | `{}`                  | `{ "user": null }`              |
| POST   | `/api/auth/password`| `{ current_password, new_password }` | `{ "user": User }`, 403 or 429. Signs out the user's other browsers |

Everything below needs a signed-in user (401 otherwise). Writes, including DELETE, must be
sent as `application/json`. They return `{ "id": number }`. Dates are `YYYY-MM-DD`.

| Method      | Path                              | Body or query                                                 |
| ----------- | --------------------------------- | ------------------------------------------------------------- |
| GET         | `/api/members`                    | all members, with their membership                            |
| POST        | `/api/members`                    | `name, phone, email?, birth_date?, notes?`                    |
| GET         | `/api/members/{id}`               | includes subscriptions and payments                           |
| PUT, DELETE | `/api/members/{id}`               | PUT: same as POST                                             |
| POST        | `/api/members/{id}/subscriptions` | `plan_id, starts_on`                                          |
| DELETE      | `/api/subscriptions/{id}`         |                                                               |
| GET, POST   | `/api/plans`                      | `name, price, currency, duration_count, duration_unit, is_active`       |
| PUT, DELETE | `/api/plans/{id}`                 | PUT: same as POST                                             |
| GET         | `/api/payments`                   | `?from=&to=`                                                  |
| POST        | `/api/subscriptions/{id}/payments`| `amount, currency, exchange_rate?, method, paid_on`           |
| DELETE      | `/api/payments/{id}`              |                                                               |

Amounts are in `USD` or `LBP` (whole pounds). A payment may use the other currency: send
`exchange_rate` in LBP per USD, and the converted value is taken off the debt.

`GET /api/follow-up?days=7` lists memberships ending within `days` (1 to 90), those that ended
in the last 30 days without a renewal, and members with unpaid balances. Day passes are left
out of the first two.

`GET /api/dashboard` returns the figures of the first page. `GET /api/reports/daily?date=` returns
one day: payments with totals per method, new subscriptions and new members.

Records with history cannot be deleted (409): members with subscriptions, plans in use and
subscriptions with payments.

## Hosting on Apache

Run `npm run build`, then use `backend/apache-vhost.example.conf`. Use HTTPS on a public server.
