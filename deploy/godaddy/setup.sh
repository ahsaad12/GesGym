#!/bin/bash
# Prepares GesGym on the server, the first time and after every update:
#   bash ~/gesgym/setup.sh
set -euo pipefail
cd "$(dirname "$0")"
umask 077

stop() { echo; echo "STOPPED: $1" >&2; exit 1; }

# The packages need PHP 8.4.1. Servers keep several versions, often not the newest as "php".
PHP=${PHP:-}
for candidate in "$PHP" php \
    /opt/cpanel/ea-php84/root/usr/bin/php /opt/cpanel/ea-php85/root/usr/bin/php \
    /opt/alt/php84/usr/bin/php /opt/alt/php85/usr/bin/php /usr/local/bin/php; do
    path=$(command -v "$candidate" 2>/dev/null) || continue
    if "$path" -r 'exit(PHP_VERSION_ID >= 80401 && PHP_SAPI === "cli" ? 0 : 1);' 2>/dev/null; then
        PHP=$path
        found=1
        break
    fi
done
[ "${found:-}" ] || stop "PHP 8.4 was not found. Choose PHP 8.4 in the hosting settings, then try again."
echo "PHP: $PHP"

missing=$("$PHP" -r 'echo implode(", ", array_filter(["ctype", "dom", "fileinfo", "filter", "hash", "intl", "mbstring", "openssl", "pdo_mysql", "session", "tokenizer", "xml", "zlib"], fn ($name) => ! extension_loaded($name)));')
[ -z "$missing" ] || stop "Turn on these PHP extensions in cPanel (Select PHP Version): $missing"

# Web servers refuse to run files that others can change.
chmod -R go-w .

# Settings from before an update may not fit the new version.
rm -f bootstrap/cache/config.php bootstrap/cache/routes-*.php bootstrap/cache/events.php

if [ ! -f .env ]; then
    echo
    echo "Create the database in cPanel first (Manage My Databases)."
    read -rp "Address of the site, such as gym.example.com: " site
    read -rp "Database name: " db_name
    read -rp "Database user: " db_user
    read -rsp "Database password (it stays invisible): " db_password; echo
    read -rp "Database server [localhost]: " db_host

    site=${site#http://}; site=${site#https://}; site=${site%%/*}; site=${site#www.}
    site=${site,,}
    [[ $site =~ ^[a-z0-9.-]+(:[0-9]+)?$ ]] || stop "\"$site\" is not an address."
    [[ $db_password != *\'* ]] || stop "Choose a database password without the character '."
    mysqldump=$(command -v mysqldump || command -v mariadb-dump || true)

    cat > .env.new <<SETTINGS
APP_NAME=GesGym
APP_ENV=production
APP_DEBUG=false
APP_URL=https://$site
APP_KEY=
APP_TIMEZONE=Asia/Beirut

LOG_CHANNEL=stack
LOG_STACK=daily
LOG_LEVEL=warning

DB_CONNECTION=mysql
DB_HOST='${db_host:-localhost}'
DB_PORT=3306
DB_DATABASE='$db_name'
DB_USERNAME='$db_user'
DB_PASSWORD='$db_password'

SESSION_DRIVER=database
SESSION_LIFETIME=480
SESSION_SECURE_COOKIE=true
SANCTUM_STATEFUL_DOMAINS=$site,www.$site

CACHE_STORE=database

BACKUP_DIR=
MYSQL_BIN=$(dirname "${mysqldump:-/usr/bin/mysqldump}")
SETTINGS
    mv .env.new .env
    "$PHP" artisan key:generate --force
    new=1
fi

# Only a connection that works keeps the answers.
if ! "$PHP" artisan migrate --force; then
    [ "${new:-}" ] && rm -f .env
    stop "The database did not work. Read the message above, then run this again."
fi
"$PHP" artisan optimize

if [ "$("$PHP" -r '
    require "vendor/autoload.php";
    $app = require "bootstrap/app.php";
    $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
    echo App\Models\User::where("role", App\Models\User::ADMIN)->exists() ? "yes" : "no";
')" = no ]; then
    echo
    echo "Now your own login, as the first admin."
    until
        read -rp "Your name: " name
        read -rp "Your email: " email
        "$PHP" artisan gym:create-user "$name" "$email"
    do echo "Please try again."; done
fi

echo
echo "READY: $(sed -n 's/^APP_URL=//p' .env)"
echo "For daily backups, add this command in cPanel > Cron Jobs, once per day:"
echo "$PHP $PWD/artisan gym:backup >/dev/null"
