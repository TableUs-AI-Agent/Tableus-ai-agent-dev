import { mailto, PUBLIC_CONTACTS, PUBLIC_POLICY_LINKS } from "@tableus/domain";
import Link from "next/link";

import { LegalPage } from "../components/legal-page";

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="December 17, 2026">
      <p>This page explains what TableUs keeps and why, in plain terms. It covers the website and the iPhone and Android apps.</p>
      <h2>What we keep</h2>
      <p>Your email address, used only to sign you in (handled by Supabase). Your name, and the standing tastes you choose to save. The plans you start or join, the area you choose for each plan (which we turn into map coordinates to find places nearby), the wishes you add, and your votes. The restaurants you save to try, and whether you&apos;d go back to places your group chose. If you report a plan, we keep the report. If you allow notifications on your phone, we keep a notification token for it, so we can tell you when picks are ready and when a plan is set. The app never reads your phone&apos;s location.</p>
      <h2>Who sees what</h2>
      <p>People in a plan see each other&apos;s names, wishes and whether they&apos;ve voted. Nobody outside the plan sees any of it. Your standing tastes, saved restaurants and go-back answers are private to you. Your Crews tab lists the people you&apos;ve shared a plan with; nobody is added to a plan without opening its invite link.</p>
      <h2>Services we use</h2>
      <p>To find restaurants, we send the location you type to Google Maps, along with the plan&apos;s extra request if the person asking allowed AI suggestions. To pick places that fit the group, we send the wishes and standing tastes of everyone who allowed it, and the extra request of whoever asked if they allowed it, without names or email addresses, to Google Gemini along with details of nearby places. The app asks before the first time, and you can change your answer under You. Google handles that data under its <a href={PUBLIC_POLICY_LINKS.googlePrivacyPolicy} target="_blank" rel="noreferrer">privacy policy</a>. We store Google Place IDs, not Google&apos;s restaurant details. Phone notifications are delivered through Expo and Apple or Google. If something breaks, an error report without your personal details goes to Sentry.</p>
      <p>We don&apos;t sell data, show ads or use analytics trackers.</p>
      <h2>Deleting your data</h2>
      <p>You can delete your account at any time from <Link href="/account">your account page</Link>. It happens right away and removes your name, tastes, wishes, votes, saved restaurants and the extra requests in your plans. Plans you started with other people stay with them. Reports you filed are kept for safety review. Leaving a plan removes your wishes and vote from it. If you can&apos;t sign in, see <Link href="/account-deletion">how to ask us to delete it</Link>.</p>
      <h2>Contact</h2>
      <p>Questions go to <a href={mailto(PUBLIC_CONTACTS.privacyEmail)}>{PUBLIC_CONTACTS.privacyEmail}</a>. TableUs isn&apos;t meant for children under 13.</p>
    </LegalPage>
  );
}
