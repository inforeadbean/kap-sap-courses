<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Certificate {{ $c->code }} · Kitchen Auto Pilot</title>
    <meta name="robots" content="noindex">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    {{-- Same design as the student portal certificate (web/src/components/portal/certificate-sheet.tsx). --}}
    <style>
        :root { --gold: #a8823a; --ink: #191714; --red: #8f1a20; --muted: #6b665e; --serif: "Instrument Serif", Georgia, "Times New Roman", serif; }
        * { box-sizing: border-box; }
        body { margin: 0; background: #f4f4f5; color: var(--ink); font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
        .wrap { max-width: 1080px; margin: 0 auto; padding: 28px 16px 48px; }
        .status { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-radius: 12px; margin-bottom: 20px; font-size: 16px; border: 1px solid; }
        .status.ok { background: #ecfdf5; color: #14532d; border-color: #a7f3d0; }
        .status.bad { background: #fef2f2; color: #7f1d1d; border-color: #fecaca; }
        .status b { font-weight: 600; }
        .tick { flex: none; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-weight: 700; }
        .ok .tick { background: #059669; } .bad .tick { background: #dc2626; }

        /* The certificate: A4 landscape; every size is in container units so it scales with the screen. */
        .sheet { position: relative; aspect-ratio: 297 / 210; width: 100%; overflow: hidden; container-type: inline-size; color: var(--ink);
            background: radial-gradient(ellipse at center, #fffdf8 0%, #fbf8f2 55%, #f3ede2 100%); box-shadow: 0 1px 2px rgb(0 0 0 / .06), 0 24px 50px -24px rgb(0 0 0 / .35); }
        .mark { position: absolute; left: 50%; top: 52%; width: 34cqw; transform: translate(-50%, -50%); opacity: .035; }
        .f1 { position: absolute; inset: 1.7cqw; border: .14cqw solid var(--ink); }
        .f2 { position: absolute; inset: 2.5cqw; border: .07cqw solid var(--gold); }
        .corner { position: absolute; width: .9cqw; height: .9cqw; background: var(--gold); transform: translate(-50%, -50%) rotate(45deg); }
        .redline { position: absolute; left: 50%; top: 2.5cqw; width: 16cqw; height: .35cqw; transform: translateX(-50%); background: var(--red); }
        .content { position: absolute; inset: 4.6cqw 7.5cqw 4cqw; display: flex; flex-direction: column; align-items: center; text-align: center; }
        .logo { width: 8.6cqw; }
        .kicker { margin-top: 1.2cqw; font-size: 1cqw; letter-spacing: .45cqw; text-transform: uppercase; color: var(--gold); font-weight: 600; }
        .title { margin: .9cqw 0 0; font-family: var(--serif); font-weight: 400; font-size: 6.2cqw; line-height: 1; }
        .of { margin-top: .5cqw; font-size: 1.2cqw; letter-spacing: .75cqw; text-transform: uppercase; color: var(--muted); font-weight: 500; }
        .divider { margin-top: 1cqw; display: flex; align-items: center; gap: .8cqw; }
        .divider i { display: block; height: .07cqw; width: 8cqw; background: linear-gradient(90deg, transparent, var(--gold)); }
        .divider i:last-child { background: linear-gradient(90deg, var(--gold), transparent); }
        .divider b { width: .7cqw; height: .7cqw; background: var(--gold); transform: rotate(45deg); }
        .small { color: var(--muted); font-size: 1.4cqw; }
        .presented { margin-top: 1.4cqw; }
        .name { margin-top: .5cqw; font-family: var(--serif); font-style: italic; line-height: 1.15; color: var(--red); white-space: nowrap; }
        .rule { margin-top: .6cqw; height: .08cqw; width: 42cqw; background: linear-gradient(90deg, transparent, var(--gold), transparent); }
        .for { margin-top: 1.3cqw; }
        .course { margin-top: .4cqw; font-size: 2.3cqw; font-weight: 600; }
        .batch { margin-top: .3cqw; color: var(--muted); font-size: 1.2cqw; }
        .foot { margin-top: auto; width: 100%; display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; gap: 3cqw; }
        .sign { text-align: center; }
        .sign .script { font-family: var(--serif); font-style: italic; font-size: 2.6cqw; line-height: 1; }
        .sign .line { margin: .6cqw auto 0; height: .08cqw; width: 20cqw; background: var(--ink); }
        .sign .who { margin-top: .6cqw; font-weight: 600; font-size: 1.15cqw; }
        .sign .role { color: var(--muted); font-size: 1cqw; }
        .seal { width: 10.5cqw; display: block; }
        .facts { display: flex; align-items: flex-end; justify-content: center; gap: 1.4cqw; text-align: left; }
        .facts dl { margin: 0; }
        .facts dt { color: var(--muted); font-size: .85cqw; letter-spacing: .15cqw; text-transform: uppercase; }
        .facts dd { margin: 0 0 .7cqw; font-weight: 600; font-size: 1.2cqw; }
        .facts dd:last-child { margin-bottom: 0; }
        .mono { font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; }
        .qr { text-align: center; }
        .qr .box { width: 7.4cqw; height: 7.4cqw; background: #fff; padding: .4cqw; outline: .07cqw solid var(--gold); }
        .qr svg { width: 100%; height: 100%; display: block; }
        .qr svg path, .qr svg rect { fill: var(--ink); }
        .qr small { display: block; margin-top: .4cqw; font-size: .75cqw; letter-spacing: .12cqw; text-transform: uppercase; color: var(--muted); }
        .revoked { position: absolute; inset: 0; display: grid; place-items: center; font-size: 9cqw; font-weight: 800; color: rgb(220 38 38 / .22); transform: rotate(-18deg); letter-spacing: 1cqw; }

        .actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; margin-top: 22px; }
        .btn { appearance: none; border: 0; cursor: pointer; min-height: 48px; padding: 0 20px; border-radius: 8px; font: inherit; font-size: 16px; font-weight: 600; text-decoration: none; display: inline-flex; align-items: center; gap: 8px; }
        .btn.primary { background: #d1242a; color: #fff; }
        .btn.primary:hover { background: #b01b21; }
        .btn.quiet { background: #fff; color: var(--ink); border: 1px solid #d4d4d8; }
        .note { text-align: center; color: #63636b; font-size: 14px; margin-top: 12px; }

        @page { size: A4 landscape; margin: 0; }
        @media print {
            body { background: #fff; }
            .wrap { padding: 0; max-width: none; }
            .status, .actions, .note { display: none; }
            .sheet { box-shadow: none; width: 297mm; height: 210mm; aspect-ratio: auto; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
    </style>
</head>
<body>
@php
    $issued = $c->issued_at->timezone('Asia/Kolkata')->format('j F Y');
    $len = mb_strlen($c->student_name);
    $nameSize = $len > 30 ? 3.6 : ($len > 22 ? 4.4 : 5.4);
    $pts = [];
    for ($i = 0; $i < 72; $i++) {
        $r = $i % 2 === 0 ? 50 : 46;
        $a = (M_PI * 2 * $i) / 72 - M_PI / 2;
        $pts[] = number_format(60 + $r * cos($a), 2, '.', '').','.number_format(55 + $r * sin($a), 2, '.', '');
    }
@endphp
<main class="wrap">
    @if ($c->isValid())
        <div class="status ok" role="status"><span class="tick">✓</span><span><b>This certificate is real.</b> Issued by Red Bean Hospitality to {{ $c->student_name }} on {{ $issued }}.</span></div>
    @else
        <div class="status bad" role="status"><span class="tick">!</span><span><b>This certificate was withdrawn</b> by Red Bean Hospitality and is no longer valid.</span></div>
    @endif

    <section class="sheet" aria-label="Certificate">
        <img class="mark" src="{{ asset('brand/redbean-mark.png') }}" alt="">
        <div class="f1"></div>
        <div class="f2"></div>
        <span class="corner" style="left:2.5cqw;top:2.5cqw"></span>
        <span class="corner" style="left:calc(100% - 2.5cqw);top:2.5cqw"></span>
        <span class="corner" style="left:2.5cqw;top:calc(100% - 2.5cqw)"></span>
        <span class="corner" style="left:calc(100% - 2.5cqw);top:calc(100% - 2.5cqw)"></span>
        <div class="redline"></div>

        <div class="content">
            <img class="logo" src="{{ asset('brand/redbean-logo.png') }}" alt="Red Bean Hospitality">
            <div class="kicker">Kitchen Auto Pilot · Red Bean Hospitality</div>
            <h1 class="title">Certificate</h1>
            <div class="of">of Completion</div>
            <div class="divider" aria-hidden="true"><i></i><b></b><i></i></div>

            <div class="small presented">This certificate is proudly presented to</div>
            <div class="name" style="font-size: {{ $nameSize }}cqw">{{ $c->student_name }}</div>
            <div class="rule"></div>
            <div class="small for">for successfully completing the course</div>
            <div class="course">{{ $c->course_title }}</div>
            @if ($c->batch)<div class="batch">{{ $c->batch->name }}</div>@endif

            <div class="foot">
                <div class="sign">
                    <div class="script">Bobby Singh</div>
                    <div class="line"></div>
                    <div class="who">Bobby Singh</div>
                    <div class="role">Managing Director, Red Bean Hospitality</div>
                </div>

                <svg class="seal" viewBox="0 0 120 150" aria-hidden="true">
                    <defs>
                        <linearGradient id="seal-gold" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0" stop-color="#d9b866"/><stop offset="0.5" stop-color="#b48a3c"/><stop offset="1" stop-color="#8a6524"/>
                        </linearGradient>
                    </defs>
                    <path d="M38 88 L26 146 L42 136 L52 150 L60 96 Z" fill="#8f1a20"/>
                    <path d="M82 88 L94 146 L78 136 L68 150 L60 96 Z" fill="#6f1418"/>
                    <polygon points="{{ implode(' ', $pts) }}" fill="url(#seal-gold)"/>
                    <circle cx="60" cy="55" r="39" fill="none" stroke="#fff6dc" stroke-opacity="0.7" stroke-width="1.2"/>
                    <circle cx="60" cy="55" r="34" fill="none" stroke="#fff6dc" stroke-opacity="0.45" stroke-width="0.8" stroke-dasharray="1.5 2.5"/>
                    <text x="60" y="51" text-anchor="middle" fill="#fffaf0" font-family="Georgia, serif" font-size="20" font-weight="700" letter-spacing="1">KAP</text>
                    <text x="60" y="66" text-anchor="middle" fill="#fffaf0" font-family="Arial, sans-serif" font-size="7" font-weight="700" letter-spacing="2">CERTIFIED</text>
                </svg>

                <div class="facts">
                    <dl>
                        <dt>Date of issue</dt><dd>{{ $issued }}</dd>
                        <dt>Certificate ID</dt><dd class="mono">{{ $c->code }}</dd>
                    </dl>
                    <div class="qr"><div class="box">{!! $qr !!}</div><small>Scan to verify</small></div>
                </div>
            </div>
        </div>
        @unless ($c->isValid())<div class="revoked">WITHDRAWN</div>@endunless
    </section>

    <div class="actions">
        <button class="btn primary" type="button" onclick="window.print()">Download / Print</button>
        <button class="btn quiet" type="button" id="copy" data-url="{{ $c->verifyUrl() }}">Copy link to share</button>
    </div>
    <p class="note">To save as a PDF, press Download / Print and choose "Save as PDF". Anyone can scan the QR code to check this certificate.</p>
</main>
<script>
  document.getElementById('copy').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(b.dataset.url); b.textContent = 'Link copied'; }
    catch { window.prompt('Copy this link', b.dataset.url); }
  });
</script>
</body>
</html>
