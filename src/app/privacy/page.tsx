import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy',
  description: 'How JuanDerQuest collects, uses, and protects traveler information and optional analytics.',
};

export default function Privacy() {
  return (
    <main id="main-content" className="mx-auto max-w-3xl px-5 py-16 text-[#514532]">
      <Link href="/explore" className="font-bold text-[#2D6A4F]">
        ← Explore
      </Link>
      <h1 className="mt-8 text-5xl font-black text-[#582F0E] tracking-tight">Privacy Policy</h1>
      <p className="mt-3 text-sm">Effective September 1, 2026</p>
      <div className="mt-10 space-y-7 leading-7">
        <section>
          <h2 className="text-xl font-black text-[#582F0E]">Information we process</h2>
          <p>
            Account details, quest submissions, destination contributions, approximate or precise location when you
            explicitly use location features, and essential local storage needed for sign-in and preferences.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-black text-[#582F0E]">Optional analytics</h2>
          <p>
            Only after consent, we record anonymous page views, CTA clicks, a temporary session identifier, and
            timestamps. We do not use advertising cookies or sell personal information.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-black text-[#582F0E]">Purpose and retention</h2>
          <p>
            Data supports tourism discovery, fraud prevention, moderation, rewards, service reliability, and aggregate
            product improvement. Records are retained only as long as operational, research, legal, or security needs
            require.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-black text-[#582F0E]">Your choices &amp; contact</h2>
          <p>
            You may decline analytics in the cookie banner. To request access, correction, or deletion of your data,
            email{' '}
            <a href="mailto:support@juanderquest.app" className="font-bold text-[#2D6A4F] underline">
              support@juanderquest.app
            </a>{' '}
            or submit a report via{' '}
            <Link href="/report-bug" className="font-bold text-[#2D6A4F] underline">
              Report an issue
            </Link>
            . To delete your account yourself, see{' '}
            <Link href="/delete-account" className="font-bold text-[#2D6A4F] underline">
              Delete your account
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
