<?php

namespace App\Services;

use App\Enums\Role;
use App\Models\Announcement;
use App\Models\ClassSession;
use App\Models\CourseRequest;
use App\Models\Doubt;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\Program;
use App\Models\ReminderPref;
use App\Models\User;
use App\Models\UserNotice;
use Illuminate\Support\Collection;

/**
 * Everything that reaches a person as a notice: it is saved under the bell (website and app) and pushed to their
 * phones after the response has gone out. Each person gets it in their own language (users.lang).
 *
 * `link` says where a tap goes; the website and the app each turn it into their own page:
 * course:<slug> (open it), course-info:<slug> (its details), lesson:<id>, classes, doubts, notices,
 * admin-requests, admin-doubts.
 */
class Notices
{
    public function __construct(private Push $push) {}

    /** The team answered a course request. */
    public function courseDecided(CourseRequest $r): void
    {
        $course = $r->program->title;
        [$en, $hi, $link] = match ($r->status) {
            CourseRequest::APPROVED => [
                ["{$course} is unlocked", 'Your request is approved. Open the course and start learning.'],
                ["{$course} खुल गया है", 'आपकी रिक्वेस्ट मंज़ूर हो गई है। कोर्स खोलें और सीखना शुरू करें।'],
                "course:{$r->program->slug}",
            ],
            CourseRequest::REJECTED => [
                ["Your request for {$course} was not approved", $r->reply ?: 'Call us if you have a question, or send the request again.'],
                ["{$course} की रिक्वेस्ट मंज़ूर नहीं हुई", $r->reply ?: 'कोई सवाल हो तो हमें फ़ोन करें, या फिर से रिक्वेस्ट भेजें।'],
                "course-info:{$r->program->slug}",
            ],
            default => [
                ["{$course} is locked again", $r->reply ?: 'Call us if you have a question.'],
                ["{$course} फिर से बंद हो गया है", $r->reply ?: 'कोई सवाल हो तो हमें फ़ोन करें।'],
                "course-info:{$r->program->slug}",
            ],
        };
        $this->tell(collect([$r->user]), $en, $hi, $link);
    }

    /** The team put a student in a batch (Admin → Students → New sign-ups): their course is open now. */
    public function joinedBatch(Enrollment $e): void
    {
        $p = $e->batch->program;
        $this->tell(collect([$e->user]),
            ["{$p->title} is open for you", "You are in {$e->batch->name}. Open the course and start learning."],
            ["{$p->title} आपके लिए खुल गया है", "आप {$e->batch->name} में हैं। कोर्स खोलें और सीखना शुरू करें।"],
            "course:{$p->slug}");
    }

    /** A student asked for a course: the admins hear about it. */
    public function courseAsked(CourseRequest $r): void
    {
        $text = ["{$r->user->name} asks for {$r->program->title}", $r->note ?: 'Open Course requests to approve or reject.'];
        $this->tell($this->team(Role::Admin, Role::SuperAdmin), $text, $text, 'admin-requests');
    }

    public function questionAsked(Doubt $d): void
    {
        $text = ["New question from {$d->user->name}", $d->body];
        $this->tell($this->team(Role::Coach, Role::Admin, Role::SuperAdmin), $text, $text, 'admin-doubts');
    }

    public function questionAnswered(Doubt $d): void
    {
        $this->tell(collect([$d->user]), ['Your question is answered', $d->answer_body], ['आपके सवाल का जवाब आ गया है', $d->answer_body], 'doubts');
    }

    /** A new lesson: only the students who can open it now. */
    public function lessonAdded(Lesson $lesson, Program $program): void
    {
        if (! $program->is_published || $lesson->release_at?->isFuture()) {
            return;
        }
        $this->tell($this->audience($lesson, $program),
            ["New lesson in {$program->title}", $lesson->title],
            ["{$program->title} में नया पाठ", $lesson->title],
            "lesson:{$lesson->id}");
    }

