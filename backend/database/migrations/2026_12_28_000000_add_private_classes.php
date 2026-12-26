<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('plans', function (Blueprint $table) {
            $table->unsignedSmallInteger('class_count')->nullable()->after('duration_unit')
                ->comment('private classes; null for a gym membership');
        });

        Schema::table('subscriptions', function (Blueprint $table) {
            $table->unsignedSmallInteger('class_count')->nullable()->after('ends_on')->comment('copied from the plan');
            $table->foreignId('coach_id')->nullable()->after('class_count')
                ->comment('who gives the private classes')->constrained('users')->restrictOnDelete();
        });

        Schema::create('private_classes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subscription_id')->constrained()->restrictOnDelete();
            $table->date('held_on');
            $table->foreignId('recorded_by')->constrained('users')->restrictOnDelete();
            $table->datetimes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('private_classes');
        Schema::table('subscriptions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('coach_id');
            $table->dropColumn('class_count');
        });
        Schema::table('plans', fn (Blueprint $table) => $table->dropColumn('class_count'));
    }
};
