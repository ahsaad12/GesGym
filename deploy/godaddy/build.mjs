// Makes deploy/run/gesgym-godaddy.zip, to upload to GoDaddy. See deploy/godaddy/README.md.
// Run from any folder: node deploy/godaddy/build.mjs
import { execFileSync, execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const work = join(root, 'deploy/run/godaddy');
const zip = join(root, 'deploy/run/gesgym-godaddy.zip');
const app = join(work, 'gesgym');
const web = join(work, 'public_html');

// PHP is not on the PATH of every computer. Set PHP and COMPOSER to use others.
const php = process.env.PHP ?? (existsSync('C:/php85/php.exe') ? 'C:/php85/php.exe' : 'php');
const composer = process.env.COMPOSER ?? 'C:/php85/composer.phar';

console.log('1/4 Building the pages');
execSync('npm run build', { cwd: join(root, 'frontend'), stdio: 'inherit' });

console.log('2/4 Copying the app');
rmSync(work, { recursive: true, force: true });
for (const folder of [
  'bootstrap/cache',
  'storage/app',
  'storage/framework/cache/data',
  'storage/framework/sessions',
  'storage/framework/views',
  'storage/logs',
]) {
  mkdirSync(join(app, folder), { recursive: true });
  // Some programs leave empty folders out of a zip.
  writeFileSync(join(app, folder, '.gitkeep'), '');
}
// Named one by one, so that .env, logs and backups can never get in.
for (const name of ['app', 'config', 'database', 'lang', 'routes', 'artisan', 'composer.json', 'composer.lock']) {
  cpSync(join(root, 'backend', name), join(app, name), { recursive: true });
}
cpSync(join(root, 'backend/bootstrap/app.php'), join(app, 'bootstrap/app.php'));
if (existsSync(join(root, 'backend/bootstrap/providers.php'))) {
  cpSync(join(root, 'backend/bootstrap/providers.php'), join(app, 'bootstrap/providers.php'));
}
cpSync(join(root, 'frontend/dist/ges-gym/browser'), web, { recursive: true });
for (const [from, to] of [
  ['public_html/.htaccess', join(web, '.htaccess')],
  ['public_html/index.php', join(web, 'index.php')],
  ['setup.sh', join(app, 'setup.sh')],
]) {
  // Linux does not run a script with the line ends of Windows.
  writeFileSync(to, readFileSync(join(here, from), 'utf8').replaceAll('\r\n', '\n'));
}

console.log('3/4 Installing the PHP packages, without those for tests');
execFileSync(
  php,
  [composer, 'install', '--no-dev', '--optimize-autoloader', '--no-interaction', '--no-progress'],
  { cwd: app, stdio: 'inherit' },
);

console.log('4/4 Making the zip');
rmSync(zip, { force: true });
execFileSync(php, [join(here, 'zip.php'), work, zip], { stdio: 'inherit' });
rmSync(work, { recursive: true, force: true });
console.log(`Done: ${zip}`);
