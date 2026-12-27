<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settings', function (Blueprint $table) {
            $table->comment('one row, or none before the first change');
            $table->id();
            $table->string('name', 40)->comment('of the gym');
            // In the database, so that backups contain it.
            $table->mediumText('logo')->nullable()->comment('the image file in base64');
            $table->string('logo_type', 20)->nullable()->comment('such as image/png');
            $table->char('logo_hash', 12)->nullable()->comment('changes with the logo, so browsers load the new one');
            $table->datetimes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('settings');
    }
};
