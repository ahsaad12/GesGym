<?php

declare(strict_types=1);

namespace GesGym;

final class Config
{
    /**
     * Defaults, overridden by config/config.local.php, overridden by environment
     * variables of the same name in upper case (DB_HOST, DB_NAME, ...).
     *
     * @return array{db_host: string, db_port: int, db_name: string, db_user: string, db_password: string, session_idle_seconds: int, mysql_bin: string, backup_dir: string}
     */
    public static function load(): array
    {
        $dir = __DIR__ . '/../config';
        $config = require $dir . '/config.php';

        if (is_file($dir . '/config.local.php')) {
            $config = array_merge($config, require $dir . '/config.local.php');
        }

        foreach ($config as $key => $value) {
            $override = getenv(strtoupper($key));
            if ($override !== false) {
                $config[$key] = is_int($value) ? (int) $override : $override;
            }
        }

        return $config;
    }
}
