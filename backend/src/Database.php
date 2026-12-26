<?php

declare(strict_types=1);

namespace GesGym;

use PDO;
use PDOException;

final class Database
{
    public static function connect(array $config, bool $selectDatabase = true): PDO
    {
        $dsn = "mysql:host={$config['db_host']};port={$config['db_port']};charset=utf8mb4";
        if ($selectDatabase) {
            $dsn .= ";dbname={$config['db_name']}";
        }

        return new PDO($dsn, $config['db_user'], $config['db_password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }

    /** Throws a 404 unless the row exists. $table must be a trusted name. */
    public static function requireRow(PDO $db, string $table, int $id, string $label): void
    {
        $query = $db->prepare("SELECT 1 FROM $table WHERE id = ?");
        $query->execute([$id]);
        if ($query->fetchColumn() === false) {
            throw new HttpException(404, 'not_found', "$label not found.");
        }
    }

    /** Deletes a row, or throws a 409 with $inUseMessage when other rows refer to it. */
    public static function delete(PDO $db, string $table, int $id, string $label, string $inUseMessage): void
    {
        self::requireRow($db, $table, $id, $label);
        try {
            $db->prepare("DELETE FROM $table WHERE id = ?")->execute([$id]);
        } catch (PDOException $e) {
            if (($e->errorInfo[1] ?? null) === 1451) { // foreign key constraint
                throw new HttpException(409, 'in_use', $inUseMessage);
            }
            throw $e;
        }
    }
}
