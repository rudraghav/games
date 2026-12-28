import { Lounge } from '@/features/lounge/Lounge';
export default function HomePage() {
  // Only expose the public flag. Restricted sessions still need the authenticated directory.
  return <Lounge publicLounges={process.env.LOUNGE_ACCESS === 'everyone'} />;
}
