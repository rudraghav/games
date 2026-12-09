import { inviteCardImage } from '@/features/room/invite-card';

/** The secret invite link's preview card (house-party C11); 404 for any other link. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  return inviteCardImage((await params).token);
}
