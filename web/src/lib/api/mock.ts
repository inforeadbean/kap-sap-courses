import "server-only";
import type {
  Announcement,
  ClassSession,
  Coach,
  Course,
  Enrollment,
  PaymentSummary,
  ProgramModule,
  User,
} from "../types";
import { COURSE_KAP, COURSE_SAP, kapCurriculum as curriculum } from "@/content/site";

/**
 * Deterministic mock data, generated relative to "now" so the portal always has
 * a live class, past recordings and upcoming sessions to show.
 * Replaced by the Laravel API once API_URL is set (see ./client.ts).
 */

const bobby: Coach = { id: 1, name: "Bobby Singh", title: "MD, Red Bean Hospitality" };
const coachA: Coach = { id: 2, name: "Coach Anjali", title: "Operations coach" };

/** Everyone who can be named as a course coach (admin "create course" picker). */
export function mockCoaches(): Coach[] {
  return [bobby, coachA];
}

const PROGRAM = "Kitchen Auto Pilot";
const BATCH = { id: 7, name: "Batch 07 · Oct 2026" };
const IST_OFFSET_MIN = 330;

/** Midnight IST of the day containing `d`, as a UTC Date. */
function istMidnight(d: Date) {
  const ist = new Date(d.getTime() + IST_OFFSET_MIN * 60_000);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - IST_OFFSET_MIN * 60_000);
}

function at(dayOffset: number, hourIst: number, minute = 0, base = new Date()) {
  const m = istMidnight(base);
  return new Date(m.getTime() + dayOffset * 86_400_000 + (hourIst * 60 + minute) * 60_000);
}

const BATCH_START = (now: Date) => at(-44, 0, 0, now); // ~6 weeks in

export function mockUser(identifier: string): User {
  const isEmail = identifier.includes("@");
  return {
    id: 101,
    name: "Rohit Sharma",
    email: isEmail ? identifier : "student@example.com",
    phone: isEmail ? null : identifier,
    role: "student",
    avatar: null,
  };
}

const lessonTitles: Record<number, string[]> = {
  0: ["Designing a kitchen that runs itself", "Equipment: buy, lease or client-supplied", "Setting up stores and receiving", "Workflow for 3 meal services"],
  1: ["Daily SOPs that run without you", "HACCP plan, step by step", "Hygiene audits made simple", "FSSAI licences and renewals"],
  2: ["Recipe cost cards", "Inventory and vendor management", "Wastage and variance", "Your food-cost dashboard"],
  3: ["Rostering for 24×7 sites", "Hiring and training cooks", "Supervisor checklists", "KPIs and monthly reviews"],
  4: ["Monthly client reviews", "Handling complaints calmly", "Menu planning with the client", "Getting the contract renewed"],
  5: ["Live project brief", "Case study: a 400-bed hospital kitchen", "Assessment prep", "Final mentorship"],
};

/** Silent branded clips made by scripts/make-demo-videos.mjs (public/demo). */
export const DEMO_VIDEOS = {
  welcome: { src: "/demo/welcome-12s.webm", poster: "/demo/welcome-12s.jpg", durationSec: 12 },
  lesson: { src: "/demo/lesson-3m30s.webm", poster: "/demo/lesson-3m30s.jpg", durationSec: 210 },
} as const;

export function mockModules(now = new Date()): ProgramModule[] {
  const weeksIn = Math.floor((now.getTime() - BATCH_START(now).getTime()) / (7 * 86_400_000)) + 1;
  let lessonId = 1;
  return curriculum.map((c, i) => {
    const weekFrom = i < 4 ? i * 4 + 1 : i === 4 ? 1 : 16;
    const weekTo = i < 4 ? weekFrom + 3 : 16;
    return {
      id: i + 1,
      title: c.title,
      summary: c.topics.join(" · "),
      order: i + 1,
      weekFrom,
      weekTo,
      lessons: lessonTitles[i]!.map((title, j) => {
        const week = i < 4 ? weekFrom + j : i === 4 ? 2 + j * 4 : 16;
        const unlocked = week <= weeksIn;
        const done = week < weeksIn - (i === 4 ? 1 : 0);
        const type = j === 3 && i === 1 ? ("pdf" as const) : ("video" as const);
        // Demo: the preview lesson plays the 12 s welcome clip, every other video lesson the 3:30 sample lesson.
        const demo = type === "pdf" ? null : i === 0 && j === 0 ? DEMO_VIDEOS.welcome : DEMO_VIDEOS.lesson;
        const duration = demo?.durationSec ?? 1800 + ((i * 7 + j * 13) % 9) * 300;
        return {
          id: lessonId++,
          moduleId: i + 1,
          title,
          type,
          videoSrc: demo?.src ?? null,
          posterSrc: demo?.poster ?? null,
          durationSec: duration,
          order: j + 1,
          isPreview: i === 0 && j === 0,
          watchedSec: done ? duration : week === weeksIn ? Math.round(duration * 0.42) : 0,
          completed: done,
          locked: !unlocked,
        };
      }),
    };
  });
}

