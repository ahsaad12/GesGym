<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\DailyReportRequest;
use App\Http\Resources\NewSubscriptionResource;
use App\Http\Resources\PaymentResource;
use App\Services\ReportService;
use Illuminate\Http\Resources\Json\JsonResource;

class ReportController extends Controller
{
    public function dashboard(ReportService $service): JsonResource
    {
        return new JsonResource($service->dashboard());
    }

    public function daily(DailyReportRequest $request, ReportService $service): JsonResource
    {
        $report = $service->daily($request->validated('date'));

        return new JsonResource([
            'payments' => PaymentResource::collection($report['payments']),
            'methods' => $report['methods'],
            'totals' => $report['totals'],
            'new_subscriptions' => NewSubscriptionResource::collection($report['subscriptions']),
            'new_members' => $report['members'],
        ]);
    }
}
