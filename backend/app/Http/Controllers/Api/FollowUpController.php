<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\FollowUpRequest;
use App\Http\Resources\EndingMembershipResource;
use App\Http\Resources\UnpaidMemberResource;
use App\Services\FollowUpService;
use Illuminate\Http\Resources\Json\JsonResource;

class FollowUpController extends Controller
{
    private const EXPIRED_DAYS = 30;

    public function __invoke(FollowUpRequest $request, FollowUpService $service): JsonResource
    {
        return new JsonResource([
            'expiring' => EndingMembershipResource::collection($service->endingBetween(0, $request->days(), 'asc')),
            'expired' => EndingMembershipResource::collection($service->endingBetween(-self::EXPIRED_DAYS, -1, 'desc')),
            'unpaid' => UnpaidMemberResource::collection($service->unpaid()),
        ]);
    }
}
