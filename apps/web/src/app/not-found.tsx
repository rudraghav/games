import { ButtonLink } from '@/shared/ButtonLink';
export default function NotFound() {
  return (
    <main className="page-width empty-page">
      <h1 className="heading-md">This table isn’t here.</h1>
      <p className="muted">The link may be incomplete. Ask your host for a fresh invite.</p>
      <ButtonLink href="/">Back to the lounge</ButtonLink>
    </main>
  );
}
