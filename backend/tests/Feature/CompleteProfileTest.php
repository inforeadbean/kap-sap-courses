<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Batch;
use App\Models\Enrollment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** "Complete your profile" after the first sign-in, and what the team sees of it. */
class CompleteProfileTest extends TestCase
{
    use RefreshDatabase;

    /** A 1x1 PNG, so the test needs no GD. */
    private function png(): UploadedFile
    {
        return UploadedFile::fake()->createWithContent('me.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='));
    }

    private function details(array $over = []): array
    {
        return $over + ['name' => 'Ravi Kumar', 'phone' => '98765 43210', 'email' => 'Ravi@Example.com', 'city' => 'Lucknow', 'state' => 'Uttar Pradesh', 'lang' => 'hi'];
    }

    public function test_a_new_student_is_asked_and_the_team_is_not(): void
    {
        $google = User::factory()->create(['phone' => null, 'phone_verified_at' => null]);
        $this->actingAs($google)->getJson('/api/v1/me')->assertJsonPath('data.needsProfile', true)->assertJsonPath('data.phoneVerified', false);

        $admin = User::factory()->team(Role::Admin)->create();
        $this->actingAs($admin)->getJson('/api/v1/me')->assertJsonPath('data.needsProfile', false);
    }

    public function test_a_google_student_fills_the_details(): void
    {
        $me = User::factory()->create(['email' => 'ravi@example.com', 'phone' => null, 'phone_verified_at' => null]);

        $this->actingAs($me)->putJson('/api/v1/my/details', $this->details())
            ->assertOk()
            ->assertJsonPath('data.phone', '+919876543210')
            ->assertJsonPath('data.email', 'ravi@example.com')
            ->assertJsonPath('data.state', 'Uttar Pradesh')
            ->assertJsonPath('data.lang', 'hi')
            ->assertJsonPath('data.needsProfile', false);

        $this->assertNull($me->fresh()->phone_verified_at); // typed in, not proven
    }

    public function test_bad_values_are_refused(): void
    {
        $me = User::factory()->create(['phone' => null, 'phone_verified_at' => null, 'email_verified_at' => null]);

        $this->actingAs($me)->putJson('/api/v1/my/details', $this->details(['phone' => '12345', 'state' => 'Narnia', 'lang' => 'fr', 'city' => '']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['state', 'lang', 'city']);
        $this->actingAs($me)->putJson('/api/v1/my/details', $this->details(['phone' => '12345']))
            ->assertJsonValidationErrors(['phone']);
    }

    public function test_a_number_or_email_of_another_account_is_refused(): void
    {
        User::factory()->create(['phone' => '+919876543210', 'email' => 'taken@example.com']);
        $me = User::factory()->create(['phone' => null, 'phone_verified_at' => null, 'email' => null, 'email_verified_at' => null]);

        $this->actingAs($me)->putJson('/api/v1/my/details', $this->details())->assertJsonValidationErrors(['phone']);
        $this->actingAs($me)->putJson('/api/v1/my/details', $this->details(['phone' => '9000000001', 'email' => 'TAKEN@example.com']))->assertJsonValidationErrors(['email']);
    }

    public function test_a_proven_sign_in_can_not_be_swapped(): void
    {
        $me = User::factory()->create(['phone' => '+919876543210', 'email' => null, 'email_verified_at' => null]);

        // Same proven number: fine. A different one: refused.
        $this->actingAs($me)->putJson('/api/v1/my/details', $this->details())->assertOk();
        $this->actingAs($me)->putJson('/api/v1/my/details', $this->details(['phone' => '9000000001']))->assertJsonValidationErrors(['phone']);
        $this->assertSame('+919876543210', $me->fresh()->phone);
    }

    public function test_photo_upload_replace_and_remove(): void
    {
        Storage::fake('public');
        $me = User::factory()->create();

        $url = $this->actingAs($me)->post('/api/v1/my/photo', ['photo' => $this->png()], ['Accept' => 'application/json'])
            ->assertOk()->json('data.avatar');
        $first = $me->fresh()->avatar;
        Storage::disk('public')->assertExists($first);
        $this->assertStringContainsString('/api/v1/avatars/', $url);
        $this->get(parse_url($url, PHP_URL_PATH))->assertOk();

        $this->actingAs($me)->post('/api/v1/my/photo', ['photo' => $this->png()], ['Accept' => 'application/json'])->assertOk();
        Storage::disk('public')->assertMissing($first);

        $this->actingAs($me)->deleteJson('/api/v1/my/photo')->assertOk()->assertJsonPath('data.avatar', null);
        $this->assertNull($me->fresh()->avatar);
    }

    public function test_a_non_image_is_refused(): void
    {
        Storage::fake('public');
        $me = User::factory()->create();
        $this->actingAs($me)->post('/api/v1/my/photo', ['photo' => UploadedFile::fake()->createWithContent('x.png', '<svg onload=alert(1)>')], ['Accept' => 'application/json'])
            ->assertJsonValidationErrors(['photo']);
        $this->getJson('/api/v1/avatars/..%2F.env')->assertNotFound();
    }

    public function test_the_team_sees_signups_and_profile_fields(): void
    {
        $admin = User::factory()->team(Role::Admin)->create();
        $signup = User::factory()->create(['name' => 'New Person', 'city' => 'Pune', 'state' => 'Maharashtra', 'lang' => 'en']);
        $inBatch = User::factory()->create(['city' => 'Agra', 'state' => 'Uttar Pradesh', 'lang' => 'hi']);
        $this->seed(\Database\Seeders\ProgramSeeder::class);
        $batch = Batch::create([
            'program_id' => \App\Models\Program::where('slug', 'kitchen-auto-pilot')->value('id'), 'name' => 'Batch 01', 'start_date' => now()->subDays(7)->toDateString(),
            'end_date' => now()->addWeeks(15)->toDateString(), 'seats' => 40, 'coach_id' => $admin->id, 'price' => 150000, 'status' => 'running',
        ]);
        Enrollment::create(['user_id' => $inBatch->id, 'batch_id' => $batch->id, 'status' => 'active', 'enrolled_at' => now()]);

        $rows = $this->actingAs($admin)->getJson('/api/v1/admin/signups')->assertOk()->json('data');
        $this->assertSame([$signup->id], array_column($rows, 'id'));
        $this->assertSame('Pune', $rows[0]['city']);
        $this->assertTrue($rows[0]['profileComplete']);

        $this->actingAs($admin)->getJson('/api/v1/admin/students')->assertOk()
            ->assertJsonPath('data.0.city', 'Agra')->assertJsonPath('data.0.state', 'Uttar Pradesh')->assertJsonPath('data.0.lang', 'hi');

        $this->actingAs($signup)->getJson('/api/v1/admin/signups')->assertForbidden();
    }

    public function test_the_team_can_put_a_signup_into_a_batch(): void
    {
        $this->seed(\Database\Seeders\ProgramSeeder::class);
        $admin = User::factory()->team(Role::Admin)->create();
        $coach = User::factory()->team(Role::Coach)->create();
        $signup = User::factory()->create(['name' => 'New Person']);
        $batch = Batch::create([
            'program_id' => \App\Models\Program::where('slug', 'kitchen-auto-pilot')->value('id'), 'name' => 'Batch 09', 'start_date' => now()->addDays(7)->toDateString(),
            'end_date' => now()->addWeeks(17)->toDateString(), 'seats' => 40, 'coach_id' => $admin->id, 'price' => 150000, 'status' => 'upcoming',
        ]);
        $body = ['batchName' => 'Batch 09', 'status' => 'active', 'total' => 150000];

        $this->actingAs($coach)->postJson("/api/v1/admin/signups/{$signup->id}/enroll", $body)->assertForbidden();
        $this->actingAs($admin)->postJson("/api/v1/admin/signups/{$signup->id}/enroll", ['batchName' => 'Nope'] + $body)->assertJsonValidationErrors(['batchName']);

        $this->actingAs($admin)->postJson("/api/v1/admin/signups/{$signup->id}/enroll", $body)
            ->assertCreated()->assertJsonPath('data.batchName', 'Batch 09')->assertJsonPath('data.name', 'New Person');
        $this->assertSame($batch->id, Enrollment::where('user_id', $signup->id)->value('batch_id'));
        $this->actingAs($admin)->getJson('/api/v1/admin/signups')->assertJsonCount(0, 'data');

        // A second time is refused (they are in a batch now)
        $this->actingAs($admin)->postJson("/api/v1/admin/signups/{$signup->id}/enroll", $body)->assertUnprocessable();
    }
}
