<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Payment;
use App\Models\Subscription;
use App\Models\User;
use App\Support\Money;
use Illuminate\Support\Facades\DB;

class PaymentService
{
    /**
     * Records a payment, in either currency, and never more than is still owed.
     *
     * @param  array{amount: int|float, currency: string, exchange_rate?: int|null, method: string, paid_on: string}  $input
     */
    public function record(Subscription $subscription, array $input, User $user): Payment
    {
        return DB::transaction(function () use ($subscription, $input, $user) {
            // The lock makes simultaneous payments wait, so they cannot overpay together.
            $subscription = Subscription::lockForUpdate()->findOrFail($subscription->id);
            $currency = $subscription->currency;
            $paidCurrency = $input['currency'];
            $rate = $currency === $paidCurrency ? null : (int) $input['exchange_rate'];
            $paid = Money::toCents($input['amount']);
            $due = Money::toCents($subscription->price) - Money::toCents($subscription->payments()->sum('amount'));

            $dueInPaidCurrency = Money::cover($due, $currency, $paidCurrency, $rate);
            if ($paid > $dueInPaidCurrency) {
                $amount = Money::toDecimal($dueInPaidCurrency);
                throw new ApiException(422, 'overpaid', "Only $amount $paidCurrency is still due.", [
                    'amount' => (float) $amount,
                    'currency' => $paidCurrency,
                ]);
            }

            // Paying the rounded-up total settles the debt exactly, never more.
            $credited = min($due, Money::convert($paid, $paidCurrency, $currency, $rate));
            if ($credited < 1) {
                throw new ApiException(422, 'payment_too_small', 'This payment is worth less than one cent.');
            }

            return $subscription->payments()->create([
                'amount' => Money::toDecimal($credited),
                'paid_amount' => Money::toDecimal($paid),
                'paid_currency' => $paidCurrency,
                'exchange_rate' => $rate,
                'method' => $input['method'],
                'paid_on' => $input['paid_on'],
                'recorded_by' => $user->id,
            ]);
        });
    }
}
