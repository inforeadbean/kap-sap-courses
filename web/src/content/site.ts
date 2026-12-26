/**
 * Marketing copy for the public site. Source: bobbysingh.in + bobbysingh.in/crmp (see CLAUDE.md §1).
 * When the Laravel API is live, programs/curriculum come from GET /programs/{slug};
 * this file stays as the static fallback for SEO pages.
 */

export const brand = {
  name: "Redbean Academy",
  short: "Redbean",
  company: "Red Bean Hospitality",
  coach: "Bobby Singh",
  coachTitle: "MD, Red Bean Hospitality · Contract Food Business Coach",
  tagline: "India's academy for contract food entrepreneurs",
  /** Helpline for Call / WhatsApp: the office number +91 90416 70646 (user's call, Dec 24). NEXT_PUBLIC_SUPPORT_PHONE (digits with country code) overrides it. */
  whatsapp: (process.env.NEXT_PUBLIC_SUPPORT_PHONE || "919041670646").replace(/\D/g, ""),
  email: "info@redbeanhospitality.com",
};

export const nav = [
  { href: "/#program", label: "Program" },
  { href: "/#curriculum", label: "Curriculum" },
  { href: "/about", label: "About" },
  { href: "/events", label: "Events" },
  { href: "/#how", label: "How to join" },
  { href: "/#faq", label: "FAQ" },
];

export const stats = [
  { value: 20, suffix: "+", label: "Years in contract food" },
  { value: 350, suffix: "+", label: "Success stories" },
  { value: 4, suffix: "", label: "Sectors covered" },
  { value: 104, suffix: "", label: "Hours of live training" },
];

export const sectors = ["Corporate", "Hospitals", "Institutions", "Industries"];

export const marqueeWords = [
  "Corporate cafeterias",
  "Hospital F&B",
  "Institutional catering",
  "Industrial canteens",
  "NABH",
  "HACCP",
  "Cost-plus contracts",
  "Clinical nutrition",
  "Tender & proposals",
  "Kitchen design",
];

export const pillars = [
  {
    letter: "C",
    title: "Cash",
    problem: "Busy kitchens, thin margins and payments that come in late.",
    blurb:
      "Price contracts on a cost-plus model, control food cost line by line and keep your working capital healthy from the first month.",
    points: ["Cost-plus pricing", "Daily food-cost control", "Cash-flow discipline"],
  },
  {
    letter: "G",
    title: "Growth",
    problem: "One or two clients, and every new site depends on luck.",
    blurb:
      "Win more sites across corporate, hospital, institutional and industrial clients with proposals and pitches that get signed.",
    points: ["Client acquisition", "Winning proposals", "Multi-site scaling"],
  },
  {
    letter: "R",
    title: "Royalty",
    problem: "The owner runs every shift, so nothing moves without you.",
    blurb:
      "Build systems, brand and people so the business earns while you step back, and becomes an asset you own, not a job you run.",
    points: ["SOP-driven operations", "Team leadership", "Brand that compounds"],
  },
];

/**
 * The app (student portal, admin console, mobile app) is called Kitchen Auto Pilot, a Red Bean Hospitality
 * product. The marketing site above keeps the Redbean Academy / CGR copy.
 */
export const app = {
  name: "Kitchen Auto Pilot",
  short: "KAP",
  by: "by Red Bean Hospitality",
};

/** The two courses in the app. Slugs match the Laravel ProgramSeeder. */
export const COURSE_KAP = { slug: "kitchen-auto-pilot", title: "Kitchen Auto Pilot", short: "KAP" } as const;
export const COURSE_SAP = { slug: "sales-auto-pilot", title: "Sales Auto Pilot", short: "SAP" } as const;

