<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\PaymentListRequest;
use App\Http\Requests\PaymentRequest;
use App\Http\Resources\PaymentResource;
use App\Models\Payment;
use App\Models\Subscription;
use App\Services\PaymentService;
use App\Support\Csv;
use App\Support\Groups;
use App\Support\Money;
use App\Support\TextSearch;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PaymentController extends Controller
{
    /** Payments made from one date to another, both included, with the totals of all pages. */
    public function index(PaymentListRequest $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', Payment::class);

        $totals = $this->payments($request)->reorder()
            ->select('paid_currency')->selectRaw('SUM(paid_amount) AS total')
            ->groupBy('paid_currency')->pluck('total', 'paid_currency');

        return PaymentResource::collection($this->payments($request)->paginate($request->perPage()))
            ->additional([
                'totals' => ['USD' => (float) ($totals['USD'] ?? 0), 'LBP' => (float) ($totals['LBP'] ?? 0)],
                'filters' => $this->filterOptions($request),
            ]);
    }

    /** The size and total of each group, on all pages. */
    public function groups(PaymentListRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', Payment::class);

        return Groups::answer($this->payments($request), $request, [
            'amount' => ['payments.paid_currency', 'payments.paid_amount'],
        ]);
    }

    /** All payments that match the search and filters, on all pages. */
    public function export(PaymentListRequest $request): StreamedResponse
    {
        Gate::authorize('viewAny', Payment::class);

        return Csv::download('payments', [
            __('csv.date'), __('csv.member'), __('csv.plan'), __('csv.method'), __('csv.recorded_by'),
            __('csv.amount').' (USD)', __('csv.amount').' (LBP)',
        ], $this->payments($request), fn (Payment $payment) => [
            $payment->paid_on->toDateString(),
            $payment->member_name,
            $payment->plan_name,
            __("csv.methods.$payment->method"),
            $payment->recorder_name,
            ...array_map(
                fn (string $currency) => $payment->paid_currency === $currency ? (float) $payment->paid_amount : null,
                Money::CURRENCIES,
            ),
        ]);
    }

    /** Returned in full, so the app can offer a receipt. */
    public function store(PaymentRequest $request, Subscription $subscription, PaymentService $service): JsonResponse
    {
        Gate::authorize('create', Payment::class);
        $payment = $service->record($subscription, $request->validated(), $request->user());

        return (new PaymentResource(Payment::detailed()->findOrFail($payment->id)))
            ->response()->setStatusCode(201);
    }

    public function destroy(Payment $payment): Response
    {
        Gate::authorize('delete', $payment);
        $payment->delete();

        return response()->noContent();
    }

    /** @return Builder<Payment> */
    private function payments(PaymentListRequest $request): Builder
    {
        $query = Payment::detailed()
            ->whereBetween('payments.paid_on', [$request->validated('from'), $request->validated('to')]);

        TextSearch::apply($query, ['members.name', 'plans.name', 'users.name'], $request->search());
        foreach (['plan_id' => 'plans.id', 'method' => 'payments.method', 'recorded_by' => 'users.id'] as $name => $column) {
            if ($request->validated($name) !== null) {
                $query->where($column, $request->validated($name));
            }
        }

        $request->narrow($query);

        if ([$column, $direction] = $request->sort()) {
            if (in_array($column, Money::CURRENCIES, true)) {
                // Amounts are only compared within one currency. The other currency comes last.
                $query->orderByRaw('payments.paid_currency = ? DESC', [$column])->orderBy('payments.paid_amount', $direction);
            } else {
                $query->orderByRaw("$column IS NULL")->orderBy($column, $direction);
            }
        }

        return $query->latest('payments.paid_on')->latest('payments.id');
    }

    /** The plans and people that occur in the period, for the filter menus. */
    private function filterOptions(PaymentListRequest $request): array
    {
        $options = fn (string $table) => Payment::detailed()
            ->whereBetween('payments.paid_on', [$request->validated('from'), $request->validated('to')])
            ->whereNotNull("$table.id")
            ->reorder()->select(["$table.id", "$table.name"])->distinct()->orderBy("$table.name")
            ->toBase()->get();

        return ['plans' => $options('plans'), 'recorders' => $options('users')];
    }
}
