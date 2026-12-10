import { mailto, PUBLIC_CONTACTS } from "@tableus/domain";
import Link from "next/link";

import { LegalPage } from "../components/legal-page";

export default function SupportPage() {
  return (
    <LegalPage title="Support" updated="December 3, 2026">
      <p>Something not working, or a question about TableUs? Email <a href={mailto(PUBLIC_CONTACTS.supportEmail)}>{PUBLIC_CONTACTS.supportEmail}</a>. We reply within two business days. Don&apos;t include sign-in codes.</p>
      <h2>How a plan works</h2>
      <p>Start a plan for a neighborhood and share its link with 2 to 8 people. Everyone adds what they want in plain words. Once two or more people are in, anyone can ask for four picks. Everyone ranks their top three, and the organizer locks in the winner.</p>
      <h2>Common questions</h2>
      <p><strong>I didn&apos;t get a sign-in code.</strong> Check spam, wait a minute, then send a new code. Use the newest email.</p>
      <p><strong>Someone joined who shouldn&apos;t have.</strong> The organizer can make a new link from the plan&apos;s options, which stops the old one working. Email us if you need someone removed.</p>
      <p><strong>A pick looks wrong.</strong> Picks come from Google Maps data and AI and can be out of date. Check hours, prices and allergens with the restaurant.</p>
      <h2>Your account</h2>
      <p>You can delete your account in the app under Account. See <Link href="/account-deletion">deleting your account</Link> and the <Link href="/privacy">privacy page</Link>.</p>
    </LegalPage>
  );
}
