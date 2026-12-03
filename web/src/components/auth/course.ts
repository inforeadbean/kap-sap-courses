/**
 * Photos and course cards on the login / register screens.
 * MD photos come from Bobby Singh's own site (bobbysingh.in), course photos from the same site; all stored in /public/photos.
 * Plain module (no "use client") so both the server layout and the client brand panel can read it.
 */
export const AUTH_PHOTO = {
  src: "/photos/md-training.webp",
  alt: "Bobby Singh teaching a full hall of food business owners",
} as const;

/** MD Sir: the only Red Bean person shown on the entrance screens. */
export const MD = {
  photo: "/photos/md-bobby-singh.webp",
  name: "Bobby Singh",
  title: "MD, Red Bean Hospitality",
  alt: "Bobby Singh, MD of Red Bean Hospitality",
} as const;

/** The two courses in the app, as shown around MD Sir and in the cards under the title. */
export const ENTRANCE_COURSES = [
  {
    short: "KAP",
    title: "Kitchen Auto Pilot",
    meta: ["4 months", "Video lessons"],
    photo: "/photos/course-kap.webp",
    alt: "A clean commercial kitchen ready for service",
  },
  {
    short: "SAP",
    title: "Sales Auto Pilot",
    meta: ["Self-paced", "11 lessons"],
    photo: "/photos/course-sap.webp",
    alt: "A team around a meeting table closing a deal",
  },
] as const;
