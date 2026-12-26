<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Rules\FitsBcrypt;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;

#[Signature('gym:create-user {name} {email}')]
#[Description('Create an admin. Asks for the password, so it does not end up in the shell history')]
class CreateUser extends Command
{
    public function handle(): int
    {
        $validator = Validator::make([
            'name' => trim($this->argument('name')),
            'email' => trim($this->argument('email')),
            'password' => $this->secret('Password (at least 8 characters)'),
        ], [
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email:filter', 'max:190', 'unique:users'],
            'password' => ['required', 'string', 'min:8', new FitsBcrypt],
        ]);
        if ($validator->fails()) {
            $this->error(implode("\n", $validator->errors()->all()));

            return self::FAILURE;
        }

        $user = User::create($validator->validated() + ['role' => User::ADMIN]);
        $this->info("Created $user->email.");

        return self::SUCCESS;
    }
}
