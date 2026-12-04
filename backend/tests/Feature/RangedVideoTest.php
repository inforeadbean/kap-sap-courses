<?php

namespace Tests\Feature;

use App\Support\RangedFile;
use Illuminate\Http\Request;
use Tests\TestCase;

class RangedVideoTest extends TestCase
{
    private string $file;

    protected function setUp(): void
    {
        parent::setUp();
        $this->file = tempnam(sys_get_temp_dir(), 'vid');
        file_put_contents($this->file, str_repeat('abcdefghij', intdiv(RangedFile::CHUNK, 5))); // exactly 2 x CHUNK bytes
        file_put_contents($this->file, str_repeat('x', RangedFile::CHUNK * 2 - filesize($this->file)), FILE_APPEND);
    }

    protected function tearDown(): void
    {
        @unlink($this->file);
        parent::tearDown();
    }

    private function reply(?string $range)
    {
        $req = Request::create('/v', 'GET', server: $range ? ['HTTP_RANGE' => $range] : []);
        $res = RangedFile::respond($req, $this->file);
        ob_start();
        $res->sendContent();

        return [$res, ob_get_clean()];
    }

    public function test_open_ended_request_gets_one_short_slice_not_the_whole_file(): void
    {
        [$res, $body] = $this->reply('bytes=0-');
        $size = RangedFile::CHUNK * 2;

        $this->assertSame(206, $res->getStatusCode());
        $this->assertSame('bytes 0-'.(RangedFile::CHUNK - 1)."/{$size}", $res->headers->get('Content-Range'));
        $this->assertSame((string) RangedFile::CHUNK, $res->headers->get('Content-Length'));
        $this->assertSame(RangedFile::CHUNK, strlen($body));
        $this->assertSame('abcde', substr($body, 0, 5));
    }

    public function test_seeking_into_the_middle_returns_the_right_bytes(): void
    {
        [$res, $body] = $this->reply('bytes=13-22');

        $this->assertSame(206, $res->getStatusCode());
        $this->assertSame('defghijabc', $body);
        $this->assertSame('10', $res->headers->get('Content-Length'));
    }

    public function test_last_slice_stops_at_the_end_and_bad_ranges_are_refused(): void
    {
        $size = RangedFile::CHUNK * 2;
        [$res, $body] = $this->reply('bytes='.($size - 10).'-');
        $this->assertSame(10, strlen($body));
        $this->assertSame('bytes '.($size - 10).'-'.($size - 1)."/{$size}", $res->headers->get('Content-Range'));

        [$bad] = $this->reply("bytes={$size}-");
        $this->assertSame(416, $bad->getStatusCode());
        [$junk] = $this->reply('bytes=abc');
        $this->assertSame(416, $junk->getStatusCode());
    }

    public function test_request_without_a_range_still_gets_the_file(): void
    {
        $req = Request::create('/v');
        $res = RangedFile::respond($req, $this->file);

        $this->assertSame(200, $res->getStatusCode());
        $this->assertSame('bytes', $res->headers->get('Accept-Ranges'));
    }
}
