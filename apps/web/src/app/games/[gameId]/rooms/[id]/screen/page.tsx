import { BigScreen } from '@/features/room/screen/BigScreen';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  // Membership is checked by the screen read; the slug grants nothing.
  return <BigScreen id={(await params).id} />;
}
