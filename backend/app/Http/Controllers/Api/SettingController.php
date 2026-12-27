<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SettingRequest;
use App\Http\Resources\SettingResource;
use App\Models\Setting;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/** The name and logo of the gym. Everyone sees them, because the login page shows them. */
class SettingController extends Controller
{
    public function show(): SettingResource
    {
        return new SettingResource(Setting::current());
    }

    /** The address changes with the logo, so browsers can keep the image. */
    public function logo(): Response
    {
        $image = Setting::logoImage();
        abort_if($image === null, 404);

        return response($image, headers: [
            'Content-Type' => Setting::current()->logo_type,
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=31536000, immutable',
        ]);
    }

    public function update(SettingRequest $request): SettingResource
    {
        $setting = Setting::current();
        Gate::authorize('update', $setting);

        $setting->fill($request->safe(['name']));
        if ($request->hasFile('logo') || $request->boolean('remove_logo')) {
            $setting->setLogo($request->file('logo'));
        }
        $setting->save();

        // Not the saved model: Laravel would answer 201 the first time.
        return new SettingResource(Setting::current());
    }
}
