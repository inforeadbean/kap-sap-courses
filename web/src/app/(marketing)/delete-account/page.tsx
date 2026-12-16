import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/marketing/legal-page";
import { brand } from "@/content/site";

/**
 * Public "how to delete your account" page. Google Play asks for a web link where people can ask for their
 * account to be deleted without installing the app; the App Store review looks for the same.
 */
export const metadata: Metadata = {
  title: "Delete your account",
  description: "How to delete your Kitchen Auto Pilot account and what happens to your information.",
  alternates: { canonical: "/delete-account" },
};

const mail = <a href={`mailto:${brand.email}?subject=Delete%20my%20account`}>{brand.email}</a>;

const sections: LegalSection[] = [
  {
    id: "app",
    title: "In the app or the student portal",
    body: (
      <ul>
        <li>Sign in to the Kitchen Auto Pilot app, or to the student portal at <Link href="/login">kitchenfoodconsultant.in/login</Link>.</li>
        <li>Open <strong>My profile</strong>.</li>
        <li>Tap <strong>Delete my account</strong> at the bottom of the page.</li>
        <li>Tick &ldquo;I understand that this cannot be undone&rdquo;, then tap <strong>Yes, delete my account</strong>.</li>
      </ul>
    ),
  },
  {
    id: "email",
    title: "Without signing in",
    body: (
      <p>
        If you cannot sign in, write to {mail} from the email or WhatsApp number on your account, with the subject &ldquo;Delete my
        account&rdquo;. We check that the request is yours and delete the account within 30 days.
      </p>
    ),
  },
  {
    id: "what",
    title: "What is deleted and what is kept",
    body: (
      <>
        <p>Deleted straight away:</p>
        <ul>
          <li>Your name, WhatsApp number, email, city, state, language and profile photo.</li>
          <li>Your username, password and every sign-in on your phones and browsers.</li>
          <li>Your lesson progress, the questions you asked, your certificates and your enquiries.</li>
        </ul>
        <p>
          Kept: if you paid fees, the invoices and payment records stay, without your name or contact details, for as long as Indian tax law
          requires (usually 8 years). Nothing else is kept. Read more in our <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </>
    ),
  },
];

export default function DeleteAccountPage() {
  return (
    <LegalPage
      eyebrow="Your account"
      title="Delete your account"
      updated="16 December 2026"
      intro={<p>You can delete your Kitchen Auto Pilot account, and the information that goes with it, at any time.</p>}
      sections={sections}
    />
  );
}
