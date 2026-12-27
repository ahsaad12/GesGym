# GesGym

A gym management app in English and Arabic, with amounts in USD and LBP.

- `frontend/` is the Angular 22 app.
- `backend/` is the Laravel 13 API. It signs users in with Sanctum cookies.

## Setup

You need Node.js 22.22.3 or newer, MySQL (the one in XAMPP is fine) and PHP 8.3 or newer. XAMPP comes
with PHP 8.2, so on this computer PHP 8.5 and Composer are in `C:\php85`, next to XAMPP. The commands
below are for PowerShell, from the project folder.

```powershell
Set-Alias php C:\php85\php.exe      # for this window only

cd backend
php C:\php85\composer.phar install
copy .env.example .env              # then set the database and BACKUP_DIR in it
php artisan key:generate
php artisan migrate
php artisan gym:create-user "Your Name" you@example.com

cd ..\frontend
npm install
```

`php artisan migrate --seed` also adds sample data to an empty database, with the logins
`demo@example.com` (admin), `coach@example.com` and `client@example.com`, all with the password
`demo12345`. Never do that on the live site.

Passwords and keys belong in `backend/.env` only. Git ignores that file.

## Development

Run each in its own terminal, or start the task **Start GesGym** in VS Code. Then open
http://localhost:4201.

```powershell
cd backend;  C:\php85\php.exe artisan serve --port=8090
cd frontend; npm start
```

Angular forwards `/api` and `/sanctum` to Laravel (`frontend/proxy.conf.json`), so the app only uses
relative addresses.

## Users and roles

`gym:create-user` adds the first admin. Admins add everyone else on the **Users** page, or with
**Create login** on a member's page.

| Role   | Sees                                                        | Changes          |
| ------ | ----------------------------------------------------------- | ---------------- |
| Admin  | everything                                                  | everything       |
| Coach  | members, their phone, email and membership dates, and their own private clients; no money, notes or birth dates | records private classes of their own clients, own password |
| Client | their own membership, private classes, payments and balance | own password     |

- New users get a first password from an admin, and must choose their own before anything else opens. The
  same happens when an admin sets a new password for someone.
- A client belongs to one member and has the same name. Deleting the member also deletes the login.
- A blocked user is signed out at once. Users who recorded payments or gave private classes can
  be blocked but not deleted.
- Admins cannot block, demote or delete themselves, so one is always left.

### Name and logo

Admins choose the name and logo of the gym on the page **Name and logo**. They replace "GesGym" and the
dumbbell in the whole app and in the WhatsApp messages. The logo is a PNG, JPG or WebP of up to 1 MB. It is
kept in the database, so backups contain it.

### Private classes

A plan with a number of private classes is a package. When it is added on a member's page, a coach is
chosen. It has its own price, payments and debt like any other subscription, but it is no gym membership:
it does not make a member active, and follow-up does not ask to renew it.

The coach finds the member under **My clients** and records each class; an admin does the same under
**Private classes**. A class must be within the dates of the package and not in the future. Only admins
delete a class or move the package to another coach.

The API enforces all of this in `app/Policies`, `EnsureAccountIsReady` and `UserRequest`. The app only
hides what a role cannot use.

## Tests

```powershell
cd frontend; npm test                               # add: -- --watch=false --browsers=ChromeHeadless
cd backend;  C:\php85\php.exe artisan test          # needs an empty database named gesgym_test
```

`npm run e2e` in `frontend` tests the whole app in Chrome, as an admin, a coach and a client would use
it. MySQL must be running. The tests start their own servers (ports 4202 and 8091) and use their own
database, `gesgym_e2e`, which they create and empty each time.

```powershell
npm run e2e                         # all tests
npm run e2e -- money                # only e2e/money.spec.ts
npm run e2e -- --ui                 # watch each step
npx playwright show-report e2e/report
```

The tests are in `frontend/e2e`. `sign-in.setup.ts` signs in once per role, and `api` in `app.ts` prepares
data. Tests run at the same time, so each uses names from `unique()`. Set `PHP` when PHP is not in
`C:\php85` or on the PATH, and `DB_PORT` for another MySQL.

GitHub runs all of these after every push (`.github/workflows/tests.yml`). The results are on the
**Actions** page of the repository. When an e2e test fails, its screenshots are in the `e2e-report` file
there.

## Structure

