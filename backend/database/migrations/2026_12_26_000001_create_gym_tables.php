<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $currencies = ['USD', 'LBP'];

        Schema::create('members', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100)->index();
            $table->string('phone', 30);
            $table->string('email', 190)->nullable();
            $table->date('birth_date')->nullable();
            $table->string('notes', 1000)->nullable();
            $table->datetimes();
        });

        Schema::create('plans', function (Blueprint $table) use ($currencies) {
            $table->id();
            $table->string('name', 100);
            $table->decimal('price', 14, 2);
            $table->enum('currency', $currencies);
            $table->unsignedSmallInteger('duration_count');
            $table->enum('duration_unit', ['day', 'month']);
            $table->boolean('is_active')->default(true);
            $table->datetimes();
        });

        Schema::create('subscriptions', function (Blueprint $table) use ($currencies) {
            $table->id();
            $table->foreignId('member_id')->constrained()->restrictOnDelete();
            $table->foreignId('plan_id')->constrained()->restrictOnDelete();
            $table->decimal('price', 14, 2)->comment('copied from the plan');
            $table->enum('currency', $currencies);
            $table->date('starts_on');
            $table->date('ends_on')->comment('last valid day');
            $table->datetimes();
            $table->index(['member_id', 'ends_on']);
        });

        Schema::create('payments', function (Blueprint $table) use ($currencies) {
            $table->id();
            $table->foreignId('subscription_id')->constrained()->restrictOnDelete();
            $table->decimal('amount', 14, 2)->comment('taken off the debt, in the currency of the subscription');
            $table->decimal('paid_amount', 14, 2)->comment('money received');
            $table->enum('paid_currency', $currencies);
            $table->unsignedInteger('exchange_rate')->nullable()->comment('LBP per USD, when the currencies differ');
            $table->enum('method', ['cash', 'card', 'transfer']);
            $table->date('paid_on')->index();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->datetimes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
        Schema::dropIfExists('subscriptions');
        Schema::dropIfExists('plans');
        Schema::dropIfExists('members');
    }
};
