# Redbean Academy: Build Prompt & Project Context

> Working name: "Redbean Academy". Final app name still open, stays under the Redbean brand.

## 0. Current status (keep updated)

- **Name and courses (Nov 28, user's call):** the app, student portal and admin console are called **Kitchen Auto Pilot**. Red Bean appears only as Bobby Singh's title ("MD, Red Bean Hospitality"); the Red Bean logo stays. Do not write "Redbean team", "by Red Bean" or "Redbean Academy" in the app or portal; say "our team". The marketing site (home, `/programs/cgr-mastery`, footer) keeps the Redbean Academy / CGR copy. The app has exactly two courses: **Kitchen Auto Pilot** (`kitchen-auto-pilot`, the 16-week cohort program with batches; it replaced `cgr-mastery`; modules: Kitchen Setup, SOPs & Food Safety, Costing & Control, Team on Auto Pilot, Client Handling, Certification & Practice) and **Sales Auto Pilot** (`sales-auto-pilot`, self-paced `short`). The old 3 short courses are gone. Constants: `ProgramSeeder::KAP/SAP` (Laravel), `COURSE_KAP`, `COURSE_SAP`, `app`, `kapCurriculum` in `web/src/content/site.ts` (portal and admin use `kapCurriculum`; marketing keeps `curriculum`). Locally the API runs on **:8010** because another project sometimes holds 127.0.0.1:8000.

- **LIVE (Dec 3): https://kitchenfoodconsultant.in. The website, student portal, admin console and Laravel API all run on one domain (the user did not want a subdomain).**
  - **Server**
    - Hostinger VPS `189.72.158.185` (SSH alias `redbean-vps`, key `~/.ssh/redbean_vps`).
    - It is shared with the live redbeansystemmaster sites (nginx, PM2 apps `admin-crm`, `hiring`, `smartcounter` under user `redbean`, MongoDB). Never touch those.
  - **nginx** (`/etc/nginx/sites-available/kitchenfoodconsultant.in`, certbot HTTPS for apex + www, auto-renew):
    - `/api/*` and `/certificates/*` → Laravel through php8.4-fpm pool `kap-api` (`/etc/php/8.4/fpm/pool.d/kap-api.conf`, runs as `redbean`, socket `/run/php/kap-api.sock`).
    - Everything else → Next.js, PM2 app `kap-web` on `127.0.0.1:10030`.
  - **Laravel** (`/home/redbean/kap-api`)
    - PHP 8.4 (ondrej PPA) and composer; SQLite `database/database.sqlite`.
    - `.env` (chmod 600): `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://kitchenfoodconsultant.in`, `QUEUE_CONNECTION=sync`, `SEED_DEMO=false`, `OTP_DRIVER=log` (codes only in `storage/logs/laravel.log`), no fixed OTP, super admin `info@redbeanhospitality.com` (admin login also takes the username `redbean`; the password lives only in the server `.env`, never in the repo).
    - Videos are in `storage/app/private/videos`. `demo-lesson.mp4` and `kap-lesson-1.mp4` are a 45 s "Lesson video coming soon" placeholder; the real lesson videos still need uploading.
  - **Next.js** (`/home/redbean/kap-web`): `.env.production.local` has `API_URL=https://kitchenfoodconsultant.in/api/v1` and `NEXT_PUBLIC_SITE_ONLY=false`.
  - **DNS** at Hostinger: A `@` → 189.72.158.185, CNAME `www` → apex.
  - **Redeploy** (never overwrite `.env`, `.env.production.local`, `database.sqlite` or the videos; none of them are in git):
    1. Locally: `git archive --format=tar.gz -o kap-api.tar.gz HEAD:backend` (and `HEAD:web`), then `scp` both to `/tmp`.
    2. Laravel, as `redbean`: extract over `/home/redbean/kap-api`, `composer install --no-dev -o`, `php8.4 artisan migrate --force && php8.4 artisan config:cache && php8.4 artisan route:cache`, then `systemctl reload php8.4-fpm`.
    3. Web, as `redbean`: extract over `/home/redbean/kap-web`, `npm ci && npm run build`, `pm2 restart kap-web --update-env && pm2 save`.
  - **Live data**: 1 user (super admin), 2 courses (Bobby Singh as coach), the real event, no batches and no students.
    - The team must create a batch first (Admin → Batches). Admin → Students requires a batch; give each student a username and password, because OTP is not delivered to phones yet.
  - **Added for live**
    - Laravel `CourseAdminController` (`/admin/courses` CRUD, `/admin/programs/{slug}/modules`) and `DoubtAdminController` (`/admin/doubts/{id}/answer`, delete).
    - `DatabaseSeeder` gives coach-less courses to the owner.
    - "Send payment link" shows only when `FEATURES.fees` is on.
  - **Still missing in Laravel** (their features are switched off): admin sessions (Zoom), assignments, `/admin/leads/{id}/payment-link`, Razorpay. Also not done: WhatsApp/email OTP senders, real lesson videos, pointing the mobile app at the live API.
  - Website-only switch `NEXT_PUBLIC_SITE_ONLY=true` (`lib/site-only.ts`) still exists. It closes the portal and keeps leads in `LEADS_FILE`.
- `web/` — Next.js 16.4 (App Router, React 19.3, Tailwind v4, Cache Components on). **Read `web/AGENTS.md` and `web/node_modules/next/dist/docs/` before writing Next code** — `middleware` is now `proxy.ts`, request APIs are async, uncached/runtime reads must sit inside `<Suspense>`.
  - Motion stack: `motion` (`motion/react`), `lenis` smooth scroll, React `<ViewTransition>` for route transitions.
  - Calendar: FullCalendar **v7** — everything comes from `@fullcalendar/react` subpaths (`/daygrid`, `/timegrid`, `/list`, `/themes/monarch`). Do NOT install v6 `@fullcalendar/core|daygrid|...`.
  - Data layer: `web/src/lib/api/*` — uses mock data until `API_URL` is set, then calls Laravel `/api/v1`. Session is an httpOnly cookie (`rb_session`) set by server actions (BFF pattern); Sanctum token never reaches client JS.
  - Dev OTP is **123456** while in mock mode.
  - Built (UI on mock data): home, `/programs/cgr-mastery`, `/apply`, `/login` (OTP), `/student` dashboard, `/student/schedule`, `/student/learn`, `/student/payments`, `/student/class/[id]` lobby. `npm run build` passes; marketing pages are static, portal pages are Partial Prerender.
  - Auth (mock mode): `/login` + `/register` (OTP, dev code 123456), `/admin/login` (email + password). Super admin + OTP-bypass numbers come from `web/.env.local` (`SUPER_ADMIN_*`, `ENABLE_DEV_LOGIN`, `DEV_DIRECT_LOGIN`) — never hardcode credentials. Mock session cookie is HMAC-signed with `SESSION_SECRET`. Remove the OTP bypass before launch.
  - **Student login has two ways (Dec 3):** `/login` shows a switch (`components/auth/login-panel.tsx`): **OTP login** (unchanged) and **Password login** (`password-login-form.tsx`, action `passwordLogin`). The team creates the username + password in Admin → Students → Add/Edit student (both optional; blank password on edit keeps the old one). Laravel: `users.username` (unique, stored lowercase), `POST /auth/password/login {username (or email/number), password}` for students only (team gets "use admin login", disabled accounts 403), throttle `password-login`; admin `StudentRequest` takes `username` + `password`, `studentRow` returns `username`. Mock mode keeps those logins in server memory (`store.credentials`). The mobile app login is still OTP only. Home page lost the marquee band, portal showcase, placeholder stories and community photo; the Coach section uses MD Sir's photo. 121 backend tests pass.
  - **Courses only (Dec 3): live classes, homework, attendance and fees are switched OFF, not deleted.** Three matching flag files: `web/src/lib/features.ts`, `mobile/src/lib/features.ts` (`FEATURES.live|homework|attendance|fees`) and `backend/config/features.php` (env `FEATURE_LIVE|HOMEWORK|ATTENDANCE|FEES`, default false). Set a flag to true and that part comes back. What each flag does: nav entries are filtered (student + admin shells), the pages answer 404 (`/student/schedule|class|assignments|attendance|payments`, `/admin/sessions|assignments|payments`), dashboard / admin overview / analytics / student list+profile / doubts categories / profile reminders hide their pieces, the mobile tabs (Live classes centre button, Homework) and profile tiles/menu hide, and the certificate needs only "every lesson" (attendance, homework and the final test steps return with their flags). Dashboard shows a "Resume lesson" card while live is off. Student Learn page is Udemy-style: "My learning" grid of course cards with progress, then a course page (dark header, Continue card with "This course includes", parts + lessons). Mobile: "My learning" (the learn screen) is a bottom tab while live is off. Backend endpoints, tables and tests for the switched-off parts still exist. Marketing site copy still mentions live classes. **Web now runs on the same Laravel data as the app (Dec 3):** `web/.env.local` has `API_URL=http://127.0.0.1:8010/api/v1` (empty = old mock mode); the admin login checks Laravel, so Laravel must be up on :8010. Next dev picked the change up without a restart. Lessons of the cohort program still unlock by batch week.
  - **Real data only (Dec 3):** the dev database no longer holds demo data. `php artisan app:clear-demo-data` (`app/Console/Commands/ClearDemoData.php`, copies the SQLite file to `database/database.before-real-data-<time>.sqlite` first, refuses in production without `--force`) removed the demo team and students (`@redbean.test`, `+91999990…`), batches, classes, attendance, payments, leads, community posts, shorts, chats and the 4 sample events. Kept: the super admin, both courses with their parts and lessons, the real Mega Contract Kitchen Event, and the super admin's own lead. `DatabaseSeeder` now seeds only super admin + `ProgramSeeder` + the real event; `DemoSeeder` / `CommunitySeeder` / sample events run only when `SEED_DEMO=true` (`config('team.seed_demo')`, never in production). **So the old Demo Student login (9999900001 / OTP 123456) is gone:** create real students in Admin → Students → Add student (username + password), or register at `/register`. `ClearDemoDataTest` covers it; 124 backend tests pass. **KAP dummy lessons deleted (Dec 3):** the 23 placeholder lessons of Kitchen Auto Pilot (45 s `demo-lesson.mp4` and the empty PDF row) are gone; KAP keeps its 6 parts and the one real lesson ("Designing a kitchen that runs itself", `kap-lesson-1.mp4`, 2h25m). `ProgramSeeder` now creates only that lesson unless `SEED_DEMO=true` (`phpunit.xml` sets it, so tests still see the full outline). Parts with no lessons show "Lessons coming soon" in the web Learn page. Backup: `backend/database/database.before-kap-dummy-lessons-*.sqlite`. Sales Auto Pilot still has its 11 placeholder lessons. Still placeholder: SAP lessons play the same 45 s `demo-lesson.mp4`, course prices (KAP ₹1,50,000, SAP ₹9,999) and the event start time. Laravel has no `/admin/courses*` endpoints yet, so Admin → Course content errors in live mode (the web actions exist: list, show, create, PATCH, DELETE, upload).
  - **Local speed (Dec 3):** `php artisan serve` was ~250 ms per API call because php.ini had no opcache; `zend_extension=opcache` + `opcache.enable_cli=1` are now on (about 30 ms, backup `php.ini.bak-before-opcache`). `next dev` compiles each route on first visit (3 to 13 s), so for fast browsing run `npx next build` then `npx next start -p 3001` (what runs now); go back to `npm run dev` only while editing web code. `GET /lessons/{id}/questions` (lesson Q&A, from doubts with category Course content + session_title = lesson title) was missing in Laravel and crashed the lesson page; added in `LessonController::questions`. KAP lesson 1 plays the real 720p Zoom recording `kap-lesson-1.mp4` (gitignored, `video/` source folder must not be committed).
  - **Web tabs = app tabs (Dec 3):** student menu is Home · Courses · My learning · My profile (plus Live/Homework/etc. only when their flag is on). Certificate and Ask a question are shortcut tiles on My profile (pages still exist; `menu: false` in `portalNav`). New `/student/courses` (Explore / My courses, photo-left cards, price + Enrolled, same data as the app's `GET /home`) and `/student/courses/[slug]` (sales page, Buy now creates a lead via `buyCourse` action → `POST /home/courses/{slug}/buy`). Data in `lib/api/data-catalog.ts`; strings in `dict.ts` `courses`. Student and admin pages are now full width next to the menu (`max-w-[2000px]`, was 6xl / 7xl).
  - Admin console `/admin` (overview, leads, students, schedule, batches, payments) guarded by `requireRole()`; super_admin/admin also see the student portal with an "Admin console" switch. Laravel endpoints expected: `/auth/admin/login`, `/auth/register/otp|verify`, `/admin/*`.
  - **Live classes run on Zoom** (client's existing setup; decided Nov 2026). LiveKit stays as an optional `platform: "livekit"`. Laravel side: Zoom Server-to-Server OAuth app → create meeting per class with `settings.auto_recording = "cloud"` when "Record" is on → register each enrolled student as a registrant (unique join_url ⇒ attendance from `meeting.participant_joined/left` webhooks) → `recording.completed` webhook → download MP4 → ffmpeg HLS → `Storage::disk('videos')` → shows in Learn → Class recordings. Cloud recording needs a paid Zoom license on the host account. Mentorship (1:1) is never recorded by default.
  - Student portal tabs: Dashboard, Schedule, Attendance, Learn (Course videos + Class recordings), Assignments, Doubts (ask + my questions), Payments (+ GSTIN billing profile). Admin adds: Classes (Zoom, record toggle, host start), Course content (upload), Assignments (create + review), Doubts (answer).
  - **Student portal is "easy mode" for everyone** (many students are older / non-technical): base text 17px (`.portal-easy`), ≥48px tap targets, plain words, no icon-only controls, floating "Help/मदद" button (Call + WhatsApp, number from `content/site.ts` `brand.whatsapp`, still a TODO). **English / हिंदी** toggle: strings in `lib/i18n/dict.ts`, `useT()` on the client, cookie `rb_lang` read in the student layout. Any new student-facing text must go through the dictionary in both languages.
  - **Student portal matches the admin console's look** (client's choice): dark ink-950 sidebar with a red gradient active pill and the user card at the bottom, a top bar with language + Help + name chip, display-font headings, `card` = 24px radius, and one dark KPI tile per stat row. On phones the bottom tab bar is dark with a red active pill and Help floats bottom-right; on desktop Help sits in the top bar. Udemy-style lesson tabs (Overview / My notes / Questions / Files) live in `lesson-tabs.tsx`.
  - **Theme picker** (Colour button in student + admin top bars; on phones it lives on /student/profile). Parts:
    - **Ready looks** (one tap): Classic (Red-Black + Soft), Clean (White + Plain), Warm (Soft menu + Soft bg), Bold (Colour menu + Bright bg).
    - Accent colour (8 colours) → `html[data-accent]`.
    - Menu style → `html[data-nav]`: dark = Red-Black (default), light = White, soft = light tint of the accent, colour = deep accent sidebar with a white active pill.
    - Background → `html[data-bg]`: soft (default, two-hue wash via `.rb-canvas` on the content column), vivid = Bright, plain.

    Choices are saved in localStorage (`rb_accent`, `rb_nav`, `rb_bg`) and applied before paint by `ACCENT_BOOT_SCRIPT` (components/theme/accents.ts). Sidebars, drawer and the phone tab bar must use the `--nav-*` CSS variables (globals.css) with `.rb-nav-surface`, `.rb-nav-pill` (active pill) and `--nav-active-fg`, never fixed ink or white classes. Use `.rb-nav-dark-only` / `.rb-nav-light-only` for things that differ (the logo) and `.rb-nav-deco` for dark-only decoration. Dev gotcha: if `next dev` keeps serving old CSS after a globals.css edit, stop it, delete `web/.next/dev/cache/turbopack`, then restart on :3001.
  - **Design system (Nov 23 redesign, web + app, the user asked for a full UI/UX change):** fonts are **Poppins** for headings (`font-display`, has Devanagari) and **Inter** for text, Noto Sans Devanagari for Hindi text; Instrument Serif stays only for italic accents on marketing and the certificate. Every portal and admin page opens with the **Redbean band**: `PageHeader` in `components/portal/ui.tsx` and `components/admin/ui.tsx` is a dark card (ink to bean-950 to bean-800 gradient, two faded white beans, white title + sub); secondary buttons inside it turn white, segmented controls must carry `role="group"` to keep their own look. Section titles have a short red tick before them. Cards 24px radius. Red is for the primary action, active state and accents. (This bullet is the **classic** website look.)
  - **Website = app look (Nov 30):** `SITE_LOOK=kap` is now the default and matches the mobile app's KAP red-black: the classic shapes (dark band, dark menu, red pill, all `classic:` variants apply) with the app tokens in `html[data-look="kap"]` (globals.css): ink #0b0b0f, page/cream #f5f3f1, warm greys, band middle bean-950 #220b11, Urbanist (`--font-urbanist`, loaded in app/layout.tsx) for text and headings with medium body weight, soft canvas off. Keep it in step with `mobile/src/lib/brand.ts` KAP.
  - **Website look switch (Nov 23):** `SITE_LOOK` in `web/.env.local` (`kap` default since Nov 30, `ocean` = Look 9 blue, `classic` = the earlier Redbean red design above; restart the server after changing). `src/lib/site-look.ts` reads it and `app/layout.tsx` puts `html[data-look]`. In `globals.css`, `html[data-look="ocean"]` remaps the bean scale to Look 9 blue, ink to navy, cream to #f2f5fa, fonts to Manrope (`--font-manrope`), nav to navy with a solid blue pill, and turns the soft canvas off; `.rb-brand-red` puts the red back (used on the certificate preview). Shape differences use the Tailwind variants `ocean:` and `classic:` (e.g. `PageHeader` is a plain top in ocean, the dark band in classic; login faded beans get `ocean:hue-rotate-[226deg]`). New components must look right in both. The student/admin Colour picker still overrides the accent.
  - **App look = Look 9 "Ocean Blue"** (client picked it on Nov 23 from `design/app-looks-22/index.html` for the whole app; the website stays Redbean red). Tokens in `mobile/src/lib/brand.ts` (`brand.accent` #2156d9, `accentDark` #163c9c, `tint` #e6edfc, `ink` navy #0f1a2e, `bg` #f2f5fa, `line`, `muted`, ok/bad/warn pairs, `logoRed` only for the logo and certificate paper) and `font` (Manrope 400–800 via `@expo-google-fonts/manrope`; use the `font.*` names, never fontWeight). Kit `mobile/src/components/ui.tsx`: plain top (small line or Back on the left + white **Help** pill on the right, then a big title and muted line, no band), white cards radius 18 with a soft shadow, `Card dark` = solid navy, `SectionTitle` = small uppercase grey label + optional blue link, `RowGroup` (rows with thin dividers), `Segmented`, `Chips`, `IconBox`, `Button` variants primary/quiet/danger/onDark, `text.*` styles. Help pill calls `openHelp()` in `lib/notify.ts` (Call/WhatsApp once `EXPO_PUBLIC_SUPPORT_PHONE` is set, else opens Ask a question). Tab bar is drawn by hand in `(tabs)/_layout.tsx` (`tabBar` prop, `BottomTabBarProps` = state/emitter/navigateToTab): navy bar floating above the page, active tab a blue pill with icon + word; tab screens leave `TAB_SPACE` under their content (stack screens pass `back`). Screens follow the Look 9 mockups: Home = day plan (This week dots + today's timeline: classes, next class in navy with Join, Any time lesson, homework due) then progress and notices; Classes = Coming up/Past + type chips + agenda by day; Learn = Continue card + course rows; Homework = navy marks summary + status cards; More = navy profile card with 3 stats, grouped menu, Help card; Certificate = navy steps progress + step list; Login = centred white card with the bean mark, OTP boxes, "Step 1 of 2". Intro and welcome are recoloured navy/blue. `backdrop.tsx` was removed.
  - Student portal design kit: `components/portal/ui.tsx` (PageHeader, Section, StatusPill, EmptyState, ToggleRow). New student pages must use it. `/student/profile` holds details, certificate checklist, **text size** (cookie `rb_text`: md/lg/xl → root 17/19/21px via `.text-lg-ui`/`.text-xl-ui`), language and reminder toggles (WhatsApp/email, 1 day / 15 min). Avoid apostrophes inside comments in globals.css: Tailwind silently drops the rules after them.
  - **No skipping ahead in lesson videos**: lesson-player only lets students seek within what they've watched (`maxWatched`), shows a "You stopped here" line, and "Mark as done" needs 90% watched. Backend must enforce the same: progress heartbeats can't jump forward; completion only when coverage ≥ 90%.
  - "My classes" calendar is a custom month view (`components/portal/schedule-month.tsx`), not FullCalendar (the client found FullCalendar hard to use). `schedule-calendar.tsx` / `@fullcalendar/*` are unused leftovers. Student-facing dates use `useFmt()` (locale-aware, IST).
  - Calendars: attendance days green (present) / red (absent) / amber (marking); schedule calendar shows ✓ green / ✗ red for past classes. Red means "missed" only.
  - Admin analytics: `/admin/analytics` (business: revenue, dues, leads by source, batches, payment methods; learning: attendance by week, module completion, lesson drop-off, homework, at-risk students) and `/admin/students/[id]` full profile. Coaches see learning only; money is admin/super_admin only.
  - `/programs/cgr-mastery` has a Udemy-style overview right after the hero: "What you will learn", "Who this program is for", "Requirements", and a sticky "This program includes" card with the apply/investment CTAs (`components/marketing/course-includes.tsx`, copy in `content/site.ts` `program*`). The weekly-hours and "no prior experience" lines are placeholders to confirm with the client.
  - Responsive audit: `MSYS_NO_PATHCONV=1 BASE_URL=http://localhost:3001 node scripts/responsive-check.mjs <outDir> --widths=360,768,1440 --only=/a,/b`. Without MSYS_NO_PATHCONV, Git Bash rewrites the first `--only` path and skips it silently.
  - **Student portal look = D "Soft Friendly" (Dec 3, user picked it from `design/portal-looks/index.html`, looks A–D). This replaces the palette, dark menu and dark focus cards described in the "Student portal redesign" bullets below.**
    - Tokens in globals.css under `.portal-easy` (student only; admin keeps its look):
      - Font: Manrope.
      - Colours: page `#f5f6f8`, white cards, ink `#15171c`, muted `#616674`, red `#e11d2a` (bean-600) / `#c4121e` (bean-700).
      - Menu (no `data-nav` chosen): light pink `#fff4f4` with a white active pill and red text.
      - `--btn-glow` for red pill buttons.
      - A colour or menu style picked in the Colour menu still wins.
    - Kit in `components/portal/ui.tsx`:
      - `card`: white, no hard border, soft two-layer shadow, `rounded-3xl`.
      - `heroSoft`: the one "look here first" card, an accent-50 to white wash with dark text. Used by the dashboard Continue card, course and course-page heroes, and the profile header.
      - `btnPrimary` / `btnSecondary`: pill buttons, 48px+.
      - Inputs and inner panels are `rounded-2xl`, not pills.
    - Shell:
      - Red "Need help?" card with Call / WhatsApp at the bottom of the sidebar (`SidebarHelp`).
      - Top bar breadcrumb "Kitchen Auto Pilot / Page".
      - "Go to" tiles have coloured icon chips (red, sky, amber, emerald). The week chip is green.
  - **Student portal redesign (Dec 3, user asked for a clearer, professional dashboard):**
    - Palette: portal and admin (`.rb-themed`) use the website's warm neutrals: paper `#f6f3ee`, white cards, espresso ink, deeper default red `#c8161d`. A colour the student picks in the Colour menu still replaces the red.
    - Default dark menu: espresso `#14110f` with a flat solid red pill. No gradient, glow, grain or blur blob.
    - `PageHeader` (components/portal/ui.tsx) is now a plain page top (optional `eyebrow` line, title, one help line, actions on the right). The dark band is gone for students; admin keeps its own. `card` radius is 20px.
    - Dashboard (second pass, "too much blank space"): cards size by their own width with Tailwind container queries (`@container`, `@xl:` `@3xl:` `@4xl:`; rem is 17px+ in the portal, so @4xl ≈ 952px).
      - Header: greeting with the date line and the week chip inline next to the batch.
      - Continue card: photo · lesson (part, "Lesson 7 of 24", watched bar) · "Up next" (next 3 lessons). Up next sits below on narrower cards.
      - Progress card: big %, done/left, "Next goal" (first unfinished part). It becomes a wide strip when full width.
      - Top row is side by side only from `2xl`. "Go to" tiles get their own row up to 1535px, then sit above Notices. Notices | journey sit side by side only from `xl`.
      - The 16-week journey shows each part's lessons done (`parts` from `app/student/page.tsx`).
      - New `home` strings: `upNext`, `lessonOf`, `watchedOf`, `opensLater`, `partLessons`, `nextGoal`, `finishPart`.
      - Premium pass: the Continue card is the one dark focal card (espresso, white text, red button, dark "Up next" with lock icons). Everything else stays light.
      - `card` (portal ui.tsx) has a very soft two-layer shadow. `Section` titles no longer have the red tick (all portal pages).
      - Shortcut tiles: neutral icon that turns red on hover, arrow in a circle.
    - Every tab rebuilt on the same system (Dec 3, third pass):
      - Shell: content is centred at max 1440px (top bar too); the Colour picker lives only on My profile (Reading comfort); the top bar shows the page title, language, Help and the user.
      - Courses: big photo cards in 2 columns (type badge, Enrolled check, coach, videos · parts · learners, next-batch seats, price or Enrolled, one button). Tabs show counts. New strings `courses.parts`, `courses.viewDetails`.
      - Course details and the course page (`learn?course=`): dark hero with the course photo on its right half; content on the left, sticky card on the right (no duplicate photo).
      - My learning: one wide row per course (photo · title + "Up next" · % with bar and Continue). Container queries switch to 3 columns at `@4xl`.
      - My profile: dark header card (initials, name, batch, phone and email chips, Certificate + Ask a question buttons), then Reading comfort and My details on the left, the certificate steps, reminders and Log out on the right.
      - Certificates: each earned certificate is a wide card, with the preview on the left and the code, issued date (`certificates.issuedOn`) and Print/Copy on the right.
      - Ask a question and the lesson page keep their layout and take the new card and section styles.
  - **Marketing art direction (Dec 3, user: "look like a 20+ year designer made it, not AI"):**
    - Editorial and print-like. No glow blobs, grid backgrounds, glass chips, pulsing dots, gradient or italic-serif accent words, or rings around photos.
    - Palette scoped to the public site with `.mk` on `app/(marketing)/layout.tsx` (globals.css): paper `#f5f1ea` (cream-50), espresso ink `#14110f` (ink-950), brand red `#c8161d` (bean-600), turmeric (gold) only for tiny details. Ocean keeps its blue.
    - Font: Schibsted Grotesk (`--font-schibsted`) for headings and text on the public site only.
    - Buttons on the public site are 10px-radius rectangles (solid red, or an ink outline), not glowing pills.
    - The navbar is a full-width bar: dark text on pages listed in `LIGHT_TOP` (navbar.tsx), white text on pages that still open with a dark band.
    - Whole public site follows it (Dec 3, second pass):
      - One container everywhere (`max-w-7xl px-5 sm:px-8`), sections `py-16 sm:py-20 lg:py-24`, one radius (`rounded-2xl`).
      - No glow blobs, grain or dot grid.
      - `SectionHead` = hairline + label, title on 7 of 12 columns, help line on the other 5.
      - Buttons come from `components/marketing/mk-button.tsx` (`MkButton`: primary / outline / outlineLight / light).
      - How to join and FAQ are ruled lists. The coach photo has a plain caption. The footer has no giant wordmark.
  - **Home redesign (Dec 3):**
    - Section order: split hero (MD Sir photo, proof counters, sector strip) → CGR pillars as "problem → fix" (`pillars[].problem`) → sectors (swipe on phones) → curriculum (16-week overview bar + module cards, swipe on phones) → bento benefits → Coach with the awards marquee → How to join (`joinSteps`) → Who it is for / not for (`programNotFor`) → FAQ cards → apply card on dark → `StickyApplyBar` (phones; hides at #apply).
    - Background rhythm alternates dark and light. Red is kept for actions and accents; the pink-to-gold `text-gradient-bean` is no longer used on marketing.
    - `Reveal`, `Stagger` and `SplitWords` reveal through `useRevealed` (a position check on every scroll), not `whileInView`, so fast scrolls and page-capture tools no longer leave sections blank.
    - `portal-preview.tsx`, `PortalShowcase`, `Stories` and `CommunityPhoto` were removed.
  - Landing page uses real photos from redbeanhospitality.com in `public/photos/` (sectors, community group, awards). MD Sir photos now exist (`public/photos/md-bobby-singh.webp`, `md-bobby-singh-full.webp`, `md-training.webp`, taken from the bobbysingh.in bundle); the marketing Coach section still has a placeholder.
  - **Admin CRUD everywhere**: leads, students, batches, payments (delete = super_admin only), classes (edit / cancel), assignments, doubts (edit answer / delete) and courses (edit at `/admin/courses/[slug]/edit`, publish / unpublish, delete). Server actions in `lib/actions/admin-crud.ts` (zod + `requireRole`), shared modal / fields / confirm-delete / row buttons in `components/admin/crud.tsx`. Mock edits are overlays in `mock-store.ts` (`applyOverlay`, `courseOverrides`, `deletedCourses`…). Built-in courses edit details + photo only; the CGR program can't be deleted or unpublished.
  - **Course photos**: `Course.cover` is a `/photos/...` path, picked from `COVER_LIBRARY` in `lib/course-covers.ts` (`isSafeCover` rejects anything else). Shown on admin course cards, the builder, and the student Learn page.
  - **Theme colours** (student + admin): see "Theme picker" above. The CSS remaps `--color-bean-*` under `.rb-themed`, so login and marketing stay Redbean red.
  - Login left panel (and the app launch intro `mobile/src/components/brand-intro.tsx`, same layout): small white logo on top, **MD Sir's photo** (`/photos/md-bobby-singh.webp`) in the middle of a dashed orbit with the **KAP and SAP** course photos (`course-kap.webp`, `course-sap.webp`) slowly going round him, a "Bobby Singh · MD, Red Bean Hospitality" pill, the title, two course cards (KAP, SAP) and the proof strip; the background is MD Sir teaching a hall (`md-training.webp`). Data in `web/src/components/auth/course.ts` (`MD`, `ENTRANCE_COURSES`, `AUTH_PHOTO`). Photos come from bobbysingh.in and are also in `mobile/assets/photos`. The orbit turns once a minute (`.rb-orbit` / `.rb-orbit-counter`, off under reduced motion). Phones get a photo banner with MD Sir's face. The intro has a compact layout under 680 px height.
  - Mock mutations persist in an in-memory store (`lib/api/mock-store.ts`, globalThis) so admin ↔ student flows work in the demo; resets on server restart.
  - Mock data is time-relative → data functions call `await connection()` before `new Date()` (required under Cache Components).
- `backend/` — Laravel 13 + Sanctum, started Nov 2026. PHP 8.4 (winget) + `~/bin/composer.phar` on the dev machine; no Docker needed locally. Dev DB is SQLite (`DB_CONNECTION=sqlite`); switch `.env` to Postgres (pdo_pgsql is enabled in php.ini) when Postgres is installed. Run: `php artisan serve --port=8000`, tests: `php artisan test` (22 pass).
  - Built: users (roles student/coach/admin/super_admin, phone E.164 + email, passwordless students), leads, OTP service (`app/Services/Otp`, cache-backed, hashed, 5 min / 5 attempts / 30 s resend, `OtpSender` interface with log driver, `OTP_FIXED_CODE=123456` ignored in production), endpoints under `/api/v1`: `POST /leads`, `POST /auth/otp/request|verify`, `POST /auth/register/otp|verify`, `POST /auth/admin/login`, `POST /auth/logout`, `GET /me`. Responses use the `{ data }` envelope the web `apiFetch` unwraps. Super admin is seeded from `SUPER_ADMIN_*` in `backend/.env` (gitignored).
  - Academy tables + endpoints (Nov 21): programs, program_modules, lessons, batches, enrollments, class_sessions, attendances, lesson_progress. `GET /programs`, `/programs/{slug}` (public), `/programs/{slug}/modules` (enrolled or team; lessons lock by batch week or `release_at`; never returns a video URL), `/my/enrollments` (progressPct, attendancePct, currentWeek), `/my/schedule?from&to&batch&type`, `/sessions/{id}`. Session status (scheduled/live/completed/cancelled) is computed from the clock in `ClassSession::status()`. `ProgramSeeder` always seeds the CGR curriculum; `DemoSeeder` (local env only) adds Bobby/Anjali, a running batch, classes around today, attendance, lesson progress, `Demo Student` (+919999900001) and enrols the super admin. 34 tests pass.
  - Verified live (headless Chrome, `API_URL=http://127.0.0.1:8000/api/v1` on the web dev server): OTP login with 123456, then `/student/schedule` and `/student/attendance` render real Laravel data. `/student` still crashes live because the endpoints below are missing. `web/.env.local` keeps `API_URL` empty (mock mode); pass `API_URL=... npx next dev -p 3001` to try live. Only one `next dev` per project, so stop the mock one first.
  - Student endpoints (Nov 21): `/my/payments` (installments, status derived from dates), `/my/announcements`, `/my/assignments` + `POST /assignments/{id}/submissions`, `/my/doubts` (GET/POST), `/my/billing-profile` (GET/PUT, GSTIN validated), `/my/reminder-prefs` (GET/PUT), `/my/courses` (empty for now), `POST /sessions/{id}/join` (10-minute window, needs `class_sessions.join_url`), `POST /lessons/{id}/progress` + `/complete` (no-skip rule enforced server-side: furthest point can only advance with real time, done needs 90%). 50 tests pass. With `API_URL` set, every student page in the web portal renders from Laravel with no errors.
  - Security: the fixed dev OTP (`OTP_FIXED_CODE`) never applies to team accounts (admin/coach/super admin), so a public tunnel cannot be used to become an admin. `APP_DEBUG` must be false whenever the API is reachable from outside. In live mode use `Demo Student` (9999900001, code 123456); the super admin's code only appears in `backend/storage/logs/laravel.log` until Brevo/WhatsApp senders exist. Web mock mode still has the direct-login bypass.
  - Off-network testing: `cloudflared` (winget) quick tunnels (`cloudflared tunnel --url http://127.0.0.1:8000`) give a temporary public https URL for the API; put it in `mobile/.env`. Expo's own `--tunnel` needs an Expo account login. For Expo Go over a Cloudflare tunnel use `EXPO_PACKAGER_PROXY_URL=<https url of a tunnel to :8081> npx expo start` and open `exps://<host>` (not verified end to end). Tunnel URLs change every run and die with the process; real use needs the Hostinger/Coolify deploy.
  - Same Wi-Fi testing (Nov 30, preferred): the tunnel is very slow when the uplink is busy (7.6 MB bundle took 4 min at 32 KB/s). With the PC on a Private Wi-Fi network, run `node mobile/scripts/lan-api-proxy.cjs` (0.0.0.0:8011 → Laravel :8010; Windows Firewall allows Node but not PHP on Private), set `EXPO_PUBLIC_API_URL=http://<pc-ip>:8011/api/v1` in `mobile/.env`, and start `REACT_NATIVE_PACKAGER_HOSTNAME=<pc-ip> npx expo start --lan` (no EXPO_PACKAGER_PROXY_URL). QR = `exp://<pc-ip>:8081`; the phone must be on the same Wi-Fi.
  - Lesson video (Nov 21): `GET /lessons/{id}/stream` returns a 30-minute signed URL (`URL::temporarySignedRoute`) to `GET /lessons/{id}/video`, served from `Storage::disk('videos')` (`storage/app/private/videos`, never public) with Range support. `ProgramSeeder` gives every video lesson the same 45 s `demo-lesson.mp4` (made with headless Chrome MediaRecorder, H.264 so iPhones can play it) and `duration_sec=45`, so the full watch / no-skip / done flow takes under a minute. `trustProxies(at: '*')` is set so signed URLs use the public https host behind Cloudflare/Traefik; narrow it in production. 52 tests pass.
  - Short courses (Nov 21): `programs.kind` = `program` (cohort, needs a batch) or `short` (self-paced, any signed-in student, nothing locked by week), `programs.coach_id`. `ProgramSeeder` seeds Kitchen Costing Masterclass, HACCP & Food Safety Essentials and Winning Your First Hospital Contract; `GET /my/courses?kind=short` returns them in the web `Course` shape with the student's progress; `/programs/{slug}/modules` and the lesson endpoints allow them without an enrollment. `GET /programs` lists cohort programs only. 53 tests pass.
  - Web marketing footer has brand-coloured social buttons (`components/marketing/social-links.tsx`, react-icons/fa6): Instagram gradient, Facebook #1877F2, YouTube #FF0000, LinkedIn #0A66C2, X #000.
  - Certificates (Nov 21): `certificates` table (unique `RB-XXXXXXXX` code, printed name and course kept at issue, `revoked_at`) + `enrollments.final_passed_at`. `CertificateService` issues one the first time every step is met: cohort program = attendance 75%+, every lesson done, every homework sent, final test passed (coach sets it via `POST /admin/enrollments/{id}/final-passed`); short course = every lesson done. `GET /my/certificates`, public `GET /api/v1/certificates/{code}` (JSON verify, no contact details) and web route `/certificates/{code}` (Blade page `resources/views/certificates/show.blade.php`: A4 landscape, QR via chillerlan/php-qrcode, Print / Save as PDF, withdrawn banner). 60 tests pass.
  - Certificate screens: web `/student/certificate` (`components/portal/certificates-view.tsx`, nav item replaces the old Coming soon entry; certificate preview always in English; mock mode prints the preview, live mode opens the Laravel page; print CSS `.rb-printing` / `@page rb-cert`), app `src/app/certificates.tsx` (linked from Home quick links and More; Open and download opens the Laravel page, Share sends the verify link). EN/HI strings in `dict.ts` `certificates`.
  - Admin endpoints (Nov 25), under `/api/v1/admin`, shapes = `web/src/lib/types.ts`, bodies camelCase like the web sends (batch, coach, student and program come **by name**, not id):
    - Access: `EnsureRole` middleware, alias `role` (any team member) and `role:admin,super_admin`. Coaches can read overview (money fields 0), leads, students (profile without payments), batches, learning analytics, doubts, sessions, coaches; everything else (writes, payments, business analytics) is admin/super admin; deleting a payment is super admin only. Inactive team members get 403.
    - Read: `overview`, `analytics/business`, `analytics/learning`, `leads`, `students`, `students/{id}` (full StudentProfile), `batches`, `payments`, `coaches`, `doubts` (read only), `sessions` (read only).
    - Write: POST/PATCH/DELETE `leads`, `students`, `batches`, `payments`. PATCH accepts partial bodies (the lead status dropdown sends just `{ status }`). Form Requests in `app/Http/Requests/Admin/*`.
    - Rules: a student with money on record can't be deleted (set Cancelled); a batch with students can't be deleted and seats can't go below the students in it; GST is always worked out on the server (18%).
    - New tables: `payments` (ledger: amount, gst, method, status captured/pending/failed/refunded, invoice_no, razorpay ids, paid_at, recorded_by), `leads.city`, `enrollments.fee_total` (null = batch price). `App\Services\PaymentLedger`: a captured payment gets an invoice number `RBH/26-27/0001` (per Indian financial year) and pays the oldest open instalment it covers; refunded/failed/deleted opens it again. Razorpay should go through the same service. `App\Services\AdminStats` builds the rows and works out progress/attendance in bulk with the same rules as the student app.
    - `DemoSeeder::seedAdmin` (runs once, when there are no payments): 4 more students with different attendance and late fees, Batch 08 (upcoming), payments for every paid instalment, one refund, 8 leads (two match students, so the funnel shows conversions).
    - Verified live: web on `API_URL=http://127.0.0.1:8000/api/v1` renders `/admin`, `/admin/analytics`, leads, students, student profile, batches and payments from Laravel with no errors (create/edit buttons not clicked through in the browser; the API tests cover them). 84 backend tests pass.
  - Still to build: admin sessions create/edit (Zoom), assignments, course content, doubt answers, `/admin/leads/{id}/payment-link`, Razorpay orders + webhook, Zoom meetings/webhooks/recordings (fills `join_url`, attendances, recording_*), `/lessons/{id}/stream` signed HLS, Brevo + WhatsApp OTP/reminder senders, Filament, Postgres + Redis, deploy, mobile lesson player / assignments / doubts screens. Response keys must be camelCase to match `web/src/lib/types.ts`.
  - **Business community (Nov 28)**, modelled on the community app the client showed (Bada Business Community screenshots), red-black gradient look, under Kitchen Auto Pilot branding:
    - Tables: `posts` (kind post/poll/news, topic, image_path, is_pinned, is_hidden, likes_count, comments_count), `post_likes`, `post_comments`, `poll_options`, `poll_votes`, `post_reports`, `follows`, `referrals`, `shorts` + `short_likes` (videos on the private `videos` disk, signed URLs), `conversations` + `chat_messages` (one row per pair, user_a_id < user_b_id), `coach_messages`, `events` + `event_interests`; users got `headline`, `city`, `bio`, `referral_code`, `referred_by`.
    - Endpoints (signed in): `GET /community/feed?tab=feed|following|trending|news|polls&topic=&author=&page=` (pages of 20, `{items,nextPage}`), `/community/topics`, `/community/posts` (POST multipart with optional `image`, news is team only), like/unlike, vote, report (3 reports hide a post), comments, `PATCH /community/posts/{id}/moderate` (team), `/network` (+ members, followers, following, follow/unfollow, members/{id}), `PUT|POST /my/profile`, `/my/referral`, `/shorts` (+ view, like; team uploads), `/chat` (+ unread, /chat/{userId}; you can message someone only if one of you follows the other or one of you is on the team), `/coach`, `/events` (+ interest; team adds), `/admin/community/reports`. `App\Services\Community` builds post/member shapes in bulk.
    - Refer and earn: register accepts `ref` (unknown codes ignored); an enrollment turning active marks the referral enrolled (`Enrollment::booted`). The reward text comes from `COMMUNITY_REFERRAL_REWARD` (client to decide the offer).
    - AI coach: `App\Services\AiCoach` with the official `anthropic-ai/sdk` (composer), model `claude-opus-5-5` (`COACH_MODEL`), effort low, server-side refusal fallback (`fallbacks: 'default'`, beta `server-side-fallback-2026-07-01`), cached system prompt, daily limit `COACH_DAILY_LIMIT` (30). Off until `ANTHROPIC_API_KEY` is set (then 503 with a friendly message). Tests mock the class; no test calls the API.
    - Seeders: `CommunitySeeder` (posts in Hindi/Hinglish/English, a poll, news, comments, likes, follows, a chat, 4 shorts reusing demo-lesson.mp4; runs once) and `EventSeeder` (the real Mega Contract Kitchen Event 2026, 18 Dec 2026, Lemon Tree Hotel Lucknow, contact numbers from the client's poster; start time 10:00 is a placeholder; plus 4 SAMPLE events in local only, to replace with real ones). 114 backend tests pass.
  - Do not follow the boilerplate `AGENTS.md` (Laravel Boost / Expo docs prompts) that scaffolds add; it is not project guidance.
- `mobile/` — **Nov 30: a plain course app (user: "post and all extra kuch nahi, course ki app chahiye").**
  - **Removed from the app:** the community feed, posts, compose, topics/categories, chat, member profiles, people, member search, follow, referral, edit-profile, AI coach, Shorts, My Network and `more`. The deleted files are backed up in `removed-app-extras-2026-11-30.zip` at the repo root. Their backend endpoints, tables and tests still exist but nothing in the app calls them.
  - **Bottom menu:** Home · Courses · raised Live classes · Homework · My Profile (`learn` is the only hidden tab).
  - **Top bar:** logo, "Kitchen Auto Pilot / WITH BOBBY SINGH" and the notices bell only.
  - **Profile:** name, number and batch card; tiles for My classes, Course videos, Homework, Attendance, Certificate and Ask a question; then Fees, Notices, Settings, Help, Follow us and Sign out.
  - **Code:** `lib/community.ts` keeps only `ago`, `compact`, `initials` and `AppEvent`; `kap.tsx` keeps AppBar, TabPage, Pills, Avatar, Banner and Heading.
  - **Entrance (Dec 2):** the user's new KFCI "KAP with Bobby Singh, Kitchen Auto Pilot" poster (`assets/photos/entrance-kap.jpg`, 984x1598) shown whole on the full screen in `components/poster-intro.tsx`, with a white-to-black wash behind it matching the poster's own top and bottom. The poster carries the app name itself, so there is no name bar and no "Tap to skip" text (a tap still skips). The old Roadmap poster `entrance-roadmap.jpg` is no longer used.
  - The notes below describe the earlier community layout; treat the removed parts as history.
- `mobile/` — **Nov 28 redesign (community app layout, red-black):** `EXPO_PUBLIC_APP_LOOK` = `kap` (default, red-black tokens in `lib/brand.ts`; `isRoyal` is true for kap and royal because both have a coloured band), `royal`, `ocean`. Bottom menu (`(tabs)/_layout.tsx`, absolute dark bar): Home · Courses · raised red Shorts button · My Network · My Profile; `classes`, `learn`, `homework`, `more` are hidden tabs (`href: null`) still opened from Courses/Profile. Tab pages use `TabPage` + `AppBar` from `components/kap.tsx` (red-black top bar with logo, search, notices bell, chat with unread badge) and `Pills`; also `PostCard`, `Avatar`, `FollowButton`, `Composer`, `Banner`, `Heading`. Home = Upcoming events slider (`components/events-strip.tsx`) then Feed / Topics / News / Trending / Polls with composer and Refer-and-earn banner (the live-class strip was removed at the client's request). Courses = Explore (banner, 6 dark tiles, popular courses side-scroll) / My Courses / LIVE Session + floating AI Coach button. Shorts = full-screen vertical videos (expo-video). New stack screens: `post/[id]`, `compose` (post / poll / team news, photo via expo-image-picker), `chat`, `chat/[id]`, `coach`, `referral`, `member/[id]`, `people`, `search`, `notices`, `edit-profile`, `event/[id]`. Types in `lib/community.ts`; `useWrite` takes PATCH/DELETE and `useUpload` sends FormData. 40 more Ionicons were generated into `icon-data.ts` from `web/node_modules/react-icons/io5` (scratchpad script gen-icons.mjs). **Home (Nov 28, client's order, nothing else on it):** events slider → Featured courses (cover, price + 18% GST, next batch and seats, View details → `course-info/[slug]` sales page with a sticky Buy now bar; enrolled = Open course) → Free videos (latest uploads from MD Sir's YouTube channel, opens YouTube) → "What our partners say" (real partner testimonial videos from the channel, list in `backend/config/home.php`) → Life story (AI short film; shows "Coming soon" until `HOME_STORY_YOUTUBE_ID` is set). Backend `HomeController`: `GET /home`, `GET /home/courses/{slug}`, `POST /home/courses/{slug}/buy` (creates one lead, source App, per day; Razorpay checkout replaces it later). Videos come from the public channel RSS feed (no API key), cached 3 h (10 min after a failure). `programs` got `price`, `mrp`, `sales` (learn / includes / audience) and `is_featured`; a cohort program sells at its next upcoming batch's price. **Prices are placeholders** (KAP ₹1,50,000, SAP ₹9,999) until the client confirms; SAP is still open to every signed-in student until payments are live. Mobile types and `buyCourse` / `openVideo` are in `lib/home.ts`. The old feed (pills, composer, refer banner, categories) moved to the stack screen `app/community.tsx` (Profile → Community; `TabPage back`). Dev machine: PHP had no CA bundle (cURL error 60 on every https call); `curl.cainfo`/`openssl.cafile` in the winget php.ini now point to `cacert.pem` next to php.exe.
  - **Other tabs in the community-app style (Nov 30):** every course and class card keeps the photo on the left (the client's rule), and Courses shows only courses.
    - **Courses:** Explore = flagship banner, then "Top courses" as `CourseTile` cards (`components/media-cards.tsx`: LIVE / SELF-PACED badge, coach, videos · total time, "N learning", price or Enrolled, red View/Open), then Continue learning. My Courses = rows with progress and a red "View course" pill. LIVE Session = photo-left class cards (`classPhoto`) with Join and a "See all classes" link.
    - **Live classes** (centre tab) uses `TabPage` with Coming up / Past classes pills.
    - **My Network:** "People you may know" is a side-scrolling row of member cards.
    - `GET /home` course rows now include `durationSec` (sum of lesson lengths) and `learners` (batch students, or anyone who started a self-paced lesson). `VideoCard` / `VideoThumb` are shared by Home and live in `media-cards.tsx`.
    - Pill icons are wrapped in a View so they paint above the active gradient on web.
  - Home categories (Nov 28, now on /community): "Explore by business" grid of 8 dark tiles (`components/categories.tsx`, list `CATEGORIES` in `lib/community.ts`, each tied to a post topic) opens `category/[name]` (blurb, Write a post → `/compose?topic=`, Ask AI Coach → `/coach?q=`, that topic's shorts via `GET /shorts?topic=`, its posts). `CommunitySeeder::categoryPosts()` tops up demo posts per topic and is safe to run again. Still to do: the start screen with Bobby Singh's photo (no photo in the project yet), real event posters.
- `mobile/` (earlier notes) — Expo SDK 58 + expo-router (Nov 2026). Everything works against the Laravel API with demo data. Tabs (`src/app/(tabs)/`, Ionicons + plain-word labels): Home (week, stats, join class, carry on learning, notices), Classes (Join in the 10-minute window), Learn (modules, lock/done states), Homework, More (profile, links, Follow Redbean social buttons, sign out). Stack screens: `lesson/[id]` (expo-video player with no native controls: seeks only inside watched range, resumes where stopped, heartbeats to `/lessons/{id}/progress`, Mark as done at 90%), `assignment/[id]` (submit/redo), `doubts` (ask + answers), `attendance`, `fees`, `settings` (reminder toggles, GST profile). Design kit in `src/components/ui.tsx` (Screen with 640px max width + safe areas, Card, Row, Stat, Field, ToggleRow, Pill, Button); `src/components/social-buttons.tsx` + `src/lib/social.ts` use each network's official colour (Instagram gradient via expo-linear-gradient) and the client's real profile URLs from redbeanhospitality.com. Token via `src/lib/storage.ts` (SecureStore on phones, localStorage on web). `tsc` clean. Tested in the browser build (390/360/320 widths) with Playwright; phones/emulators not tested by me. After adding routes, restart `expo start` so `.expo/types/router.d.ts` regenerates before `tsc`. Login and register (`src/components/auth-form.tsx`, routes `/login` `/register`): Look 9 card login with email-or-WhatsApp field + badge, Remember me, 6-box OTP with resend timer, create-account link; the demo-mode hint shows only when `__DEV__`. Learn tab (`(tabs)/learn.tsx`) lists the cohort program and the self-paced short courses as photo rows; `course/[slug].tsx` shows a course's parts and lessons. Cover photos are served by Laravel from `backend/public/photos` and built with `src/lib/assets.ts`. Tab labels shrink a little under 380/345 px so Homework never cuts. Icons (Nov 21): no icon fonts. `src/components/icon.tsx` draws inline SVGs with react-native-svg (`icon.web.tsx` puts the same SVG in the page on web); the SVG strings in `icon-data.ts` are generated from the official Ionicons 7 files (strip `data-name`/`class` attributes or react-native-web warns). Font-based `@expo/vector-icons` left blank tab icons on a real phone in Expo Go. Add a new icon by adding its Ionicons name to the generator list and regenerating. Opening (Nov 23): app name `Red Bean Hospitality`; native splash is navy `#0f1a2e` with the white logo (`assets/images/splash-icon.png` = `redbean-logo-white.png`, imageWidth 130), icon is the full logo on cream. `components/brand-intro.tsx` runs on every launch (~3.6 s, tap to skip) and copies the web login brand panel (`web/src/components/auth/brand-panel.tsx`): workshop photo under a navy-to-blue tint (was dark red before Look 9), faded white beans, white logo with no white circle behind it inside a dashed orbit, 4 sector photos with labels slowly orbiting, Redbean Academy title, flagship course card, proof strip. Same layout as the website panel, Ocean Blue colours. Signed-out users land on `app/welcome.tsx` (Red Bean Hospitality intro: hero photo, stats, about, 4 sectors, CGR program, coach, app features, awards, socials, sticky Sign in / Create account) via `Stack.Protected redirectTo="/welcome"`; login has an About Red Bean back link. Photos for it are bundled in `mobile/assets/photos`. Expo Go shows its own white loader (icon + name) on every reload before our JS runs; that cannot be changed in Expo Go, a real build starts on our navy splash. Add icons to `icon-data.ts` by pasting the Ionicons 7 SVG (escaped) by hand; `time-outline` was added that way.
- `packages/shared/` — placeholder; types live in `web/src/lib/types.ts` for now and move here when mobile starts.

---

## 1. What we are building

A **student learning portal + mobile app for Red Bean Hospitality**, where **Mr. Bobby Singh** (MD of Red Bean Hospitality, contract food business coach) runs his training programs online.

- Brand / coach reference: https://bobbysingh.in and https://bobbysingh.in/crmp
- Portal reference (UX): Overbooked Academy student portal — https://student-new.overbookedacademy.com/student/schedule

### What Bobby Singh offers
- India's business coach for **contract food entrepreneurs**: 20+ years, 350+ success stories, Shark Tank India alumnus.
- Flagship: **CGR / Food Contract Mastery Program** (aka **CMS — Cost-plus Management System — Mastery Program**), a **4-month practical workshop**.
  - CGR pillars: Cash, Growth, Royalty
  - 4 sectors: Corporate, Hospitals, Institutions, Industries
  - 4-month Healthcare F&B Consultancy curriculum:
    - Month 1 (Weeks 1–4) Healthcare Infrastructure: kitchen layout, equipment, budgeting, workflow
    - Month 2 (Weeks 5–8) Compliance & Standards: NABH, HACCP, food safety, regulatory compliance
    - Month 3 (Weeks 9–12) Operations Management: staff, inventory and supply chain, cost control, performance monitoring
    - Month 4 (Weeks 13–16) Patient Care Integration: clinical nutrition, therapeutic diets, patient meal service, QA
    - Business Development (ongoing): contract negotiation, client acquisition, proposals, scaling
    - Certification & Practice (final): live project, case studies, certification assessment, mentorship
  - Benefits: webinars and events, MD Sir assistance (direct mentorship), business coach, RFC CRM, social media content support, discipline classes, training and education
- Site has an "Apply for CGR Workshop" lead form (name, email, phone, business goals) and a "Get Investment Details" CTA.

App must support: cohort/batch-based multi-month programs, weekly live classes, recorded lessons, webinars/events, mentorship sessions with the MD, assessments + certification, and a lead/application funnel.

## 2. Reference: Overbooked Academy portal

Login UX to copy (with Redbean colours, not purple):
- Split layout: left ~45% brand gradient panel with soft circles + dot pattern, logo centered, "© year" at bottom. Right is white.
- "Welcome back" / "Sign in with your email or WhatsApp number"
- Single input: email OR WhatsApp number; "Remember me"; "Continue with OTP →" disabled until valid.
- Passwordless: identifier → OTP → redirect back to requested page.

Schedule page features: Day/Week/Month + list views; class card (title, coach, IST time, duration, batch, type, status badge); Join enabled from 10 min before start (server-validated); recording link after class; attendance auto-tracked; reminders 1 day + 15 min (WhatsApp + push); Add to Google Calendar (.ics); filters by program/batch/type.

## 3. Tech stack (decided)

| Layer | Choice |
|---|---|
| Web (marketing + student portal) | Next.js (App Router) + TypeScript + Tailwind + shadcn-style components |
| Mobile | React Native (Expo) + Expo Router + TypeScript |
| Backend API | Laravel + Sanctum |
| Admin | Filament |
| DB | PostgreSQL |
| Cache / queues / OTP | Redis |
| Realtime | Laravel Reverb |
| Live classes | LiveKit (self-hosted) |
| Recorded videos | VPS (HLS via ffmpeg) behind `Storage::disk('videos')`, R2 later |
| Email OTP | Brevo |
| WhatsApp OTP + reminders | Meta WhatsApp Cloud API |
| Payments | Razorpay |
| Push | Firebase Cloud Messaging |
| Calendar UI | FullCalendar (MIT) |
| Deployment | Coolify (Docker) on Hostinger KVM 4 (Mumbai) |

Why: Laravel (dev has 2.5y exp), Expo (shares TS with Next), Postgres (relational data), Next (SEO), self-hosted LiveKit (no per-minute fees).

## 4. Hosting
Hostinger KVM 4 (4 vCPU, 16 GB, 200 GB NVMe), everything via Coolify. ~100–150 concurrent WebRTC students per server; use Egress HLS / LiveKit Cloud / YouTube Live for larger webinars. Move videos to R2 at 70% disk or 50–100 GB. Daily off-server Postgres backups.

## 5. Roles
Student · Coach/Trainer · Admin (Redbean team, Filament) · Super admin (Bobby Singh).

## 6. Modules
MVP: OTP auth · Programs & batches · Applications/leads · Razorpay payments (full / instalments, GST invoice, coupons) · Schedule · Live classes (LiveKit, join tokens, coach controls, Egress recording) · Recorded lessons (HLS 360p/720p, signed URLs, resume) · Attendance (LiveKit webhooks) · Notifications (WhatsApp, FCM, email, in-app) · Student dashboard · Filament admin + reports.
Phase 2: assignments, quizzes + certificate PDF with QR, mentorship booking, webinars/events, resources library, announcements + community chat, success stories.

## 7. Core tables
```
users(id, name, email, phone, role, avatar, is_active, timestamps)
otp_codes -> Redis (hashed code, attempts, expires_at)
devices(id, user_id, fcm_token, platform)
leads(id, name, email, phone, business_goals, source, status, assigned_to, notes, timestamps)
programs(id, title, slug, description, duration_weeks, thumbnail, is_published)
program_modules(id, program_id, title, order, week_from, week_to)
lessons(id, module_id, title, type[video|pdf|live], video_path, duration_sec, order, is_preview)
batches(id, program_id, name, start_date, end_date, seats, coach_id, price, status)
enrollments(id, user_id, batch_id, status[pending|active|completed|cancelled], enrolled_at)
class_sessions(id, batch_id, lesson_id?, title, type[live|webinar|mentorship], coach_id,
               starts_at, ends_at, livekit_room, status, recording_path)
attendances(id, class_session_id, user_id, joined_at, left_at, duration_sec)
lesson_progress(id, user_id, lesson_id, watched_sec, completed_at)
payments(id, user_id, enrollment_id, razorpay_order_id, razorpay_payment_id, amount, gst,
         status, invoice_no, paid_at)
installments(id, enrollment_id, due_date, amount, status, payment_id)
coupons(id, code, type, value, max_uses, valid_till)
notifications (Laravel default)
```

## 8. API (`/api/v1`)
```
POST /auth/otp/request {identifier}
POST /auth/otp/verify  {identifier, code} -> token
POST /auth/logout
GET  /me
POST /leads
GET  /programs, /programs/{slug}
GET  /my/enrollments
GET  /my/schedule?from=&to=&batch=&type=
GET  /sessions/{id}
POST /sessions/{id}/join   -> LiveKit token (enrolled + within window)
GET  /lessons/{id}/stream  -> signed HLS URL
POST /lessons/{id}/progress
POST /payments/order
POST /webhooks/razorpay
POST /webhooks/livekit
POST /devices
```

## 9. Implementation rules
- Always `Storage::disk('videos')`; store relative paths, never full URLs.
- Videos never public; short-lived signed URLs after enrollment check.
- OTP: 6 digits, 5-min expiry, max 5 attempts, rate-limit per identifier + IP, hashed in Redis.
- Verify Razorpay + LiveKit webhook signatures; idempotent handlers.
- Store UTC, display Asia/Kolkata.
- Join window decided by server (`starts_at - 10min` → `ends_at`).
- Mobile: LiveKit RN + Razorpay need an Expo dev build.
- Check Play/App Store rules on selling courses in-app (buy on web, consume in app).
- TS strict; Laravel Form Requests + API Resources + Policies; feature tests for auth, payments, join-token, webhooks.
- Respect `prefers-reduced-motion` in every animation.

## 10. Repo structure
```
backend/  web/  mobile/  packages/shared/  infra/
```

## 11. Build order
1. Backend foundation (Laravel, Postgres, Redis, OTP auth, roles, Filament)
2. Web: marketing pages, apply form, OTP login, student dashboard  ← started here (UI first, mock data)
3. Payments  4. Schedule + live classes  5. Recorded lessons  6. Notifications  7. Mobile  8. Phase 2

## 12. Budget
Launch (web + Android) ≈ ₹34–35k incl. VPS; 4-year total ≈ ₹1.2 lakh (≈ ₹1.55 lakh with iOS).