/**
 * Short self-paced demo courses shown next to the program in Learn. Everything is unlocked;
 * lesson ids start at 9001 so they never collide with program lessons or admin uploads (50 000+).
 */
/** `done` = lessons finished from the start; `partial` = the next one is part-watched. Gives the demo every state: new, started, finished. */
const shortCourseSeeds: { slug: string; title: string; tagline: string; cover: string; level: Course["level"]; coach: Coach; done: number; partial?: boolean; modules: { title: string; lessons: string[] }[] }[] = [
  {
    slug: COURSE_SAP.slug,
    title: COURSE_SAP.title,
    tagline: "Find, pitch and close food contracts with a sales system that keeps running.",
    cover: "/photos/sector-corporate.webp",
    level: "Intermediate",
    coach: bobby,
    done: 1,
    partial: true,
    modules: [
      { title: "Finding clients", lessons: ["Welcome to Sales Auto Pilot", "Who buys contract food services", "Building your lead list", "The first call and the first meeting"] },
      { title: "Proposals and closing", lessons: ["Reading a tender", "Proposals that get signed", "Pricing a cost-plus proposal", "Negotiation and closing"] },
      { title: "Sales on auto pilot", lessons: ["A follow-up system that runs itself", "Using a CRM every day", "Referrals and repeat business"] },
    ],
  },
  // Demo-only courses (mock mode): enough of them to see how the lists behave with more data.
  {
    slug: "food-costing-made-simple",
    title: "Food Costing Made Simple",
    tagline: "Know the cost of every plate and keep your margin safe, month after month.",
    cover: "/photos/sector-industries.webp",
    level: "Beginner",
    coach: bobby,
    done: 99,
    modules: [
      { title: "Cost basics", lessons: ["What food cost really means", "Recipe cost cards that work", "Yield and wastage"] },
      { title: "Every day, every month", lessons: ["Daily cost tracking", "A monthly P&L for one site"] },
    ],
  },
  {
    slug: "hiring-training-kitchen-staff",
    title: "Hiring and Training Kitchen Staff",
    tagline: "Find good cooks, train them fast and keep them with you.",
    cover: "/photos/sector-institutions.webp",
    level: "Beginner",
    coach: coachA,
    done: 3,
    partial: true,
    modules: [
      { title: "Hiring", lessons: ["Who to hire first", "Interviews that work", "Trial shifts"] },
      { title: "Training and keeping people", lessons: ["The first 30 days", "Daily briefings", "Keeping good cooks"] },
    ],
  },
  {
    slug: "running-a-corporate-cafeteria",
    title: "Running a Corporate Cafeteria",
    tagline: "Menus, counters and payments for office cafeterias that employees like.",
    cover: "/photos/canteens-collage.webp",
    level: "Intermediate",
    coach: bobby,
    done: 1,
    modules: [
      { title: "Daily service", lessons: ["Menu cycles for offices", "Counters and queues", "Card and app payments"] },
      { title: "Keeping the client happy", lessons: ["Feedback that improves the menu", "Events and special days"] },
    ],
  },
  {
    slug: "hospital-diet-kitchen-basics",
    title: "Hospital Diet Kitchen Basics",
    tagline: "Therapeutic diets, diet orders and tray service, explained simply.",
    cover: "/photos/sector-hospitals.webp",
    level: "Intermediate",
    coach: coachA,
    done: 0,
    modules: [
      { title: "Diets in plain words", lessons: ["Therapeutic diets made simple", "Diet orders and the ward round", "Diabetic and renal meals"] },
      { title: "Serving patients", lessons: ["Tray service and timing", "NABH points for the diet kitchen"] },
    ],
  },
  {
    slug: "winning-government-canteen-tenders",
    title: "Winning Government Canteen Tenders",
    tagline: "Read a tender, price the bid and send the right papers the first time.",
    cover: "/photos/community-group.webp",
    level: "Advanced",
    coach: bobby,
    done: 0,
    modules: [
      { title: "Finding and reading tenders", lessons: ["Where tenders are posted", "Reading the eligibility rules", "Documents checklist"] },
      { title: "Bidding", lessons: ["Pricing the bid", "EMD and bank guarantees", "After you win"] },
    ],
  },
];

