<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Batch;
use App\Models\Enrollment;
use App\Models\Post;
use App\Models\Program;
use App\Models\Referral;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CommunityTest extends TestCase
{
    use RefreshDatabase;

    private User $ritu;

    private User $imran;

    private User $coach;

    protected function setUp(): void
    {
        parent::setUp();
        $this->ritu = User::factory()->create(['name' => 'Ritu Sharma', 'city' => 'Delhi', 'headline' => 'Runs two hospital canteens']);
        $this->imran = User::factory()->create(['name' => 'Imran Qureshi', 'city' => 'Lucknow']);
        $this->coach = User::factory()->team(Role::Admin)->create(['name' => 'Bobby Singh', 'title' => 'MD']);
    }

    private function makePost(User $as, array $body = []): array
    {
        return $this->actingAs($as)->postJson('/api/v1/community/posts', $body + ['body' => 'Won my first hospital contract today!', 'topic' => 'Wins'])->assertCreated()->json('data');
    }

    /* ───────── Feed ───────── */

    public function test_signed_out_people_cannot_read_the_feed(): void
    {
        $this->getJson('/api/v1/community/feed')->assertUnauthorized();
    }

    public function test_a_member_posts_and_everyone_sees_it_newest_first(): void
    {
        $first = $this->makePost($this->ritu);
        $second = $this->makePost($this->imran, ['body' => 'Looking for a vendor in Lucknow', 'topic' => 'Kitchen & operations']);

        $this->assertSame('Ritu Sharma', $first['author']['name']);
        $this->assertSame('Runs two hospital canteens', $first['author']['headline']);
        $this->assertTrue($first['canDelete']);

        $items = $this->actingAs($this->coach)->getJson('/api/v1/community/feed')->assertOk()->json('data.items');
        $this->assertSame([$second['id'], $first['id']], array_column($items, 'id'));
        $this->assertTrue($items[0]['canDelete']); // the team can delete anything
        $this->assertFalse($this->actingAs($this->ritu)->getJson('/api/v1/community/feed')->json('data.items.0.canDelete'));
    }

    public function test_topic_filter_and_topic_counts(): void
    {
        $this->makePost($this->ritu);
        $this->makePost($this->imran, ['topic' => 'Sales']);

        $this->actingAs($this->ritu)->getJson('/api/v1/community/feed?topic=Sales')->assertJsonCount(1, 'data.items');
        $topics = collect($this->actingAs($this->ritu)->getJson('/api/v1/community/topics')->json('data'))->pluck('posts', 'name');
        $this->assertSame(1, $topics['Wins']);
        $this->assertSame(0, $topics['Finance & costing']);
        $this->actingAs($this->ritu)->postJson('/api/v1/community/posts', ['body' => 'Hi', 'topic' => 'Not a topic'])->assertJsonValidationErrors('topic');
    }

    public function test_pinned_posts_come_first_and_only_the_team_can_pin(): void
    {
        $old = $this->makePost($this->ritu);
        $this->makePost($this->imran);
        $this->actingAs($this->ritu)->patchJson("/api/v1/community/posts/{$old['id']}/moderate", ['isPinned' => true])->assertForbidden();
        $this->actingAs($this->coach)->patchJson("/api/v1/community/posts/{$old['id']}/moderate", ['isPinned' => true])->assertOk();

        $this->actingAs($this->imran)->getJson('/api/v1/community/feed')->assertJsonPath('data.items.0.id', $old['id'])->assertJsonPath('data.items.0.isPinned', true);
    }

    public function test_news_is_for_the_team_and_has_its_own_tab(): void
    {
        $this->actingAs($this->ritu)->postJson('/api/v1/community/posts', ['body' => 'Fake news', 'kind' => 'news'])->assertForbidden();
        $this->makePost($this->coach, ['body' => 'Batch 09 opens on 1 March', 'kind' => 'news']);
        $this->makePost($this->ritu);

        $this->actingAs($this->ritu)->getJson('/api/v1/community/feed?tab=news')->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.kind', 'news');
    }

    public function test_following_tab_shows_people_i_follow_and_me(): void
    {
        $this->makePost($this->ritu);
        $this->makePost($this->imran);
        $this->makePost($this->coach);
        $this->actingAs($this->ritu)->postJson("/api/v1/network/follow/{$this->coach->id}")->assertOk();

        $names = array_column(array_column($this->actingAs($this->ritu)->getJson('/api/v1/community/feed?tab=following')->json('data.items'), 'author'), 'name');
        sort($names);
        $this->assertSame(['Bobby Singh', 'Ritu Sharma'], $names);
    }

    public function test_trending_ranks_by_likes_and_comments(): void
    {
        $quiet = $this->makePost($this->ritu);
        $busy = $this->makePost($this->imran);
        $this->actingAs($this->coach)->postJson("/api/v1/community/posts/{$busy['id']}/comments", ['body' => 'Congrats!'])->assertCreated();

        $this->actingAs($this->ritu)->getJson('/api/v1/community/feed?tab=trending')->assertJsonPath('data.items.0.id', $busy['id']);
        $this->assertNotNull($quiet['id']);
    }

    public function test_the_feed_pages_in_twenties(): void
    {
        for ($i = 0; $i < 21; $i++) {
            Post::create(['user_id' => $this->ritu->id, 'body' => "Post {$i}"]);
        }
        $this->actingAs($this->ritu)->getJson('/api/v1/community/feed')->assertJsonCount(20, 'data.items')->assertJsonPath('data.nextPage', 2);
        $this->actingAs($this->ritu)->getJson('/api/v1/community/feed?page=2')->assertJsonCount(1, 'data.items')->assertJsonPath('data.nextPage', null);
    }

    public function test_a_post_can_carry_a_photo(): void
    {
        Storage::fake('public');
        $p = $this->makePost($this->ritu, ['image' => UploadedFile::fake()->image('kitchen.jpg', 800, 600)]);
        $this->assertNotNull($p['imageUrl']);
        Storage::disk('public')->assertExists(Post::find($p['id'])->image_path);

        $this->actingAs($this->ritu)->postJson('/api/v1/community/posts', ['body' => 'pdf?', 'image' => UploadedFile::fake()->create('menu.pdf', 100, 'application/pdf')])->assertJsonValidationErrors('image');
    }

    public function test_only_the_author_or_the_team_deletes_a_post(): void
    {
        $p = $this->makePost($this->ritu);
        $this->actingAs($this->imran)->deleteJson("/api/v1/community/posts/{$p['id']}")->assertForbidden();
        $this->actingAs($this->coach)->deleteJson("/api/v1/community/posts/{$p['id']}")->assertNoContent();
        $this->assertDatabaseMissing('posts', ['id' => $p['id']]);
    }

    /* ───────── Likes, comments, polls, reports ───────── */

    public function test_likes_count_once_per_member_and_can_be_undone(): void
    {
        $p = $this->makePost($this->ritu);
        $this->actingAs($this->imran)->postJson("/api/v1/community/posts/{$p['id']}/like")->assertJsonPath('data.likes', 1);
        $this->actingAs($this->imran)->postJson("/api/v1/community/posts/{$p['id']}/like")->assertJsonPath('data.likes', 1);
        $this->actingAs($this->coach)->postJson("/api/v1/community/posts/{$p['id']}/like")->assertJsonPath('data.likes', 2);

        $this->actingAs($this->imran)->getJson('/api/v1/community/feed')->assertJsonPath('data.items.0.likedByMe', true);
        $this->actingAs($this->imran)->deleteJson("/api/v1/community/posts/{$p['id']}/like")->assertJsonPath('data.likes', 1);
        $this->actingAs($this->imran)->deleteJson("/api/v1/community/posts/{$p['id']}/like")->assertJsonPath('data.likes', 1);
    }

    public function test_comments_are_listed_oldest_first_and_counted(): void
    {
        $p = $this->makePost($this->ritu);
        $c1 = $this->actingAs($this->imran)->postJson("/api/v1/community/posts/{$p['id']}/comments", ['body' => 'Well done'])->assertCreated()->json('data');
        $this->actingAs($this->coach)->postJson("/api/v1/community/posts/{$p['id']}/comments", ['body' => 'Proud of you'])->assertCreated();

        $this->actingAs($this->ritu)->getJson("/api/v1/community/posts/{$p['id']}/comments")->assertJsonPath('data.0.body', 'Well done')->assertJsonPath('data.1.author.name', 'Bobby Singh');
        $this->actingAs($this->ritu)->getJson('/api/v1/community/feed')->assertJsonPath('data.items.0.comments', 2);

        // The post's author may remove a comment under their post; a stranger may not.
        $stranger = User::factory()->create();
        $this->actingAs($stranger)->deleteJson("/api/v1/community/comments/{$c1['id']}")->assertForbidden();
        $this->actingAs($this->ritu)->deleteJson("/api/v1/community/comments/{$c1['id']}")->assertNoContent();
        $this->assertSame(1, Post::find($p['id'])->comments_count);
    }

    public function test_polls_take_one_vote_per_member_and_show_percentages(): void
    {
        $poll = $this->makePost($this->coach, ['kind' => 'poll', 'body' => 'Which sector next?', 'topic' => null, 'options' => ['Hospitals', 'Corporate', 'Schools']]);
        [$hosp, $corp] = array_column($poll['poll']['options'], 'id');

        $this->actingAs($this->ritu)->postJson("/api/v1/community/posts/{$poll['id']}/vote", ['optionId' => $hosp])->assertOk()->assertJsonPath('data.poll.myVoteId', $hosp);
        $this->actingAs($this->imran)->postJson("/api/v1/community/posts/{$poll['id']}/vote", ['optionId' => $hosp]);
        // Changing a vote moves it instead of adding one.
        $res = $this->actingAs($this->imran)->postJson("/api/v1/community/posts/{$poll['id']}/vote", ['optionId' => $corp])->json('data.poll');
        $this->assertSame(2, $res['totalVotes']);
        $this->assertSame([50, 50, 0], array_column($res['options'], 'pct'));

        $this->actingAs($this->ritu)->getJson('/api/v1/community/feed?tab=polls')->assertJsonCount(1, 'data.items');
        $this->actingAs($this->ritu)->postJson('/api/v1/community/posts', ['kind' => 'poll', 'body' => 'One option?', 'options' => ['Only']])->assertJsonValidationErrors('options');
    }

    public function test_three_reports_hide_a_post_and_the_team_sees_them(): void
    {
        $p = $this->makePost($this->ritu);
        foreach ([$this->imran, User::factory()->create(), User::factory()->create()] as $u) {
            $this->actingAs($u)->postJson("/api/v1/community/posts/{$p['id']}/report", ['reason' => 'Spam link'])->assertOk();
        }
        $this->actingAs($this->imran)->getJson('/api/v1/community/feed')->assertJsonCount(0, 'data.items');

        $this->actingAs($this->coach)->getJson('/api/v1/admin/community/reports')->assertOk()
            ->assertJsonPath('data.0.id', $p['id'])->assertJsonPath('data.0.reports', 3)->assertJsonPath('data.0.isHidden', true);
        $this->actingAs($this->ritu)->getJson('/api/v1/admin/community/reports')->assertForbidden();

        $this->actingAs($this->coach)->patchJson("/api/v1/community/posts/{$p['id']}/moderate", ['isHidden' => false])->assertOk();
        $this->actingAs($this->imran)->getJson('/api/v1/community/feed')->assertJsonCount(1, 'data.items');
    }

    /* ───────── Network ───────── */

    public function test_follow_unfollow_and_my_network_page(): void
    {
        $this->actingAs($this->ritu)->postJson("/api/v1/network/follow/{$this->imran->id}")->assertJsonPath('data.isFollowing', true)->assertJsonPath('data.followers', 1);
        $this->actingAs($this->ritu)->postJson("/api/v1/network/follow/{$this->imran->id}")->assertJsonPath('data.followers', 1);
        $this->actingAs($this->coach)->postJson("/api/v1/network/follow/{$this->ritu->id}")->assertOk();
        $this->actingAs($this->ritu)->postJson("/api/v1/network/follow/{$this->ritu->id}")->assertUnprocessable();

        $this->actingAs($this->ritu)->getJson('/api/v1/network')->assertOk()
            ->assertJsonPath('data.followingCount', 1)
            ->assertJsonPath('data.followersCount', 1)
            ->assertJsonPath('data.following.0.name', 'Imran Qureshi')
            ->assertJsonPath('data.following.0.isFollowing', true)
            ->assertJsonPath('data.followers.0.name', 'Bobby Singh');

        $this->actingAs($this->ritu)->deleteJson("/api/v1/network/follow/{$this->imran->id}")->assertJsonPath('data.isFollowing', false);
        $this->actingAs($this->ritu)->getJson('/api/v1/network/following')->assertJsonCount(0, 'data.items');
    }

    public function test_suggestions_start_with_classmates_and_skip_people_already_followed(): void
    {
        $program = Program::create(['title' => 'Test Program', 'slug' => 'test-program', 'duration_weeks' => 16]);
        $batch = Batch::create(['program_id' => $program->id, 'name' => 'Batch T', 'start_date' => now()->toDateString(), 'end_date' => now()->addWeeks(16)->toDateString()]);
        $classmate = User::factory()->create(['name' => 'Kavita Nair']);
        Enrollment::create(['user_id' => $this->ritu->id, 'batch_id' => $batch->id, 'status' => 'active']);
        Enrollment::create(['user_id' => $classmate->id, 'batch_id' => $batch->id, 'status' => 'active']);
        $this->actingAs($this->ritu)->postJson("/api/v1/network/follow/{$this->imran->id}");

        $suggested = array_column($this->actingAs($this->ritu)->getJson('/api/v1/network')->json('data.suggestions'), 'name');
        $this->assertSame('Kavita Nair', $suggested[0]);
        $this->assertNotContains('Imran Qureshi', $suggested);
        $this->assertNotContains('Ritu Sharma', $suggested);
        $this->assertSame('Batch T', $this->actingAs($this->ritu)->getJson('/api/v1/network')->json('data.suggestions.0.batchName'));
    }

    public function test_member_search_and_profile_without_contact_details(): void
    {
        $this->makePost($this->imran);
        $this->actingAs($this->ritu)->getJson('/api/v1/network/members?q=Luck')->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.name', 'Imran Qureshi');

        $profile = $this->actingAs($this->ritu)->getJson("/api/v1/network/members/{$this->imran->id}")->assertOk()
            ->assertJsonPath('data.postsCount', 1)
            ->assertJsonCount(1, 'data.posts')
            ->json('data');
        $this->assertArrayNotHasKey('phone', $profile);
        $this->assertArrayNotHasKey('email', $profile);
    }

    public function test_a_member_edits_their_profile(): void
    {
        $this->actingAs($this->imran)->putJson('/api/v1/my/profile', ['headline' => 'Industrial canteens, 600 meals a day', 'city' => 'Kanpur', 'bio' => '  '])
            ->assertOk()
            ->assertJsonPath('data.headline', 'Industrial canteens, 600 meals a day')
            ->assertJsonPath('data.city', 'Kanpur')
            ->assertJsonPath('data.bio', null);
    }

    /* ───────── Referrals ───────── */

    public function test_refer_and_earn_from_code_to_enrolled(): void
    {
        $mine = $this->actingAs($this->ritu)->getJson('/api/v1/my/referral')->assertOk()->json('data');
        $this->assertMatchesRegularExpression('/^RITU[A-Z0-9]{4}$/', $mine['code']);
        $this->assertStringEndsWith("/register?ref={$mine['code']}", $mine['link']);
        $this->assertSame($mine['code'], $this->actingAs($this->ritu)->getJson('/api/v1/my/referral')->json('data.code')); // stable

        // A friend registers with the code (fixed dev OTP in tests).
        config(['otp.fixed_code' => '123456']);
        $this->postJson('/api/v1/auth/register/otp', ['identifier' => '9876500011', 'name' => 'Neha Gupta', 'email' => 'neha@example.com', 'ref' => $mine['code']]);
        $this->postJson('/api/v1/auth/register/verify', ['identifier' => '9876500011', 'name' => 'Neha Gupta', 'email' => 'neha@example.com', 'code' => '123456', 'ref' => strtolower($mine['code'])])->assertCreated();

        $neha = User::where('email', 'neha@example.com')->firstOrFail();
        $this->assertSame($this->ritu->id, $neha->referred_by);
        $this->actingAs($this->ritu)->getJson('/api/v1/my/referral')->assertJsonPath('data.joined', 1)->assertJsonPath('data.enrolled', 0)->assertJsonPath('data.people.0.name', 'Neha Gupta');

        // Joining a batch marks it enrolled.
        $program = Program::create(['title' => 'Test Program', 'slug' => 'test-program', 'duration_weeks' => 16]);
        $batch = Batch::create(['program_id' => $program->id, 'name' => 'Batch T', 'start_date' => now()->toDateString(), 'end_date' => now()->addWeeks(16)->toDateString()]);
        Enrollment::create(['user_id' => $neha->id, 'batch_id' => $batch->id, 'status' => 'active']);
        $this->assertSame('enrolled', Referral::where('referred_id', $neha->id)->value('status'));
        $this->actingAs($this->ritu)->getJson('/api/v1/my/referral')->assertJsonPath('data.enrolled', 1);
    }

    public function test_an_unknown_referral_code_does_not_block_sign_up(): void
    {
        config(['otp.fixed_code' => '123456']);
        $this->postJson('/api/v1/auth/register/otp', ['identifier' => '9876500012', 'name' => 'New Person', 'email' => 'new@example.com', 'ref' => 'NOPE1234']);
        $this->postJson('/api/v1/auth/register/verify', ['identifier' => '9876500012', 'name' => 'New Person', 'email' => 'new@example.com', 'code' => '123456', 'ref' => 'NOPE1234'])->assertCreated();
        $this->assertNull(User::where('email', 'new@example.com')->value('referred_by'));
    }
}