/** Kitchen Auto Pilot curriculum: the full-year cohort program students study in the portal, in 5 phases (same parts as the Laravel seeder). */
export const kapCurriculum = [
  { tag: "Phase 1", weeks: "Weeks 1–12", from: 1, to: 12, title: "Foundation", topics: ["Industry", "Hospital", "Corporate", "CAP Model", "Mega Kitchen ABCD"] },
  { tag: "Phase 2", weeks: "Weeks 13–24", from: 13, to: 24, title: "Operations", topics: ["Menu", "Purchasing", "Storage", "Cooking", "Service", "Team Basics"] },
  { tag: "Phase 3", weeks: "Weeks 25–36", from: 25, to: 36, title: "Management", topics: ["Costing", "Hygiene", "SOP", "MIS", "Client Reporting"] },
  { tag: "Phase 4", weeks: "Weeks 37–48", from: 37, to: 48, title: "Autopilot", topics: ["Delegation", "Monitoring", "Dashboards", "Multi-Kitchen Systems"] },
  { tag: "Phase 5", weeks: "Weeks 49–52", from: 49, to: 52, title: "Practice", topics: ["Kitchen Audit", "Mock Opening", "Case Study", "Final Assessment"] },
];

/** Home page: how admission works, step by step. */
export const joinSteps = [
  { title: "Apply in 2 minutes", body: "Tell us about your business and goals with the short form." },
  { title: "Talk to our team", body: "We call you within 24 hours to understand where you are and pick the right batch." },
  { title: "Join your batch", body: "Get your login, the class calendar and your welcome kit on WhatsApp." },
  { title: "Learn, apply, grow", body: "Weekly live classes, MD Sir mentorship and a certificate at the end." },
];

/** Home page: who the program suits, and who it does not. */
export const programNotFor = [
  "People looking for a get-rich-quick shortcut",
  "Anyone who cannot give one Sunday class a week for a full year",
  "Those only interested in event or wedding catering",
];

export const benefits = [
  { icon: "Radio", title: "Weekly live classes", body: "Interactive sessions with Q&A, recorded so you never miss a week." },
  { icon: "Crown", title: "MD Sir assistance", body: "Direct mentorship from Bobby Singh on your real contracts and sites." },
  { icon: "Compass", title: "Business coach", body: "A dedicated coach to keep you accountable between classes." },
  { icon: "LayoutDashboard", title: "RFC CRM", body: "Track leads, proposals and clients in the CRM built for food contractors." },
  { icon: "Megaphone", title: "Social media support", body: "Content support to build authority with corporate and hospital buyers." },
  { icon: "CalendarCheck", title: "Webinars & events", body: "Industry webinars, guest experts and offline meet-ups." },
  { icon: "Flame", title: "Discipline classes", body: "Habits, routines and leadership for owners who want to scale." },
  { icon: "GraduationCap", title: "Certification", body: "Live project + assessment. Earn a verifiable Redbean certificate." },
];

export const faqs = [
  {
    q: "Who is the CGR Mastery Program for?",
    a: "Owners and aspiring founders in contract food: corporate cafeterias, hospital and healthcare F&B, institutional and industrial catering. Beginners get the full foundation; running businesses get systems to scale.",
  },
  {
    q: "How are classes delivered?",
    a: "Live classes every week inside the Redbean Academy app and web portal, with recordings available right after each class. Mentorship sessions with MD Sir are booked from the portal.",
  },
  {
    q: "What if I miss a live class?",
    a: "Every class is recorded and added to your portal, usually within a few hours. Your progress and attendance are tracked automatically.",
  },
  {
    q: "How do I join?",
    a: "Fill the short application form. Our team calls you within 24 hours, understands your business and tells you about the next batch. Once you are approved you get your login for the portal and the app.",
  },
  {
    q: "Do I get a certificate?",
    a: "Yes. Complete the live project and final assessment to receive a Redbean certificate with a QR code anyone can verify online.",
  },
];

/* ───────── Program page: Udemy-style "what you'll learn / this program includes" ───────── */

export const programOutcomes = [
  "Price food contracts on a cost-plus model and protect your margin",
  "Design hospital and corporate kitchens with a clean one-way flow",
  "Pass NABH and HACCP audits with the right SOPs and daily logs",
  "Control food cost, inventory and vendors with simple weekly reviews",
  "Plan rosters for 24×7 sites without overtime surprises",
  "Run patient meal service, therapeutic diets and quality checks",
  "Read tenders and write proposals that get signed",
  "Negotiate cost-plus terms with procurement teams",
  "Grow from one site to many with systems and a strong team",
  "Build a contract food business that runs without you on site",
];

