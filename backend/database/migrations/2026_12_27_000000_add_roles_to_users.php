<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // The role with the fewest rights, in case one is ever left out.
            $table->string('role', 20)->default('client')->change();
            $table->foreignId('member_id')->nullable()->unique()->after('role')
                ->comment('whose membership a client sees')->constrained()->cascadeOnDelete();
            $table->boolean('is_active')->default(true)->after('member_id');
            $table->boolean('must_change_password')->default(false)->after('is_active');
        });

        // Payments keep the name of who recorded them. Such a user can be blocked, not deleted.
        Schema::table('payments', function (Blueprint $table) {
            $table->dropForeign(['recorded_by']);
            $table->foreign('recorded_by')->references('id')->on('users')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropForeign(['recorded_by']);
            $table->foreign('recorded_by')->references('id')->on('users')->nullOnDelete();
        });
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('member_id');
            $table->dropColumn(['is_active', 'must_change_password']);
            $table->string('role', 20)->default('admin')->change();
        });
    }
};
