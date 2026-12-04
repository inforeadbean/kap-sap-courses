import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/marketing/legal-page";
import { brand } from "@/content/site";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The rules for using Kitchen Auto Pilot by Red Bean Hospitality: accounts, course access, content and payments.",
  alternates: { canonical: "/terms" },
};

const mail = <a href={`mailto:${brand.email}`}>{brand.email}</a>;

const sections: LegalSection[] = [
  {
    id: "accept",
    title: "Using our service",
    body: (
      <p>
        By creating an account or using kitchenfoodconsultant.in, the Kitchen Auto Pilot student portal or the Kitchen Auto Pilot app,
        you agree to these terms and to our <Link href="/privacy">Privacy Policy</Link>. If you do not agree, please do not use the service.
        You must be 18 or older.
      </p>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <ul>
        <li>Give us your correct name, number and email.</li>
        <li>Your account is for you alone. Do not share your login, password or one-time codes with anyone.</li>
        <li>You are responsible for what happens under your account. Tell us at once if you think someone else has used it.</li>
        <li>If you sign in with Google, the Google account you choose becomes your login for that email address.</li>
      </ul>
    ),
  },
  {
    id: "access",
    title: "Courses and access",
    body: (
      <ul>
        <li>Your enrolment gives you a personal access to the course for the period our team confirms with you.</li>
        <li>In cohort programs, lessons open week by week with your batch.</li>
        <li>We may update, reorder or improve lessons and course material to keep them useful.</li>
        <li>A certificate is issued only when you complete the steps shown in your portal.</li>
      </ul>
    ),
  },
  {
    id: "content",
    title: "Course content belongs to us",
    body: (
      <>
        <p>
          All videos, documents, templates, slides and other material are owned by {brand.company} and {brand.coach}. They are for your own
          learning and your own business only.
        </p>
        <p>You may not record, download, copy, resell, share or publish any course content, or let others watch with your account. Doing so can lead to your account being closed without a refund.</p>
      </>
    ),
  },
  {
    id: "fees",
    title: "Fees and payments",
    body: (
      <p>
        The fee, instalment plan, GST and any refund terms for a program are shared with you in writing before you enrol, and those terms apply
        to your enrolment. Prices include or add GST as shown. Unpaid instalments can pause your access until they are paid.
      </p>
    ),
  },
  {
    id: "conduct",
    title: "How we expect you to behave",
    body: (
      <ul>
        <li>Be respectful to coaches, the team and other students.</li>
        <li>Do not post anything unlawful, abusive or misleading, or anything that belongs to someone else.</li>
        <li>Do not try to break into accounts, get around video protections, or disrupt the service.</li>
      </ul>
    ),
  },
  {
    id: "results",
    title: "No guaranteed results",
    body: (
      <p>
        We teach methods and share experience that have worked for many food businesses. Your results depend on your own work, market and
        decisions, so we cannot promise any particular income, contract or result. Our material is training, not legal, tax or financial advice.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Availability and liability",
    body: (
      <p>
        We work to keep the service running, but it may sometimes be slow or unavailable, for example during maintenance. As far as the law allows,
        we are not responsible for indirect losses, and our total responsibility to you for any claim is limited to the fees you paid us for the
        program concerned.
      </p>
    ),
  },
  {
    id: "end",
    title: "Closing an account",
    body: (
      <p>
        You can ask us to close your account at any time by writing to {mail}. We may suspend or close an account that breaks these terms. Sections
        about content ownership, fees already due and liability continue to apply after an account is closed.
      </p>
    ),
  },
  {
    id: "law",
    title: "Changes and governing law",
    body: (
      <p>
        We may update these terms and will change the date at the top when we do. Continuing to use the service after a change means you accept it.
        These terms are governed by the laws of India.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: <p>Questions about these terms? Write to {mail}.</p>,
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms of Service"
      updated="4 December 2026"
      intro={<p>These terms are an agreement between you and {brand.company} (&ldquo;we&rdquo;, &ldquo;us&rdquo;) for the use of our website, student portal and app.</p>}
      sections={sections}
    />
  );
}
