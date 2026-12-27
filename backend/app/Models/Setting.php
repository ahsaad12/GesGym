<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\UploadedFile;

/** The name and logo of the gym. There is one row at most. */
class Setting extends Model
{
    private const ID = 1;

    protected $fillable = ['name'];

    protected $attributes = ['logo_type' => null, 'logo_hash' => null];

    /** Without the image itself, which is only read to show it. */
    public static function current(): self
    {
        return self::query()->select(['id', 'name', 'logo_type', 'logo_hash'])->find(self::ID)
            ?? (new self)->forceFill(['id' => self::ID, 'name' => config('app.name')]);
    }

    public static function logoImage(): ?string
    {
        $logo = self::query()->whereKey(self::ID)->value('logo');

        return $logo === null ? null : base64_decode($logo);
    }

    public function setLogo(?UploadedFile $file): void
    {
        $image = $file?->getContent();
        $this->forceFill([
            'logo' => $image === null ? null : base64_encode($image),
            'logo_type' => $file?->getMimeType(),
            'logo_hash' => $image === null ? null : substr(hash('sha256', $image), 0, 12),
        ]);
    }
}
