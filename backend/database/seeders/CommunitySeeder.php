<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\ChatMessage;
use App\Models\Conversation;
use App\Models\Follow;
use App\Models\Post;
use App\Models\PostComment;
use App\Models\PostLike;
use App\Models\Short;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

/**
 * Local demo data for the business community: member headlines, posts in Hindi, Hinglish and English, a
 * poll, team news, comments, likes, follows, a chat and a few shorts. Runs once (skips when posts exist).
 */
class CommunitySeeder extends Seeder
{
    public function run(): void
    {
        if (Post::exists()) {
            $this->categoryPosts();

            return;
        }

        $bobby = User::where('email', 'bobby@redbean.test')->first();
        $anjali = User::where('email', 'anjali@redbean.test')->first();
        $demo = User::where('phone', '+919999900001')->first();
        if (! $bobby || ! $anjali || ! $demo) {
            $this->command?->warn('CommunitySeeder needs the DemoSeeder users first.');

            return;
        }
        $by = fn (string $phone) => User::where('phone', $phone)->first();
        $ritu = $by('+919999900002');
        $imran = $by('+919999900003');
        $kavita = $by('+919999900004');
        $harpreet = $by('+919999900005');

        $profiles = [
            [$bobby, 'Business coach for contract food entrepreneurs', 'Delhi'],
            [$anjali, 'Operations coach, kitchens on auto pilot', 'Delhi'],
            [$demo, 'Starting my first corporate canteen', 'Gurugram'],
            [$ritu, 'Runs two hospital canteens', 'Delhi'],
            [$imran, 'Catering to contracts, 400 meals a day', 'Lucknow'],
            [$kavita, 'College mess and hostel kitchens', 'Kochi'],
            [$harpreet, 'Factory canteen, 3 shifts', 'Ludhiana'],
        ];
        foreach ($profiles as [$u, $headline, $city]) {
            $u?->update(['headline' => $headline, 'city' => $city]);
        }
        $members = collect([$ritu, $imran, $kavita, $harpreet])->filter()->values();

        // Who follows whom.
        $pairs = [[$demo, $bobby], [$demo, $ritu], [$demo, $anjali], [$ritu, $demo], [$imran, $demo], [$ritu, $bobby], [$imran, $bobby], [$kavita, $bobby], [$harpreet, $bobby], [$kavita, $ritu]];
        foreach ($pairs as [$a, $b]) {
            if ($a && $b) {
                Follow::firstOrCreate(['follower_id' => $a->id, 'following_id' => $b->id]);
            }
        }

        // author, kind, topic, body, image, hours ago, pinned
        $posts = [
            [$bobby, 'news', null, "Batch 08 starts in January. Admissions are open now. Share the app with a friend who wants to start a food contract business.", '/photos/community-group.webp', 2, true],
            [$ritu, 'post', 'Wins', "आज दूसरे अस्पताल का कैंटीन कॉन्ट्रैक्ट मिल गया! 🎉 Kitchen Auto Pilot के costing sheet से proposal बनाया था। सबका धन्यवाद।", '/photos/sector-hospitals.webp', 5, false],
            [$imran, 'post', 'Kitchen & operations', "Bhaiyon, 400 meals ke liye ek din me kitna staff chahiye? Abhi 9 log hain, overtime bahut ho raha hai. Aap log kaise plan karte ho?", null, 9, false],
            [$anjali, 'post', 'Compliance & FSSAI', "Quick checklist before an FSSAI inspection: 1) pest control record, 2) water test report, 3) medical certificates of food handlers, 4) temperature log of the cold room. Keep all four in one file at the counter.", null, 20, false],
            [$bobby, 'poll', 'Sales', "Which sector do you want to grow into next?", null, 26, false],
            [$kavita, 'post', 'Finance & costing', "Hostel mess me food cost 38% se upar ja raha hai. Sabzi ka rate roz badalta hai. Weekly rate contract kisi ne try kiya hai vendor ke saath?", null, 30, false],
            [$harpreet, 'post', 'Hiring & staff', "Night shift ke liye achha cook mil nahi raha. Ludhiana me koi agency jaanta hai?", null, 40, false],
            [$demo, 'post', 'Corporate canteens', "Got my first meeting with an IT park facility manager next week. Any tips for the first pitch?", '/photos/sector-corporate.webp', 50, false],
            [$bobby, 'post', 'Sales', "Client ko rate nahi, value bechiye. Per plate rate ke saath bataiye: hygiene audit, menu rotation, aur staff ka backup. Yahi aapko L1 se bachata hai.", null, 70, false],
        ];
        $made = [];
        foreach ($posts as $i => [$author, $kind, $topic, $body, $image, $hoursAgo, $pinned]) {
            if (! $author) {
                continue;
            }
            $p = Post::create(['user_id' => $author->id, 'kind' => $kind, 'topic' => $topic, 'body' => $body, 'image_path' => $image, 'is_pinned' => $pinned]);
            $p->forceFill(['created_at' => now()->subHours($hoursAgo), 'updated_at' => now()->subHours($hoursAgo)])->save();
            if ($kind === 'poll') {
                foreach (['Hospitals', 'Corporate offices', 'Schools and colleges', 'Factories'] as $s => $label) {
                    $p->options()->create(['label' => $label, 'sort' => $s, 'votes_count' => [14, 9, 5, 7][$s]]);
                }
            }
            $made[$i] = $p;
        }

        // Comments and likes on a few posts.
        $comments = [
            [1, $bobby, 'Bahut badhai Ritu! Yahi discipline aapko 5 sites tak le jaayega.'],
            [1, $imran, 'Congratulations! Proposal ka format share karogi?'],
            [2, $anjali, 'Imran, 400 meals ke liye 1 cook per 60-70 meals plus helpers rakhiye. Shift plan banaiye, overtime apne aap kam hoga.'],
            [2, $kavita, 'Hum 2 shifts me split karte hain, bahut fark pada.'],
            [7, $ritu, 'Facility manager ko hygiene photos aur ek sample menu dikhana. Rate baad me.'],
            [7, $bobby, 'First meeting me suniye zyada, boliye kam. Unki problem likh ke laaiye, next meeting me solution.'],
        ];
        foreach ($comments as [$idx, $author, $body]) {
            if (isset($made[$idx]) && $author) {
                PostComment::create(['post_id' => $made[$idx]->id, 'user_id' => $author->id, 'body' => $body]);
                $made[$idx]->increment('comments_count');
            }
        }
        $likers = collect([$bobby, $anjali, $demo])->merge($members)->filter();
        foreach ($made as $i => $p) {
            foreach ($likers->take(2 + $i % 5) as $u) {
                if ($u->id !== $p->user_id && PostLike::firstOrCreate(['post_id' => $p->id, 'user_id' => $u->id])->wasRecentlyCreated) {
                    $p->increment('likes_count');
                }
            }
        }

        // A chat from the coach to the demo student.
        $conv = Conversation::between($bobby->id, $demo->id);
        $m = $conv->messages()->create(['user_id' => $bobby->id, 'body' => 'Welcome to Kitchen Auto Pilot! Post your first question in the community, everyone here helps.']);
        $conv->update(['last_message_at' => $m->created_at]);

        // Shorts reuse the 45 s demo video so the player works out of the box.
        $disk = Storage::disk('videos');
        if ($disk->exists('demo-lesson.mp4') && ! $disk->exists('shorts/demo-short.mp4')) {
            $disk->copy('demo-lesson.mp4', 'shorts/demo-short.mp4');
        }
        if ($disk->exists('shorts/demo-short.mp4')) {
            foreach ([
                [$bobby, 'Value bechiye, rate nahi', 'Sales', '/photos/sector-corporate.webp', 1240],
                [$anjali, '4 papers to keep ready for FSSAI', 'Compliance & FSSAI', '/photos/sector-hospitals.webp', 860],
                [$bobby, 'Food cost 35% ke neeche kaise rakhein', 'Finance & costing', '/photos/canteens-collage.webp', 2105],
                [$anjali, 'Shift plan for a 24x7 kitchen', 'Kitchen & operations', '/photos/sector-industries.webp', 530],
            ] as [$author, $title, $topic, $cover, $views]) {
                $s = Short::create(['user_id' => $author->id, 'title' => $title, 'topic' => $topic, 'video_path' => 'shorts/demo-short.mp4', 'cover' => $cover, 'duration_sec' => 45]);
                $s->forceFill(['views_count' => $views, 'likes_count' => (int) round($views / 12)])->save();
            }
        }

        $this->categoryPosts();
        $this->command?->info('Community demo data added.');
    }

