import type { Metadata } from 'next';
import { SignInScreen } from '@/features/sign-in/SignIn';
import { accountNotice, safeReturnPath } from '@/lib/account-auth';

export const metadata: Metadata = { title: 'Sign in · Games' };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; confirmation?: string }>;
}) {
  const params = await searchParams;
  return (
    <SignInScreen
      next={safeReturnPath(params.next)}
      confirmation={accountNotice(params.confirmation)}
    />
  );
}
