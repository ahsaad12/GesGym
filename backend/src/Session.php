<?php

declare(strict_types=1);

namespace GesGym;

/** The signed-in user's id, kept in a PHP session behind an HttpOnly cookie. */
final class Session
{
    // Browsers share cookies between ports on localhost, so the default
    // PHPSESSID would collide with other local PHP projects.
    private const COOKIE = 'gesgym_session';

    public function __construct(private readonly int $idleSeconds)
    {
    }

    public function userId(): ?int
    {
        // Do not create a session for visitors who have none.
        if (!isset($_COOKIE[self::COOKIE])) {
            return null;
        }

        $this->start();
        if (!isset($_SESSION['user_id'])) {
            return null;
        }
        if (time() - $_SESSION['last_seen'] > $this->idleSeconds) {
            $this->signOut();
            return null;
        }
        $_SESSION['last_seen'] = time();

        return $_SESSION['user_id'];
    }

    /** Tells which password the user signed in with. Call userId() first. */
    public function stamp(): ?string
    {
        return $_SESSION['stamp'] ?? null;
    }

    public function signIn(int $userId, string $stamp): void
    {
        $this->start();
        session_regenerate_id(true); // prevents session fixation
        $_SESSION = ['user_id' => $userId, 'stamp' => $stamp, 'last_seen' => time()];
    }

    public function signOut(): void
    {
        if (!isset($_COOKIE[self::COOKIE])) {
            return;
        }

        $this->start();
        $_SESSION = [];
        session_destroy();
        setcookie(self::COOKIE, '', ['expires' => 1] + $this->cookieOptions());
    }

    private function start(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }

        session_name(self::COOKIE);
        session_set_cookie_params(['lifetime' => 0] + $this->cookieOptions());
        session_start([
            'save_path' => dirname(__DIR__) . '/storage/sessions',
            'gc_maxlifetime' => $this->idleSeconds,
            'use_strict_mode' => true,
        ]);
    }

    private function cookieOptions(): array
    {
        return [
            'path' => '/',
            'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
            'httponly' => true,
            'samesite' => 'Strict',
        ];
    }
}
