<?php

declare(strict_types=1);

namespace GesGym;

use Closure;
use PDO;

final class AuthController
{
    private const MAX_FAILURES = 5;
    private const LOCKOUT_MINUTES = 15;

    /** @param Closure(): PDO $connect */
    public function __construct(
        private readonly Closure $connect,
        private readonly Session $session,
    ) {
    }

    /** Who is signed in. `user` is null for a visitor, which is not an error. */
    public function session(): Response
    {
        return Response::ok(['user' => $this->currentUser()]);
    }

    public function requireUser(): void
    {
        if ($this->currentUser() === null) {
            throw new HttpException(401, 'sign_in_required', 'Please sign in.');
        }
    }

    public function login(Request $request): Response
    {
        [$email, $password] = $this->credentials($request->json());
        $db = ($this->connect)();

        $this->assertNotLockedOut($db, $email, $request->ip);

        $query = $db->prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?');
        $query->execute([$email]);
        $user = $query->fetch();

        // Hash even when the email is unknown, so response time does not reveal it.
        $valid = $user
            ? password_verify($password, $user['password_hash'])
            : password_hash($password, PASSWORD_DEFAULT) === '';
        $this->recordAttempt($db, $email, $request->ip, $valid);
        if (!$valid) {
            throw new HttpException(401, 'invalid_credentials', 'Incorrect email or password.');
        }

        $this->session->signIn($user['id'], self::stamp($user['password_hash']));
        unset($user['password_hash']);

        return Response::ok(['user' => $user]);
    }

    public function logout(): Response
    {
        $this->session->signOut();

        return Response::ok(['user' => null]);
    }

    /** Signs out every other browser of this user. */
    public function changePassword(Request $request): Response
    {
        $input = $request->json();
        $current = $input['current_password'] ?? null;
        $new = $input['new_password'] ?? null;
        $fields = [];
        if (!is_string($current) || $current === '' || str_contains($current, "\0")) {
            $fields['current_password'] = 'Enter your current password.';
        }
        if (!is_string($new) || !self::isAcceptablePassword($new)) {
            $fields['new_password'] = 'The password must be 8 to 72 characters long.';
        }
        if ($fields !== []) {
            throw new HttpException(422, 'invalid_input', 'Check the highlighted fields.', $fields);
        }

        // Counted like logins, so a browser left open cannot be used to guess the password.
        $user = $this->currentUser();
        $db = ($this->connect)();
        $this->assertNotLockedOut($db, $user['email'], $request->ip);
        $query = $db->prepare('SELECT password_hash FROM users WHERE id = ?');
        $query->execute([$user['id']]);
        $valid = password_verify($current, $query->fetchColumn());
        $this->recordAttempt($db, $user['email'], $request->ip, $valid);
        if (!$valid) {
            throw new HttpException(403, 'wrong_password', 'The current password is incorrect.');
        }

        $hash = password_hash($new, PASSWORD_DEFAULT);
        $db->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([$hash, $user['id']]);
        $this->session->signIn($user['id'], self::stamp($hash));

        return Response::ok(['user' => $user]);
    }

    public static function isAcceptablePassword(string $password): bool
    {
        // bcrypt ignores everything after 72 bytes and rejects NUL bytes.
        return mb_strlen($password) >= 8 && strlen($password) <= 72 && !str_contains($password, "\0");
    }

    /**
     * Read from the database each time, so that a deleted account or a changed
     * password ends its sessions at once.
     */
    private function currentUser(): ?array
    {
        $userId = $this->session->userId();
        if ($userId === null) {
            return null;
        }

        $query = ($this->connect)()->prepare('SELECT id, name, email, password_hash FROM users WHERE id = ?');
        $query->execute([$userId]);
        $user = $query->fetch();
        if (!$user || self::stamp($user['password_hash']) !== $this->session->stamp()) {
            return null;
        }
        unset($user['password_hash']);

        return $user;
    }

    /** Identifies a password in the session without storing its hash there. */
    private static function stamp(string $passwordHash): string
    {
        return hash('sha256', $passwordHash);
    }

    private function recordAttempt(PDO $db, string $email, string $ip, bool $succeeded): void
    {
        $db->prepare($succeeded
            ? 'DELETE FROM login_failures WHERE email = ? AND ip = ?'
            : 'INSERT INTO login_failures (email, ip) VALUES (?, ?)')
            ->execute([$email, $ip]);
    }

    /** @return array{string, string} */
    private function credentials(array $input): array
    {
        $email = is_string($input['email'] ?? null) ? strtolower(trim($input['email'])) : '';
        $password = is_string($input['password'] ?? null) ? $input['password'] : '';

        $fields = [];
        if (strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $fields['email'] = 'Enter a valid email address.';
        }
        // bcrypt rejects NUL bytes, which no real password contains.
        if ($password === '' || str_contains($password, "\0")) {
            $fields['password'] = 'Enter your password.';
        }
        if ($fields !== []) {
            throw new HttpException(422, 'invalid_input', 'Check the highlighted fields.', $fields);
        }

        return [$email, $password];
    }

    private function assertNotLockedOut(PDO $db, string $email, string $ip): void
    {
        $window = 'NOW() - INTERVAL ' . self::LOCKOUT_MINUTES . ' MINUTE';
        $db->exec("DELETE FROM login_failures WHERE failed_at < $window");

        $query = $db->prepare('SELECT COUNT(*) FROM login_failures WHERE email = ? AND ip = ?');
        $query->execute([$email, $ip]);

        if ($query->fetchColumn() >= self::MAX_FAILURES) {
            throw new HttpException(
                429,
                'too_many_attempts',
                'Too many failed attempts. Try again in ' . self::LOCKOUT_MINUTES . ' minutes.',
                params: ['minutes' => self::LOCKOUT_MINUTES],
            );
        }
    }
}