    /**
     * A few more posts for the business categories on the app Home, so every category page has something to
     * show. Safe to run again: a post is added only when its text is not there yet.
     */
    private function categoryPosts(): void
    {
        $by = fn (string $phone) => User::where('phone', $phone)->first();
        $bobby = User::where('email', 'bobby@redbean.test')->first();
        $anjali = User::where('email', 'anjali@redbean.test')->first();
        $demo = $by('+919999900001');
        $ritu = $by('+919999900002');
        $imran = $by('+919999900003');
        $kavita = $by('+919999900004');
        $harpreet = $by('+919999900005');

        // author, topic, body, image, hours ago
        $rows = [
            [$ritu, 'Hospital contracts', 'Hospital me diabetic aur renal diet ke liye alag tray system banaya. Dietician ke saath roz subah 10 minute ki meeting, galti almost zero ho gayi.', '/photos/sector-hospitals.webp', 12],
            [$bobby, 'Hospital contracts', 'Hospital tender me sabse zyada marks NABH ready kitchen aur patient feedback system pe milte hain. Rate se pehle ye dono page proposal me lagaiye.', null, 60],
            [$demo, 'Hospital contracts', 'Kya 100 bed hospital ke liye central kitchen better hai ya ward pantry? Koi apna experience share kare.', null, 80],
            [$imran, 'Corporate canteens', 'IT park canteen me salad counter aur millet thali add ki, footfall 20% badh gaya. Young staff healthy option dhoondta hai.', '/photos/sector-corporate.webp', 33],
            [$anjali, 'Kitchen & operations', 'Every shift starts with a 5 minute huddle: menu, numbers, who is on which station. It saves an hour of confusion later.', null, 44],
            [$bobby, 'Finance & costing', 'Cost-plus model me har mahine client ko food cost sheet dikhaiye. Transparency se contract renew hota hai, discount ki baat kam hoti hai.', null, 52],
            [$harpreet, 'Compliance & FSSAI', 'FSSAI ka surprise visit aaya, sab record ek file me tha to 15 minute me ho gaya. Checklist wali post kaam aayi.', null, 64],
            [$kavita, 'Sales', 'College mess ka tender jeeta: proposal me 2 week ka sample menu aur hygiene photos lagaye the.', '/photos/sector-institutions.webp', 75],
            [$ritu, 'Hiring & staff', 'Helpers ko 6 mahine baad chhota bonus aur nayi uniform dete hain. Staff ka chhod ke jaana bahut kam ho gaya.', null, 90],
            [$imran, 'Wins', 'Lucknow me teesra factory canteen contract sign hua! 600 meals a day. Kitchen Auto Pilot ke SOP se setup 10 din me ho gaya.', '/photos/sector-industries.webp', 15],
        ];
        foreach ($rows as [$author, $topic, $body, $image, $hoursAgo]) {
            if (! $author || Post::where('body', $body)->exists()) {
                continue;
            }
            $p = Post::create(['user_id' => $author->id, 'kind' => 'post', 'topic' => $topic, 'body' => $body, 'image_path' => $image]);
            $p->forceFill(['created_at' => now()->subHours($hoursAgo), 'updated_at' => now()->subHours($hoursAgo)])->save();
        }
    }
}
