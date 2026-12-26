<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Announcement;
use App\Models\Batch;
use App\Models\ClassSession;
use App\Models\Doubt;
use App\Models\Enrollment;
use App\Models\Program;
use App\Models\PushToken;
use App\Models\ReminderPref;
use App\Models\User;
use App\Models\UserNotice;
use App\Services\CourseAccess;
use App\Services\Notices;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** The bell and phone push: who hears about what, in which language, and where a tap goes. */
class NoticesTest extends TestCase
{
    use RefreshDatabase;

    private User $student;

    private User $admin;

    private ?string $keyFile = null;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ProgramSeeder::class);
        config(['services.fcm.credentials' => null]);
        $this->student = User::factory()->create(['lang' => 'en', 'created_at' => now()->subDay()]);
        $this->admin = User::factory()->team(Role::Admin)->create();
    }

    protected function tearDown(): void
    {
        if ($this->keyFile) {
            @unlink($this->keyFile);
        }
        parent::tearDown();
    }

    private function kap(): Program
    {
        return Program::where('slug', ProgramSeeder::KAP)->firstOrFail();
    }

    private function batch(string $name = 'Batch 01'): Batch
    {
        return Batch::create(['program_id' => $this->kap()->id, 'name' => $name, 'start_date' => today(), 'end_date' => today()->addWeeks(52), 'seats' => 30, 'price' => 0, 'status' => 'running']);
    }

    private function join(User $u, Batch $b): void
    {
        Enrollment::create(['user_id' => $u->id, 'batch_id' => $b->id, 'status' => 'active', 'enrolled_at' => now()]);
    }

    /** @return list<array<string, mixed>> */
    private function bell(User $u): array
    {
        return $this->actingAs($u)->getJson('/api/v1/my/announcements')->assertOk()->json('data');
    }

    private function pushOn(): void
    {
        $opt = ['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA];
        foreach (['C:/xampp/php/extras/ssl/openssl.cnf', 'C:/xampp/apache/conf/openssl.cnf'] as $conf) { // Windows PHP needs to be told
            if (! getenv('OPENSSL_CONF') && is_file($conf)) {
                $opt['config'] = $conf;
                break;
            }
        }
        $key = openssl_pkey_new($opt);
        openssl_pkey_export($key, $pem, null, $opt);
        $this->keyFile = tempnam(sys_get_temp_dir(), 'fcm');
        file_put_contents($this->keyFile, json_encode(['project_id' => 'kap-test', 'client_email' => 'push@kap-test.iam', 'private_key' => $pem]));
        config(['services.fcm.credentials' => $this->keyFile]);
    }

    public function test_an_approved_request_reaches_the_students_bell_in_their_language(): void
    {
        $this->student->update(['lang' => 'hi']);
        $this->actingAs($this->student)->postJson('/api/v1/home/courses/'.ProgramSeeder::KAP.'/request')->assertCreated();
        $this->postJson('/api/v1/home/courses/'.ProgramSeeder::KAP.'/request')->assertOk();
        $this->assertSame(1, UserNotice::where('user_id', $this->admin->id)->where('link', 'admin-requests')->count());

        $id = $this->student->courseRequests()->value('id');
        $this->actingAs($this->admin)->patchJson("/api/v1/admin/course-requests/{$id}", ['status' => 'approved'])->assertOk();

        $rows = $this->bell($this->student);
        $this->assertCount(1, $rows);
        $this->assertSame('course:'.ProgramSeeder::KAP, $rows[0]['link']);
        $this->assertStringContainsString('खुल गया है', $rows[0]['title']);
        $this->assertSame([], $this->bell(User::factory()->create()));

        $this->travel(5)->seconds();
        $this->actingAs($this->student)->getJson('/api/v1/my/notices/unread')->assertJsonPath('data.count', 1);
        $this->postJson('/api/v1/my/notices/seen')->assertOk();
        $this->getJson('/api/v1/my/notices/unread')->assertJsonPath('data.count', 0);

        // Taking access back says so, with the team's message
        $this->actingAs($this->admin)->patchJson("/api/v1/admin/course-requests/{$id}", ['status' => 'revoked', 'reply' => 'Please call us'])->assertOk();
        $this->assertSame('Please call us', UserNotice::where('user_id', $this->student->id)->latest('id')->value('body'));
    }

    public function test_a_phone_gets_the_push_and_a_removed_app_is_forgotten(): void
    {
        $this->pushOn();
        Http::fake([
            'oauth2.googleapis.com/*' => Http::response(['access_token' => 'google-token']),
            'fcm.googleapis.com/*' => fn (Request $r) => str_contains($r->body(), 'gone')
                ? Http::response(['error' => ['details' => [['errorCode' => 'UNREGISTERED']]]], 404)
                : Http::response(['name' => 'ok']),
        ]);
        foreach (['phone', 'gone'] as $t) {
            $this->actingAs($this->student)->postJson('/api/v1/my/push-token', ['token' => str_repeat($t, 6), 'platform' => 'android'])->assertNoContent();
        }

        $access = app(CourseAccess::class);
        $row = $access->decide($access->ask($this->student, $this->kap(), null), 'approved', $this->admin);
        app(Notices::class)->courseDecided($row->load('user', 'program'));
        $this->app->terminate();

        Http::assertSent(fn (Request $r) => str_contains($r->url(), '/projects/kap-test/messages:send')
            && $r->hasHeader('Authorization', 'Bearer google-token')
            && $r['message']['token'] === str_repeat('phone', 6)
            && str_contains($r['message']['notification']['title'], 'unlocked')
            && $r['message']['android']['notification']['channel_id'] === 'kap_news'
            && str_ends_with($r['message']['android']['notification']['image'], '/push/unlocked.jpg')
            && json_decode($r['message']['data']['body'], true)['link'] === 'course:'.ProgramSeeder::KAP);
        $this->assertSame([str_repeat('phone', 6)], PushToken::pluck('token')->all());

        // The phone follows whoever signs in on it, and signing out stops the push
        $other = User::factory()->create();
        $body = ['token' => str_repeat('phone', 6), 'platform' => 'android'];
        $this->actingAs($other)->postJson('/api/v1/my/push-token', $body)->assertNoContent();
        $this->assertSame([$other->id], PushToken::pluck('user_id')->all());
        $this->actingAs($this->student)->deleteJson('/api/v1/my/push-token', $body)->assertNoContent();
        $this->assertSame(1, PushToken::count());
        $this->actingAs($other)->deleteJson('/api/v1/my/push-token', $body)->assertNoContent();
        $this->assertSame(0, PushToken::count());
    }

    public function test_a_failed_push_never_breaks_the_request(): void
    {
        $this->pushOn();
        Http::fake(['*' => Http::response('down', 500)]);
        PushToken::create(['user_id' => $this->student->id, 'token' => str_repeat('x', 30), 'platform' => 'android']);

        $this->actingAs($this->admin)->postJson('/api/v1/admin/announcements', ['title' => 'Holiday', 'body' => 'No class on Sunday'])->assertCreated();
        $this->assertSame(1, PushToken::count());
    }

    public function test_the_team_writes_a_notice_for_everyone_or_one_batch(): void
    {
        [$a, $b] = [$this->batch('Batch 01'), $this->batch('Batch 02')];
        $this->join($this->student, $a);
        $other = User::factory()->create();
        $this->join($other, $b);

        $this->actingAs($this->student)->postJson('/api/v1/admin/announcements', ['title' => 'Hello', 'body' => 'Hello all'])->assertForbidden();
        $this->actingAs(User::factory()->team(Role::Coach)->create())->postJson('/api/v1/admin/announcements', ['title' => 'Hello', 'body' => 'Hello all'])->assertForbidden();

        $this->actingAs($this->admin)->postJson('/api/v1/admin/announcements', ['title' => 'For all', 'body' => 'Hello all'])->assertCreated();
        $id = $this->postJson('/api/v1/admin/announcements', ['title' => 'For batch one', 'body' => 'Bring notes', 'batchId' => $a->id, 'pinned' => true])
            ->assertCreated()->assertJsonPath('data.batchName', 'Batch 01')->json('data.id');
        $this->getJson('/api/v1/admin/announcements')->assertJsonCount(2, 'data.items')->assertJsonPath('data.pushReady', false);

        $this->assertSame(['For batch one', 'For all'], array_column($this->bell($this->student), 'title'));
        $this->assertSame(['For all'], array_column($this->bell($other), 'title'));

        $this->actingAs($this->admin)->deleteJson("/api/v1/admin/announcements/{$id}")->assertNoContent();
        $this->assertSame(1, Announcement::count());
    }

    public function test_an_answered_question_tells_the_student_once(): void
    {
        $this->actingAs($this->student)->postJson('/api/v1/my/doubts', ['category' => 'Business', 'subject' => 'Food cost', 'body' => 'How do I work out the food cost?'])->assertCreated();
        $this->assertSame(1, UserNotice::where('user_id', $this->admin->id)->where('link', 'admin-doubts')->count());

        $id = Doubt::value('id');
        foreach (['Add up the recipe.', 'Add up the whole recipe.'] as $answer) {
            $this->actingAs($this->admin)->postJson("/api/v1/admin/doubts/{$id}/answer", ['body' => $answer])->assertOk();
        }
        $rows = $this->bell($this->student);
        $this->assertCount(1, $rows);
        $this->assertSame('doubts', $rows[0]['link']);
    }

    public function test_a_new_lesson_tells_only_the_students_who_can_open_it(): void
    {
        $access = app(CourseAccess::class);
        $access->decide($access->ask($this->student, $this->kap(), null), 'approved', $this->admin);
        $inBatch = User::factory()->create();
        $this->join($inBatch, $this->batch());
        $locked = User::factory()->create();

        $lesson = $this->kap()->lessons()->where('week', '>', 5)->where('is_preview', false)->firstOrFail();
        app(Notices::class)->lessonAdded($lesson, $this->kap());

        $this->assertSame([$this->student->id], UserNotice::pluck('user_id')->all()); // the batch is in week 1
        $this->assertSame("lesson:{$lesson->id}", $this->bell($this->student)[0]['link']);
        $this->assertSame([], $this->bell($locked));

        UserNotice::query()->delete();
        $lesson->update(['week' => 1]);
        app(Notices::class)->lessonAdded($lesson, $this->kap());
        $this->assertEqualsCanonicalizing([$this->student->id, $inBatch->id], UserNotice::pluck('user_id')->all());
    }

    public function test_live_class_news_and_reminders_go_to_the_batch_once(): void
    {
        $batch = $this->batch();
        $quiet = User::factory()->create();
        $this->join($this->student, $batch);
        $this->join($quiet, $batch);
        ReminderPref::create(['user_id' => $quiet->id, 'whatsapp' => true, 'email' => true, 'day_before' => false, 'min15' => true]);
        $titles = fn (User $u) => UserNotice::where('user_id', $u->id)->orderBy('id')->pluck('title')->all();

        $at = now()->addDays(3);
        $id = $this->actingAs($this->admin)->postJson('/api/v1/admin/sessions', ['title' => 'Kitchen layout', 'type' => 'live', 'batch_id' => $batch->id, 'starts_at' => $at->toIso8601String(), 'duration_min' => 60, 'join_url' => 'https://zoom.us/j/1'])->assertCreated()->json('data.id');
        $this->patchJson("/api/v1/admin/sessions/{$id}", ['title' => 'Kitchen layout 1'])->assertOk(); // a new title is no news
        $this->patchJson("/api/v1/admin/sessions/{$id}", ['starts_at' => $at->copy()->addHour()->toIso8601String()])->assertOk();
        $this->assertSame(['New live class', 'Class time changed'], $titles($this->student));

        UserNotice::query()->delete();
        $this->artisan('app:class-reminders');
        $this->assertSame([], $titles($this->student));

        $starts = ClassSession::findOrFail($id)->starts_at;
        $this->travelTo($starts->copy()->subHours(24)->addMinute());
        $this->artisan('app:class-reminders');
        $this->artisan('app:class-reminders');
        $this->travelTo($starts->copy()->subMinutes(14));
        $this->artisan('app:class-reminders');
        $this->artisan('app:class-reminders');
        $this->assertSame(['Your class is coming up', 'Your class starts soon'], $titles($this->student));
        $this->assertSame(['Your class starts soon'], $titles($quiet));

        UserNotice::query()->delete();
        $this->patchJson("/api/v1/admin/sessions/{$id}", ['is_cancelled' => true])->assertOk();
        $this->patchJson("/api/v1/admin/sessions/{$id}", ['recording_url' => 'https://youtu.be/abc'])->assertOk();
        $this->assertSame(['Class cancelled', 'Class recording is ready'], $titles($this->student));
    }
}