export const programIncludes = [
  { icon: "Video", text: "A 2-hour live class every Sunday for 52 weeks" },
  { icon: "PlayCircle", text: "Recordings of every class, watch any time" },
  { icon: "FileText", text: "Templates: costing sheets, SOPs, proposals, checklists" },
  { icon: "Crown", text: "1:1 mentorship with MD Sir (Bobby Singh)" },
  { icon: "LayoutDashboard", text: "Access to the RFC CRM for leads and clients" },
  { icon: "CalendarCheck", text: "Webinars, guest experts and offline meet-ups" },
  { icon: "Smartphone", text: "Learn on phone or computer, in Hindi or English" },
  { icon: "Award", text: "Certificate with QR verification on completion" },
];

export const programRequirements = [
  "No prior catering experience needed. We start from the basics.",
  "A phone or computer with internet for live classes on Zoom.",
  "2 hours of live class every Sunday, plus a little time in the week to try it in your kitchen.",
];

export const programAudience = [
  "Owners of corporate cafeterias, hospital canteens and industrial kitchens",
  "Caterers moving from events into steady contract business",
  "First-time founders who want to enter contract food the right way",
  "Hospitality professionals planning to start their own company",
];

/* ───────────── /about and /events ─────────────
   Facts as Bobby Singh's and Red Bean's own sites give them (bobbysingh.in, redbeanhospitality.com, Dec 2026).
   Video titles checked against YouTube (Dec 22). Videos are on MD Sir's YouTube channel. */

export const office = {
  company: "Redbean Hospitality Pvt. Ltd.",
  address: "SCO 526, 527, 528, 2nd Floor, TDI Taj Plaza, Sector 118, Airport Road, Mohali (SAS Nagar), Punjab 160055",
  /** Red Bean's office line as printed on redbeanhospitality.com (not the student helpline). */
  phone: "+91 90416 70646",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=TDI+Taj+Plaza+Sector+118+Mohali",
};

export const aboutIntroVideo = { id: "uWqsIpF4el0", title: "Bobby Singh introduction video" };

export const aboutTimeline = [
  { year: "2005", title: "Red Bean Hospitality is born", body: "Bobby Singh founds Red Bean as a contract kitchen and café management company, after years in food and beverage." },
  { year: "Cost-plus", title: "A model clients can see into", body: "Instead of a fixed plate rate, clients pay the real cost plus an agreed fee. Hospitals, schools and factories save money and still get better food, so they stay for years." },
  { year: "Pan India", title: "From Srinagar to Chennai", body: "The same systems now run kitchens and cafés for hospitals, colleges, offices and factories across India." },
  { year: "350+", title: "Coaching others to do it", body: "Bobby Singh starts training people to build their own contract food companies. More than 350 setups later, that coaching becomes the CGR program and Kitchen Auto Pilot." },
  { year: "TV", title: "On Shark Tank India", body: "India’s first contract food industry professional on Shark Tank India, showing what this quiet business can do." },
];

export const expertise = [
  { title: "Project mobilisation", body: "Opening a new kitchen on time and on budget: people, equipment and supplies lined up before day one." },
  { title: "Scaling to many sites", body: "Going from one unit to many cities without losing quality, with the same systems in every kitchen." },
  { title: "Operations and supply chain", body: "Lean daily routines and smart buying that cut waste and keep service steady." },
  { title: "Menu planning", body: "Menus chosen on data: what people eat, what it costs, and what keeps them healthy." },
  { title: "Kitchen design", body: "Layouts that make the most of small spaces, with the right equipment and safe workflow." },
  { title: "Costing and contracts", body: "Budgets, pricing and performance-based contracts that keep a kitchen profitable for years." },
  { title: "Hygiene and compliance", body: "Food safety systems built to hospital standards (NABH, FSSAI) that pass audits." },
  { title: "Client relationships", body: "Transparent reporting and trust, so clients renew instead of re-tendering." },
];

export const redbeanNumbers = [
  { value: "2005", label: "Founded by Bobby Singh" },
  { value: "500+", label: "Corporate and institutional clients" },
  { value: "1M+", label: "Meals prepared and served" },
  { value: "100%", label: "Quality and hygiene commitment" },
];

