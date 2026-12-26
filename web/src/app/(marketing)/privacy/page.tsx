import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/marketing/legal-page";
import { brand } from "@/content/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Red Bean Hospitality collects, uses and protects your information on Kitchen Auto Pilot.",
  alternates: { canonical: "/privacy" },
};

const mail = <a href={`mailto:${brand.email}`}>{brand.email}</a>;

const sections: LegalSection[] = [
  {
    id: "collect",
    title: "Information we collect",
    body: (
      <>
        <p>We only collect what we need to run your training and support you.</p>
        <ul>
          <li><strong>Account details:</strong> your name, mobile (WhatsApp) number, email address, city, state, preferred language, the profile photo you choose to add, and the username and password our team sets up for you. Passwords are stored in scrambled (hashed) form, so nobody can read them.</li>
          <li><strong>Google sign-in:</strong> if you choose &ldquo;Continue with Google&rdquo;, Google shares your name and email address with us, and confirms that the email is yours. We never see your Google password, and we do not get access to your Gmail, contacts, files or any other Google data.</li>
          <li><strong>Enquiries:</strong> when you fill in an application or enquiry form, we keep your name, phone, email, city and the business goals you share.</li>
          <li><strong>Learning activity:</strong> which lessons you open, how far you watch each video, lessons you finish, the questions you ask and our answers, and any certificate you earn.</li>
          <li><strong>Billing details:</strong> if you pay a fee, the amount, date, method and invoice, and your GST details if you give them to us for a tax invoice. Card and bank details are handled by the payment provider and never reach our servers.</li>
          <li><strong>Technical details:</strong> basic information your browser or phone sends, such as IP address, device and browser type, kept in server logs for security. In the Android app, if you allow notifications, we also keep the notification address of that phone (a Firebase token), and remove it when you sign out.</li>
        </ul>
      </>
    ),
  },
  {
    id: "use",
    title: "How we use it",
    body: (
      <ul>
        <li>To create your account, sign you in and keep your account secure.</li>
        <li>To give you your courses, remember where you stopped in a video, and show your progress.</li>
        <li>To answer your questions and contact you about your program, classes and fees.</li>
        <li>To issue certificates, invoices and receipts.</li>
        <li>To reply to enquiries and tell you about our programs when you have asked us to.</li>
        <li>To prevent misuse, such as account sharing or attempts to break into accounts, and to meet our legal duties.</li>
      </ul>
    ),
  },
  {
    id: "share",
    title: "Who we share it with",
    body: (
      <>
        <p><strong>We do not sell or rent your personal information, and we do not show ads.</strong> We share it only with:</p>
        <ul>
          <li>Our team and coaches, so they can teach and support you.</li>
          <li>Service providers who run parts of the service for us, only for that purpose: our hosting provider (Hostinger), Google (if you use Google sign-in, and Firebase to deliver notifications to the app), and, when we use them, providers for live classes, payments, email and WhatsApp messages.</li>
          <li>Anyone who checks a certificate: the public certificate check page shows only the name printed on the certificate, the course and the issue date, never your phone or email.</li>
          <li>Government or legal authorities, when Indian law requires it.</li>
        </ul>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and storage on your device",
    body: (
      <>
        <p>We use a small number of cookies that the site needs to work, not for tracking or advertising:</p>
        <ul>
          <li>A sign-in cookie that keeps you logged in. It cannot be read by scripts on the page.</li>
          <li>Your language choice (English or Hindi) and text size.</li>
        </ul>
        <p>Your colour choices and the notes you write on lessons are saved only in your own browser or phone. They are not sent to us.</p>
        <p>The app keeps your sign-in in your phone&rsquo;s secure storage. A sign-in lasts at most 90 days, then you sign in again.</p>
      </>
    ),
  },
  {
    id: "security",
    title: "How we protect it",
    body: (
      <p>
        The whole site runs on HTTPS, passwords are hashed, course videos are never public and play only through short-lived private links,
        and only our team can open the admin console. No system is perfectly secure, but we work to keep your information safe and will tell
        you if a breach affects you, as the law requires.
      </p>
    ),
  },
  {
    id: "keep",
    title: "How long we keep it",
    body: (
      <>
        <p>
          We keep your account and learning records while your account is open, so you can keep your progress and certificates.
        </p>
        <p>
          You can delete your account yourself at any time: in the app or the student portal, open <strong>My profile</strong> and tap{" "}
          <strong>Delete my account</strong> (see <Link href="/delete-account">how to delete your account</Link>). We then delete your name,
          number, email, photo, sign-in, lesson progress, questions and certificates straight away. If you have paid fees, the invoices and
          payment records stay, without your name or contact details, for as long as Indian tax law requires.
        </p>
      </>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>Under India&rsquo;s Digital Personal Data Protection Act, 2023, you can ask us to:</p>
        <ul>
          <li>Tell you what personal information we hold about you.</li>
          <li>Correct or update it.</li>
          <li>Delete it, and close your account.</li>
          <li>Stop using it for a purpose you agreed to earlier, such as program updates.</li>
        </ul>
        <p>Write to {mail} from the email or number on your account. We reply within 30 days.</p>
      </>
    ),
  },
  {
    id: "children",
    title: "Age",
    body: <p>Our programs are for adults running or starting a food business. You must be 18 or older to create an account.</p>,
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: <p>If we change this policy, we will update the date at the top of this page. If a change is important, we will also tell you in the student portal or by email.</p>,
  },
  {
    id: "contact",
    title: "Contact and grievances",
    body: (
      <p>
        {brand.company} runs this website, the Kitchen Auto Pilot student portal and app. For any question or complaint about your
        personal information, write to {mail}. You can also read our <Link href="/terms">Terms of Service</Link>.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy Policy"
      updated="16 December 2026"
      intro={
        <p>
          This policy explains what information {brand.company} (&ldquo;we&rdquo;, &ldquo;us&rdquo;) collects when you use kitchenfoodconsultant.in,
          the Kitchen Auto Pilot student portal and the Kitchen Auto Pilot app, how we use it, and the choices you have.
        </p>
      }
      sections={sections}
    />
  );
}
