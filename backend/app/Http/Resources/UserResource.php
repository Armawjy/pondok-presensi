<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin \App\Models\User
 */
class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $roles = $this->getRoleNames()->values();
        $primaryRole = $this->primaryRole();

        return [
            'id' => $this->id,
            'name' => $this->name,
            'username' => $this->username,
            'email' => $this->email,
            'avatar_url' => $this->avatar
                ? '/api/v1/media/users/'.$this->id.'/avatar?v='.($this->updated_at?->timestamp ?? 0)
                : null,
            'has_avatar' => ! empty($this->avatar),
            'is_active' => (bool) $this->is_active,
            'role' => $primaryRole,
            'roles' => $roles,
            'permissions' => $this->getAllPermissions()->pluck('name')->values(),
            'redirect_to' => $this->dashboardPath(),
            'last_login_at' => $this->last_login_at?->toIso8601String(),
        ];
    }
}