export const redbeanServices = [
  { title: "Healthcare", body: "In-house hospital kitchens and cafés for patients, attendants, staff and doctors, on the cost-plus model." },
  { title: "Education", body: "Messes, hostels and campus cafeterias for schools, colleges and medical colleges, with balanced menus." },
  { title: "Corporate", body: "Employee dining and cafés for offices, with tighter cost control and better food." },
  { title: "Industries", body: "Bulk kitchens for factories and plants: shift meals, cooked fresh, at a lower cost per plate." },
];

export const redbeanProcess = [
  { title: "Site visit and audit", body: "We study the kitchen, the people it feeds and what it costs today." },
  { title: "Custom proposal", body: "A cost-plus proposal with the savings we expect to deliver." },
  { title: "Agreement and setup", body: "Kitchen design, equipment sourcing and staff planning." },
  { title: "Staff deployment", body: "Chefs, kitchen staff and an F&B manager from our verified pool." },
  { title: "Go live", body: "Standard menus, hygiene routines and digital tracking from the first meal." },
  { title: "Monthly reporting", body: "Cost reports, quality audits and a savings summary every month." },
];

export const awardVideo = { id: "wTrqwERrCrE", title: "Red Bean wins three healthcare awards at the Six Sigma Healthcare Excellence Awards 2024" };

export const latestEvent = {
  title: "Mega Contract Kitchen Event 2026",
  date: "18 December 2026",
  place: "Lemon Tree Hotel, Lucknow",
  body: "Northern India’s biggest contract food business event. From hospitals to factories: how kitchen contracts work, and how to build your own company instead of working for someone else’s.",
};

export const pastEvents = [
  { id: "ahYmg6lXnw0", title: "Chandigarh event: CGP", date: "15 April 2025", place: "Chandigarh", role: "Keynote speaker" },
  { id: "bOgLj3yudBs", title: "Redbean Hospitality event", date: "15 March 2024", place: "Radisson Blu, Delhi", role: "Keynote speaker" },
  { id: "qQtA2BEBBJs", title: "Business Development Programme", date: "15 February 2021", place: "Park Plaza, Zirakpur, Punjab", role: "Keynote speaker" },
];

export const mediaVideos = [
  { id: "wTrqwERrCrE", title: "Three healthcare awards at Six Sigma 2024", body: "Bobby Singh and Red Bean honoured three times at the Six Sigma Healthcare Excellence Awards 2024." },
  { id: "QlPmkRyv8AI", title: "RBC journey: 7 days with Bobby Sir", body: "A new Redbean Consultant spends seven days with Bobby Sir, learning the hospital kitchen and café business first-hand." },
  { id: "KQUfrm3Z714", title: "Transforming hospital dining", body: "Inside the hospital kitchens and cafés Red Bean has run for 20+ years." },
  { id: "FEHqqPTUx-M", title: "Associate feedback: Gurmeet Singh", body: "A Red Bean associate on his success with hospital kitchens and cafés." },
];

/** Real partner videos from the channel (same list as the app Home, backend/config/home.php). */
export const partnerStories = [
  { id: "_Y-FwLxOzIs", name: "Ganga Shahi ji", line: "Salary se aage: Salary + Royalty as a Redbean partner" },
  { id: "0jtO60_l398", name: "Gurmeet Singh ji", line: "Sahi platform, bright future: hospital kitchens and cafés" },
  { id: "rHiT_QBzdcg", name: "Dhiraj ji", line: "Hospitality job se partnership tak: a ₹2.5 lakh success story" },
  { id: "3jPx0ZC5se4", name: "Anand Kumar Yadav ji", line: "11 years with Redbean: 3 kitchens, 16 workers and his dream car" },
  { id: "HNZscHPFDZM", name: "Maninder ji", line: "1 mahine ki jaanch-padtaal, phir Redbean kyon chuna" },
];

export const speakingTopics = [
  "Building a contract food company from zero",
  "Hospital kitchens and cafés: the cost-plus model",
  "Entrepreneurship in the healthcare sector",
  "Food safety and NABH-ready kitchens",
];