/** Demo courses the demo student has not bought (mock mode): they show in Courses with a price, not in My learning. */
export const MOCK_FOR_SALE: Record<string, number> = { "hospital-diet-kitchen-basics": 4999, "winning-government-canteen-tenders": 7999 };

export function mockShortCourses(): Course[] {
  let lessonId = 9001;
  let moduleId = 901;
  return shortCourseSeeds.map((c, ci) => {
    let k = 0; // lesson number inside this course, from 0
    return {
    id: 100 + ci,
    slug: c.slug,
    title: c.title,
    tagline: c.tagline,
    cover: c.cover,
    kind: "short" as const,
    level: c.level,
    coach: c.coach,
    modules: c.modules.map((m, mi) => {
      const id = moduleId++;
      return {
        id,
        title: m.title,
        summary: m.lessons.join(" · "),
        order: mi + 1,
        weekFrom: 1,
        weekTo: 1,
        lessons: m.lessons.map((title, j) => {
          const demo = mi === 0 && j === 0 ? DEMO_VIDEOS.welcome : DEMO_VIDEOS.lesson;
          const n = k++;
          const completed = n < c.done;
          const watched = completed ? demo.durationSec : c.partial && n === c.done ? 95 : 0;
          return {
            id: lessonId++,
            moduleId: id,
            title,
            type: "video" as const,
            durationSec: demo.durationSec,
            order: j + 1,
            isPreview: mi === 0 && j === 0,
            watchedSec: watched,
            completed,
            locked: false,
            videoSrc: demo.src,
            posterSrc: demo.poster,
          };
        }),
      };
    }),
    };
  });
}

export function mockEnrollment(now = new Date()): Enrollment {
  const start = BATCH_START(now);
  const end = new Date(start.getTime() + 16 * 7 * 86_400_000);
  const mods = mockModules(now);
  const all = mods.flatMap((m) => m.lessons);
  const progress = Math.round((all.filter((l) => l.completed).length / all.length) * 100);
  return {
    id: 501,
    status: "active",
    enrolledAt: new Date(start.getTime() - 9 * 86_400_000).toISOString(),
    program: { id: 1, title: PROGRAM, slug: COURSE_KAP.slug, durationWeeks: 16 },
    batch: {
      id: BATCH.id,
      programId: 1,
      name: BATCH.name,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      seats: 40,
      seatsTaken: 34,
      coach: bobby,
      price: 150000,
      status: "running",
    },
    progressPct: progress,
    attendancePct: 87,
    currentWeek: Math.min(16, Math.floor((now.getTime() - start.getTime()) / (7 * 86_400_000)) + 1),
  };
}

type Seed = {
  day: number;
  h: number;
  m?: number;
  mins: number;
  title: string;
  type: ClassSession["type"];
  coach?: Coach;
  module?: string;
  week?: number;
  desc?: string;
  cancelled?: boolean;
};

/** Live classes & webinars auto-record to Zoom cloud; 1:1 mentorship is private and never recorded. */
function recordingFields(type: ClassSession["type"], past: boolean, cancelled: boolean, mins: number, i: number) {
  const enabled = type !== "mentorship";
  const status: ClassSession["recordingStatus"] = !enabled || cancelled ? "off" : past ? "ready" : "scheduled";
  return {
    platform: "zoom" as const,
    recordingEnabled: enabled,
    recordingStatus: status,
    recordingDurationSec: status === "ready" ? mins * 60 - 300 - (i % 5) * 120 : null,
    recordingAvailable: status === "ready",
  };
}