```
frontend/src/app/
  core/       auth, brand (name and logo), interceptors, i18n (en.ts, ar.ts) and layout
  shared/     what several features use: data-table, forms, payments, whatsapp, kilo, utils
  features/   account, dashboard, follow-up, members, membership (for clients), payments, plans,
              private-classes, reports, settings, subscriptions, users
backend/
  app/Http/Controllers/Api, Requests, Resources
  app/Models, Policies, Services
  app/Console/Commands   gym:create-user, gym:backup, gym:restore
  lang/                  English and Arabic validation messages
deploy/apache.conf       the live site on this computer
deploy/godaddy/          the live site on GoDaddy
```

### Tables

Every list uses `<app-data-table>` from `shared/data-table`. A page describes its columns with
`createDataTableColumnHelper` and turns on what it needs:

```html
<app-data-table
  [label]="t.titles.plans"
  [columns]="columns()"
  [data]="store.plans()"
  [getRowId]="planId"
  [filterColumns]="['for_sale']"
  [groupColumns]="['for_sale', 'duration']"
  [enableCards]="true"
  exportFileName="plans"
/>
```

- `amountColumn` and `mixedAmountColumn` show the total of each group, without mixing currencies.
- `[toolsFrom]="6"` hides the search, filters and groups of lists with fewer rows.
- When the API sends one page at a time, pass `[server]` with a `TableState` instead. Its filters and CSV
  export come from the API, and so do its groups: the store creates `new ServerGroups(table, api)`, and
  the page adds it to `[server]` as `groups`. The ids in `[groupColumns]` are the names that the API
  accepts in `group_by` (`groupColumns()` in the list request).

Each feature has its routes, pages, API file, store and types. Components display, stores hold the
state, and API files make the HTTP calls. Features never import from each other: what two of them need
goes to `shared/`.

## API

Answers look like `{ "data": ... }`, and lists add `meta.total`. Errors look like
`{ "message": "...", "code"?, "params"?, "errors"? }`, where `errors` (status 422) holds the messages for
each form field. Without a login the status is 401, and
without the right role 403.

| Method            | Path                               | Body or query                                               |
| ----------------- | ---------------------------------- | ----------------------------------------------------------- |
| GET               | `/sanctum/csrf-cookie`             | before the login                                            |
| POST              | `/api/login`, `/api/logout`        | `email, password`                                           |
| GET               | `/api/user`                        |                                                             |
| PUT               | `/api/user/password`               | `current_password, new_password`                            |
| GET               | `/api/members`                     | `search, membership, plan_id, without_login, sort, page, per_page` |
| POST              | `/api/members`                     | `name, phone, email?, birth_date?, notes?`                  |
| GET, PUT, DELETE  | `/api/members/{id}`                | PUT: same as POST                                           |
| POST              | `/api/members/{id}/subscriptions`  | `plan_id, starts_on`, and `coach_id` for private classes     |
| GET               | `/api/subscriptions`               | `search, status, plan_id, payment, sort, page, per_page`    |
| GET, PUT, DELETE  | `/api/subscriptions/{id}`          | PUT: `starts_on, ends_on, price`                            |
| GET, POST         | `/api/plans`                       | `name, price, currency, duration_count, duration_unit, class_count?, is_active` |
| PUT, DELETE       | `/api/plans/{id}`                  | PUT: same as POST                                           |
| GET               | `/api/payments`                    | `from, to, search, plan_id, method, recorded_by, sort, page, per_page` |
| POST              | `/api/subscriptions/{id}/payments` | `amount, currency, exchange_rate?, method, paid_on`         |
| DELETE            | `/api/payments/{id}`               |                                                             |
| GET, POST         | `/api/users`                       | GET: `search, role, sort, page, per_page`; POST: `role, name, email, password, is_active`, and `member_id` instead of `name` for a client |
| GET, PUT, DELETE  | `/api/users/{id}`                  | PUT: same as POST, `password?`                              |
| GET               | `/api/membership`                  | for clients: their own subscriptions and payments           |
| GET               | `/api/coaches`                     | who can give private classes                                |
| GET               | `/api/packages`                    | `search, state, coach_id, sort, page, per_page`; coaches get only their own |
| GET               | `/api/packages/{id}`               |                                                             |
| PUT               | `/api/packages/{id}/coach`         | `coach_id`                                                  |
| POST              | `/api/packages/{id}/classes`       | `held_on`                                                   |
| DELETE            | `/api/private-classes/{id}`        |                                                             |
| GET               | `/api/follow-up`                   | `days` (1 to 90)                                            |
| GET, POST         | `/api/settings`                    | the name and logo, without a login; POST as a form with `name, logo?, remove_logo?` for admins |
| GET               | `/api/settings/logo`               | the image                                                   |
| GET               | `/api/dashboard`                   |                                                             |
| GET               | `/api/reports/daily`               | `date`                                                      |

