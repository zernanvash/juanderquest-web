import Link from 'next/link';

// Plan 133 §2.5: the public account-deletion URL listed in Play Console → App content → Data deletion.
export const metadata = {
  title: 'Delete your account',
  description: 'How to delete your JuanDerQuest account and what happens to your data.',
};

export default function DeleteAccount() {
  return (
    <main id="main-content" className="mx-auto max-w-3xl px-5 py-16 text-[#514532]">
      <Link href="/explore" className="font-bold text-[#2D6A4F]">
        ← Explore
      </Link>
      <h1 className="mt-8 text-5xl font-black text-[#582F0E] tracking-tight">Delete your account</h1>
      <p className="mt-3 text-sm">JuanDerQuest by the JuanDerQuest team, Universidad de Dagupan</p>
      <div className="mt-10 space-y-7 leading-7">
        <section>
          <h2 className="text-xl font-black text-[#582F0E]">In the Android app</h2>
          <ol className="list-decimal space-y-1 pl-6">
            <li>Open JuanDerQuest and sign in.</li>
            <li>
              Go to <strong>Settings → Account → Delete account</strong>.
            </li>
            <li>
              Type <strong>DELETE</strong> to confirm. You are signed out on every device right away.
            </li>
          </ol>
        </section>
        <section>
          <h2 className="text-xl font-black text-[#582F0E]">Without the app</h2>
          <p>
            Email{' '}
            <a
              href="mailto:support@juanderquest.app?subject=Delete%20my%20JuanDerQuest%20account"
              className="font-bold text-[#2D6A4F] underline"
            >
              support@juanderquest.app
            </a>{' '}
            from the email address on your account and ask us to delete it. We confirm by email and delete the account
            within 30 days.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-black text-[#582F0E]">What is deleted right away</h2>
          <ul className="list-disc space-y-1 pl-6">
            <li>Your name, profile photo, handle, bio, status and home town.</li>
            <li>Your email address, password, Google and wallet sign-ins, and signed-in sessions.</li>
            <li>Your devices for notifications, your follows and your block list.</li>
            <li>Your public profile and Plaza activity are no longer shown.</li>
          </ul>
        </section>
        <section>
          <h2 className="text-xl font-black text-[#582F0E]">What is kept, without your name</h2>
          <p>
            Points and voucher records, quest and moderation history, and destinations or notes you shared stay in our
            records under an anonymous &ldquo;Deleted Explorer&rdquo; label. We keep them for fraud prevention,
            merchant accounting and moderation audits, as described in our{' '}
            <Link href="/privacy" className="font-bold text-[#2D6A4F] underline">
              Privacy Policy
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