export function mockSessions(now = new Date()): ClassSession[] {
  const live = new Date(now.getTime() - 22 * 60_000);
  const soon = new Date(now.getTime() + 7 * 60_000);

  const seeds: Seed[] = [
    { day: -12, h: 19, mins: 120, title: "Workflow mapping for 3 meal services", type: "live", module: "Kitchen Setup", week: 4 },
    { day: -10, h: 19, mins: 120, title: "Daily SOPs that run without you", type: "live", module: "SOPs & Food Safety", week: 5 },
    { day: -8, h: 11, mins: 90, title: "Webinar: Winning hospital tenders in 2027", type: "webinar", coach: bobby, desc: "Open webinar with guest procurement heads." },
    { day: -7, h: 19, mins: 120, title: "HACCP plan, step by step", type: "live", module: "SOPs & Food Safety", week: 5 },
    { day: -5, h: 19, mins: 120, title: "Hygiene audits made simple", type: "live", module: "SOPs & Food Safety", week: 6 },
    { day: -3, h: 19, mins: 120, title: "FSSAI licences and renewals", type: "live", module: "SOPs & Food Safety", week: 6, cancelled: false },
    { day: -2, h: 17, mins: 30, title: "Mentorship: proposal review", type: "mentorship", coach: bobby, desc: "1:1 with MD Sir on your hospital proposal." },
    { day: 1, h: 19, mins: 120, title: "Discipline class: The owner's morning", type: "live", coach: coachA, week: 7 },
    { day: 2, h: 19, mins: 120, title: "Audit practice: kitchen walkthrough", type: "live", module: "SOPs & Food Safety", week: 7 },
    { day: 4, h: 11, mins: 90, title: "Webinar: Pricing cost-plus contracts", type: "webinar", desc: "Live breakdown of three real contract P&Ls." },
    { day: 5, h: 19, mins: 120, title: "Recipe cost cards", type: "live", module: "Costing & Control", week: 8 },
    { day: 7, h: 16, mins: 30, title: "Mentorship: site expansion plan", type: "mentorship", coach: bobby },
    { day: 8, h: 19, mins: 120, title: "Inventory and vendor management", type: "live", module: "Costing & Control", week: 8 },
    { day: 9, h: 19, mins: 120, title: "Guest session: Hospital procurement", type: "live", coach: coachA, cancelled: true },
    { day: 12, h: 19, mins: 120, title: "Your food-cost dashboard", type: "live", module: "Costing & Control", week: 9 },
    { day: 15, h: 19, mins: 120, title: "Wastage and variance", type: "live", module: "Costing & Control", week: 9 },
    { day: 19, h: 19, mins: 120, title: "Monthly client reviews", type: "live", module: "Client Handling", week: 10 },
    { day: 22, h: 19, mins: 120, title: "Rostering for 24×7 sites", type: "live", module: "Team on Auto Pilot", week: 10 },
  ];

  const sessions: ClassSession[] = seeds.map((s, i) => {
    const startsAt = at(s.day, s.h, s.m ?? 0, now);
    const endsAt = new Date(startsAt.getTime() + s.mins * 60_000);
    const past = endsAt < now;
    return {
      id: 1000 + i,
      batchId: BATCH.id,
      batchName: BATCH.name,
      programTitle: PROGRAM,
      title: s.title,
      description: s.desc ?? null,
      type: s.type,
      coach: s.coach ?? bobby,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      status: s.cancelled ? "cancelled" : past ? "completed" : "scheduled",
      moduleTitle: s.module ?? null,
      week: s.week ?? null,
      ...recordingFields(s.type, past, !!s.cancelled, s.mins, i),
      attended: past && !s.cancelled ? i % 5 !== 3 : null,
      attendedSec: past && !s.cancelled && i % 5 !== 3 ? Math.round(s.mins * 60 * (0.82 + (i % 4) * 0.05)) : null,
    };
  });
  // The most recent finished class is still being processed after Zoom's recording.completed webhook.
  const lastPast = [...sessions].reverse().find((x) => x.status === "completed" && x.recordingEnabled);
  if (lastPast) Object.assign(lastPast, { recordingStatus: "processing", recordingAvailable: false, recordingDurationSec: null });

  // Always have one class running and one about to open, for demoing the join flow.
  sessions.push(
    {
      id: 2001,
      batchId: BATCH.id,
      batchName: BATCH.name,
      programTitle: PROGRAM,
      title: "Live Q&A: Your compliance doubts",
      description: "Bring your SOP and HACCP questions. Open floor with MD Sir.",
      type: "live",
      coach: bobby,
      startsAt: live.toISOString(),
      endsAt: new Date(live.getTime() + 90 * 60_000).toISOString(),
      status: "live",
      moduleTitle: "SOPs & Food Safety",
      week: 7,
      platform: "zoom",
      recordingEnabled: true,
      recordingStatus: "recording",
      recordingDurationSec: null,
      recordingAvailable: false,
      attended: null,
      attendedSec: null,
    },
    {
      id: 2002,
      batchId: BATCH.id,
      batchName: BATCH.name,
      programTitle: PROGRAM,
      title: "Hot seat: Cost-plus pricing clinic",
      description: "Three students present a live contract. Everyone learns.",
      type: "webinar",
      coach: bobby,
      startsAt: soon.toISOString(),
      endsAt: new Date(soon.getTime() + 60 * 60_000).toISOString(),
      status: "scheduled",
      moduleTitle: "Client Handling",
      week: 7,
      platform: "zoom",
      recordingEnabled: true,
      recordingStatus: "scheduled",
      recordingDurationSec: null,
      recordingAvailable: false,
      attended: null,
      attendedSec: null,
    },
  );

  return sessions.sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
}