    /** @param  string  $what  added, moved, cancelled, recording, day (starts tomorrow) or min15 (starts soon) */
    public function classNews(ClassSession $s, string $what): void
    {
        $at = $s->starts_at->copy()->timezone('Asia/Kolkata');
        $en = $at->format('D, j M').' at '.$at->format('g:i a');
        $hi = $at->copy()->locale('hi')->isoFormat('D MMMM').', '.$at->format('g:i a');
        [$textEn, $textHi] = match ($what) {
            'added' => [['New live class', "{$s->title} · {$en}"], ['नई लाइव क्लास', "{$s->title} · {$hi}"]],
            'moved' => [['Class time changed', "{$s->title} is now on {$en}"], ['क्लास का समय बदला है', "{$s->title} अब {$hi} पर है"]],
            'cancelled' => [['Class cancelled', "{$s->title} · {$en}"], ['क्लास रद्द हो गई है', "{$s->title} · {$hi}"]],
            'recording' => [['Class recording is ready', $s->title], ['क्लास की रिकॉर्डिंग आ गई है', $s->title]],
            'day' => [['Your class is coming up', "{$s->title} · {$en}"], ['आपकी क्लास आने वाली है', "{$s->title} · {$hi}"]],
            'min15' => [['Your class starts soon', "{$s->title} · {$en}. Open the app to join."], ['आपकी क्लास शुरू होने वाली है', "{$s->title} · {$hi}. जुड़ने के लिए ऐप खोलें।"]],
        };
        $students = User::whereIn('id', Enrollment::where('batch_id', $s->batch_id)->where('status', 'active')->select('user_id'));
        // My profile → Reminders: a student can switch either reminder off
        if ($what === 'day' || $what === 'min15') {
            $column = $what === 'day' ? 'day_before' : 'min15';
            $students->whereNotIn('id', ReminderPref::where($column, false)->select('user_id'));
        }
        $this->tell($students->get(), $textEn, $textHi, 'classes');
    }

    /** A notice the team wrote. The announcement row is what shows under the bell, so this only pushes. */
    public function announced(Announcement $a): void
    {
        $ids = User::where('role', Role::Student)->where('is_active', true)
            ->when($a->batch_id, fn ($q) => $q->whereIn('id', Enrollment::where('batch_id', $a->batch_id)->whereIn('status', ['active', 'completed'])->select('user_id')))
            ->pluck('id')->all();
        $this->pushLater($ids, $a->title, $a->body, 'notices');
    }

    /**
     * @param  Collection<int, User>  $users
     * @param  array{0: string, 1: string}  $en  title and text
     * @param  array{0: string, 1: string}  $hi
     */
    private function tell(Collection $users, array $en, array $hi, string $link): void
    {
        $now = now();
        foreach ($users->where('is_active', true)->groupBy(fn (User $u) => $u->lang === 'hi' ? 'hi' : 'en') as $lang => $group) {
            [$title, $body] = $lang === 'hi' ? $hi : $en;
            $title = mb_strimwidth($title, 0, 190, '…');
            foreach ($group->pluck('id')->chunk(500) as $ids) {
                UserNotice::insert($ids->map(fn (int $id) => ['user_id' => $id, 'title' => $title, 'body' => $body, 'link' => $link, 'created_at' => $now, 'updated_at' => $now])->all());
            }
            $this->pushLater($group->pluck('id')->all(), $title, $body, $link);
        }
    }

    /** After the response, so nobody waits for Google; a failed push never breaks the request. */
    private function pushLater(array $userIds, string $title, string $body, string $link): void
    {
        if ($userIds === [] || ! $this->push->enabled()) {
            return;
        }
        app()->terminating(fn () => rescue(fn () => $this->push->send($userIds, $title, $body, $link)));
    }

    private function team(Role ...$roles): Collection
    {
        return User::whereIn('role', $roles)->get();
    }

    /** Active students for whom this lesson is open now: the whole course is theirs, or their batch has reached its week. */
    private function audience(Lesson $lesson, Program $program): Collection
    {
        $students = User::where('role', Role::Student)->where('is_active', true);
        if ($program->access === 'open') {
            return $students->get();
        }
        $approved = CourseRequest::where('program_id', $program->id)->where('status', CourseRequest::APPROVED)->pluck('user_id');
        $inBatch = Enrollment::whereIn('status', ['active', 'completed'])->whereHas('batch', fn ($q) => $q->where('program_id', $program->id))->with('batch.program')->get()
            ->filter(fn (Enrollment $e) => $lesson->is_preview || $lesson->week === null || $lesson->week <= $e->batch->currentWeek())->pluck('user_id');

        return $students->whereIn('id', $approved->merge($inBatch)->unique()->all())->get();
    }
}
