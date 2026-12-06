import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const SESSION_COOKIE_NAMES = [
  '__Host-jdq_session',
  'jdq_session',
  'jdq_presentation_session',
] as const;

export default async function RootPage() {
  const cookieStore = await cookies();
  const hasSession = SESSION_COOKIE_NAMES.some((name) => Boolean(cookieStore.get(name)?.value));

  // Plan 129 WP-2 (D5): never force Android/iOS web visitors to /download.
  // Signed-in travelers land on /dashboard; guests land directly on SSR /explore.
  redirect(hasSession ? '/dashboard' : '/explore');
}
