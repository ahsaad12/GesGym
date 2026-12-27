# GesGym on GoDaddy

For **Web Hosting (cPanel)**. The app does not run on the Website Builder or on Managed WordPress.

You need:

- a domain or subdomain that opens this hosting, with an SSL certificate (`https://`)
- PHP 8.4 with the extensions `intl`, `pdo_mysql`, `mbstring` and `fileinfo`
- SSH access or the Terminal of cPanel, for one command

## 1. Make the zip, on your computer

From the project folder. It takes about half a minute.

```powershell
node deploy/godaddy/build.mjs
```

This makes `deploy/run/gesgym-godaddy.zip`. It contains no passwords and no data.

## 2. Prepare the hosting, once

1. **PHP:** in the hosting settings choose PHP 8.4.
2. **SSL:** open `https://your-address`. The browser must not show a warning.
3. **Database:** in cPanel create a database and a user, and give the user all privileges on it. Keep
   the names and the password: the setup asks for them.
4. **SSH:** turn on SSH access in the hosting settings.

## 3. Upload

1. In cPanel open **File Manager** and go to your home folder, one level above `public_html`.
2. If `public_html` already has a website, save a copy of it first: this app replaces its
   `index.html`, `index.php` and `.htaccess`. Turn on "Show hidden files" to see `.htaccess`.
3. Upload the zip, select it and choose **Extract** into the home folder. You now have:

   ```
   gesgym/        the app, which visitors cannot reach
   public_html/   the pages
   ```

   When the address uses another folder, such as `public_html/gym`, move everything from
   `public_html` of the zip there, also `.htaccess`. Leave `gesgym` in the home folder.
4. Delete the zip.

## 4. Set up

Open the Terminal of cPanel, or connect with SSH, and run:

```bash
bash ~/gesgym/setup.sh
```

It asks for the address, the database and your own login, then prepares everything. Open the address and
sign in. Add the other users on the page **Users**.

For daily backups, add the command that it prints at the end in cPanel under **Cron Jobs**, once per day.
The files are in `gesgym/storage/app/backups`. Download one now and then: a copy on the same server is
lost with it.

## Updates

Make a new zip, upload and extract it over the old files, and run `bash ~/gesgym/setup.sh` again. It
keeps your settings and data, and asks nothing.

## Bring the data from this computer

Do this before anyone uses the site, because it replaces everything in its database, users too.

1. On this computer, in `backend`: `C:\php85\php.exe artisan gym:backup`. It prints the name of the file.
2. In cPanel open **phpMyAdmin**, click the database of the app, then **Import**, and choose the file.
   The `.sql.gz` file works as it is.
3. In the Terminal: `bash ~/gesgym/setup.sh`.

A backup made on GoDaddy is restored in the same way. Do not use `gym:restore` there: it deletes the
database and makes it again, and on shared hosting only cPanel should do that.

## When something is wrong

| You see | Do |
| --- | --- |
| `PHP 8.4 was not found` | Choose PHP 8.4 in the hosting settings. |
| `The folder "gesgym" is missing` | Extract the zip into the home folder, not into `public_html`. |
| Signing in fails with "page expired" | Open the address you gave to the setup, with `https://`. |
| `Server error` or an empty page | Read the newest file in `gesgym/storage/logs`. |

To answer the questions of the setup again, delete `gesgym/.env` first.