`sort=name` sorts upwards and `sort=-name` downwards. Dates are `YYYY-MM-DD`.

Members, subscriptions, packages, payments and users also have `/groups` and `/export`, with the same
search and filters as the list. Coaches cannot export. `/groups?group_by=method` returns
`{ value, count, totals }` for each group on all pages. `within[method]=cash` leaves only what is in that
group, in the list and in `/groups`, and an empty value finds the records without one.

| List          | `group_by`                                          | `totals`       |
| ------------- | --------------------------------------------------- | -------------- |
| members       | `membership`, `plans`, `ends_on` (month)            |                |
| subscriptions | `plan_name`, `status`, `starts_on`, `ends_on` (months) | `price`, `due` |
| packages      | `coach`, `plan_name`, `ends_on` (month)             |                |
| payments      | `method`, `plan_name`, `recorded_by`, `paid_on` (month) | `amount`       |
| users         | `role`, `access`                                    |                |

- A payment can never be larger than the debt. It may use the other currency: send `exchange_rate` in LBP
  per USD. Totals never mix the two currencies.
- The price of a subscription can change, but never below what was paid. The dates of a package always
  include the classes already given.
- Records with history cannot be deleted (409): members with subscriptions, plans in use and
  subscriptions with payments or classes, and users who recorded something or have private clients.

## Backups

Set `BACKUP_DIR` in `backend/.env` to a USB drive or a synced folder: a copy on the same disk is lost with
it. Then run this once, from the project folder:

```powershell
powershell -ExecutionPolicy Bypass -File backend\bin\schedule-backup.ps1
```

It saves the database every hour while you are signed in to Windows and MySQL is running. There is one
file per day, and the newest 90 are kept. The dashboard warns when the last one is more than 3 days old.
The files hold members' names and phone numbers, so keep them private.

```powershell
cd backend
C:\php85\php.exe artisan gym:backup                                             # right away
C:\php85\php.exe artisan gym:restore D:/GesGym-backups/gesgym-2026-12-31.sql.gz
```

Restoring asks first, and saves the current data to a file ending in `-before-restore-<time>`. Everyone
has to sign in again afterwards. After restoring a file from an older version of the app, run
`C:\php85\php.exe artisan migrate`.

## The live site

To put the app online at GoDaddy, see [deploy/godaddy/README.md](deploy/godaddy/README.md).

`deploy/apache.conf` serves both apps at https://localhost:8443 on this computer, with the Apache of XAMPP
and PHP 8.5. The Apache you start in the XAMPP window is not affected.

1. Update Microsoft's runtime, once. Windows asks for an administrator. Without it, Apache says that
   `VCRUNTIME140.dll` is not compatible.

   ```powershell
   winget install Microsoft.VCRedist.2015+.x64
   ```

2. In `backend/.env` set:

   ```
   APP_ENV=production
   APP_DEBUG=false
   APP_URL=https://localhost:8443
   SESSION_SECURE_COOKIE=true
   SANCTUM_STATEFUL_DOMAINS=localhost:8443
   ```

3. Make the certificate, once. Browsers warn about it, because nobody else vouches for it.

   ```powershell
   C:\xampp\apache\bin\openssl.exe req -x509 -newkey rsa:2048 -nodes -days 825 -config C:\xampp\apache\conf\openssl.cnf -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost" -keyout deploy\run\server.key -out deploy\run\server.crt
   ```

4. Build and start, also after every update of the code:

   ```powershell
   cd backend
   C:\php85\php.exe C:\php85\composer.phar install --no-dev --optimize-autoloader
   C:\php85\php.exe artisan migrate --force
   C:\php85\php.exe artisan optimize        # run it again after changing .env
   cd ..\frontend; npm ci; npm run build; cd ..
   C:\xampp\apache\bin\httpd.exe -f D:/ali/Old/angular/GesGym/deploy/apache.conf
   ```

For development afterwards, set `.env` back, then run `composer install` and `artisan optimize:clear`.

To let other devices in, use a real domain with a certificate they trust, and change `ADDRESS` and the
certificate in `deploy/apache.conf` and the addresses in `backend/.env`.
