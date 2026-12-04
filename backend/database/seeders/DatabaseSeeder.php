<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\User;
use App\Services\Otp\Identifier;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->seedSuperAdmin();
        $this->call(ProgramSeeder::class);
        $this->call(EventSeeder::class);

        // Every course needs a coach (the portal shows "by <coach>"). On a live database without the demo
        // team, the owner (Bobby Singh, the super admin) coaches them.
        $owner = User::where('role', Role::SuperAdmin)->orderBy('id')->first();
        if ($owner) {
            \App\Models\Program::whereNull('coach_id')->update(['coach_id' => $owner->id]);
        }

        if (config('team.seed_demo') && ! app()->isProduction()) {
            $this->call(DemoSeeder::class);
            $this->call(CommunitySeeder::class);
        }
    }

    private function seedSuperAdmin(): void
    {
        $sa = config('team.super_admin');

        if (! $sa['email'] || ! $sa['password']) {
            $this->command?->warn('SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD not set in .env, skipping the super admin.');

            return;
        }

        $phone = $sa['phone'] ? Identifier::parse($sa['phone'])?->value : null;

        User::updateOrCreate(
            ['email' => mb_strtolower($sa['email'])],
            [
                'name' => $sa['name'],
                'phone' => $phone,
                'password' => $sa['password'],
                'role' => Role::SuperAdmin,
                'is_active' => true,
                'email_verified_at' => now(),
                'phone_verified_at' => $phone ? now() : null,
            ],
        );
    }
}
