import Link from 'next/link';

export const metadata = {
  title: 'Terms of Use',
  description: 'Rules for using JuanDerQuest destinations, quests, rewards, and community features.',
};

export default function Terms() {
  return (
    <main id="main-content" className="mx-auto max-w-3xl px-5 py-16 text-[#514532]">
      <Link href="/explore" className="font-bold text-[#2D6A4F]">
        ← Explore
      </Link>
      <h1 className="mt-8 text-5xl font-black text-[#582F0E] tracking-tight">Terms of Use</h1>
      <p className="mt-3 text-sm">Effective September 1, 2026</p>
      <div className="mt-10 space-y-7 leading-7">
        <section>
          <h2 className="text-xl font-black text-[#582F0E]">Open Beta service</h2>
          <p>
            JuanDerQuest is an Open Beta tourism platform in active development. Features, routes, rewards, and
            availability may change, and in-app points are not money or guaranteed financial value.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-black text-[#582F0E]">Safe and fair participation</h2>
          <p>
            Follow local laws, destination rules, weather advisories, and staff instructions. Do not trespass, falsify
            GPS evidence, abuse rewards, impersonate others, or upload unlawful or harmful content.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-black text-[#582F0E]">Community content</h2>
          <p>
            You remain responsible for submissions and grant the project permission to display and moderate them for
            tourism and service improvement purposes. Report inaccurate or unsafe listings.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-black text-[#582F0E]">Navigation disclaimer</h2>
          <p>
            Maps and routes are guidance only. Confirm real-world signs and conditions, and never interact with the app
            while driving.
          </p>
        </section>
      </div>
    </main>
  );
}