export function mockPayments(now = new Date()): PaymentSummary {
  const start = BATCH_START(now);
  const d = (days: number) => new Date(start.getTime() + days * 86_400_000).toISOString();
  return {
    total: 150000,
    gstPct: 18,
    paid: 100000,
    installments: [
      { id: 1, label: "Booking amount", dueDate: d(-9), amount: 25000, status: "paid", paidAt: d(-9), invoiceNo: "RBH/26-27/0412" },
      { id: 2, label: "Instalment 1", dueDate: d(0), amount: 25000, status: "paid", paidAt: d(-1), invoiceNo: "RBH/26-27/0458" },
      { id: 3, label: "Instalment 2", dueDate: d(30), amount: 25000, status: "paid", paidAt: d(29), invoiceNo: "RBH/26-27/0533" },
      { id: 4, label: "Instalment 3", dueDate: d(60), amount: 25000, status: "paid", paidAt: d(58), invoiceNo: "RBH/26-27/0601" },
      { id: 5, label: "Instalment 4", dueDate: new Date(now.getTime() + 4 * 86_400_000).toISOString(), amount: 25000, status: "due", paidAt: null, invoiceNo: null },
      { id: 6, label: "Instalment 5", dueDate: new Date(now.getTime() + 34 * 86_400_000).toISOString(), amount: 25000, status: "upcoming", paidAt: null, invoiceNo: null },
    ],
  };
}

export function mockAnnouncements(now = new Date()): Announcement[] {
  const ago = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();
  return [
    { id: 1, title: "Hygiene audit checklist uploaded", body: "Download the 62-point kitchen checklist from Resources before Thursday's audit practice.", createdAt: ago(5), pinned: true },
    { id: 2, title: "Offline meet-up · Delhi", body: "Batch 07 meet-up on the 14th. Register from the Events tab.", createdAt: ago(30), pinned: false },
    { id: 3, title: "Recording added", body: "\"FSSAI licences and renewals\" is now available in Learn.", createdAt: ago(52), pinned: false },
    { id: 4, title: "New course: Hospital Diet Kitchen Basics", body: "Five short lessons on therapeutic diets and tray service. Open it from Courses.", createdAt: ago(76), pinned: false },
    { id: 5, title: "Mega Contract Kitchen Event 2026", body: "18 December, Lemon Tree Hotel, Lucknow. Students get a reserved seat; tell our team if you are coming.", createdAt: ago(98), pinned: false },
    { id: 6, title: "Costing template updated", body: "The recipe cost card now works out GST on its own. Download the new file from the lesson.", createdAt: ago(130), pinned: false },
    { id: 7, title: "Holiday on Monday", body: "The help line is closed on Monday. Questions sent that day are answered on Tuesday.", createdAt: ago(170), pinned: false },
    { id: 8, title: "Week 6 lessons are open", body: "Part 2 \"SOPs & Food Safety\" now has every lesson unlocked.", createdAt: ago(200), pinned: false },
    { id: 9, title: "Watch on your phone", body: "Lessons play on any phone with internet. Your place is saved on its own.", createdAt: ago(260), pinned: false },
    { id: 10, title: "Certificate steps explained", body: "Finish every lesson of a course to get its certificate. See My profile for what is left.", createdAt: ago(330), pinned: false },
    { id: 11, title: "Hindi subtitles coming", body: "We are adding Hindi subtitles to all lessons over the next month.", createdAt: ago(420), pinned: false },
    { id: 12, title: "Welcome to Batch 07", body: "Start with Part 1 \"Kitchen Setup\". Ask a question any time from the menu.", createdAt: ago(980), pinned: false },
  ];
}
