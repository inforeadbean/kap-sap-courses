<?php

namespace App\Support;

use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Serves a big video file in short slices.
 *
 * A player asks for "bytes=0-" (the whole file). Sending all of it holds one PHP worker for as long as the
 * viewer keeps the page open, even while the video is paused, so on a single-worker server (php artisan serve,
 * small VPS) every other request waits behind it. Here each Range request is answered with at most CHUNK bytes
 * (a valid 206 reply): the worker is free again after a moment and the browser simply asks for the next slice.
 * Seeking and resuming after a pause work the same way.
 */
final class RangedFile
{
    /** About 100 s of a 720p lesson; a request lasts well under a second on a normal connection. */
    public const CHUNK = 4 * 1024 * 1024;

    private const READ = 256 * 1024;

    public static function respond(Request $request, string $path, string $mime = 'video/mp4'): Response
    {
        $size = filesize($path);
        $header = $request->header('Range');

        if ($header === null || $size === false || $size === 0) {
            return new BinaryFileResponse($path, 200, ['Content-Type' => $mime, 'Accept-Ranges' => 'bytes', 'Cache-Control' => 'private, max-age=1800']);
        }

        if (! preg_match('/^bytes=(\d*)-(\d*)$/', trim($header), $m) || ($m[1] === '' && $m[2] === '')) {
            return self::unsatisfiable($size);
        }

        if ($m[1] === '') { // "bytes=-500": the last 500 bytes
            $start = max(0, $size - (int) $m[2]);
            $end = $size - 1;
        } else {
            $start = (int) $m[1];
            $end = $m[2] === '' ? $size - 1 : min((int) $m[2], $size - 1);
        }
        if ($start > $end || $start >= $size) {
            return self::unsatisfiable($size);
        }

        $end = min($end, $start + self::CHUNK - 1);
        $length = $end - $start + 1;

        return new StreamedResponse(function () use ($path, $start, $length) {
            $fh = fopen($path, 'rb');
            if ($fh === false) {
                return;
            }
            fseek($fh, $start);
            for ($left = $length; $left > 0 && ! feof($fh) && ! connection_aborted();) {
                $buf = fread($fh, min(self::READ, $left));
                if ($buf === false || $buf === '') {
                    break;
                }
                echo $buf;
                flush();
                $left -= strlen($buf);
            }
            fclose($fh);
        }, 206, [
            'Content-Type' => $mime,
            'Content-Length' => (string) $length,
            'Content-Range' => "bytes {$start}-{$end}/{$size}",
            'Accept-Ranges' => 'bytes',
            'Cache-Control' => 'private, max-age=1800',
        ]);
    }

    private static function unsatisfiable(int $size): Response
    {
        return new Response('', 416, ['Content-Range' => "bytes */{$size}"]);
    }
}
