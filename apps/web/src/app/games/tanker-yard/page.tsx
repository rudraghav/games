import { BrowserGame } from '@/games/BrowserGame';
import '../../../../../../packages/ui/src/styles/arcade-base.css';
import '../../../../../../packages/ui/src/styles/first-person.css';
import '../../../../../../packages/ui/src/styles/tanker-yard.css';

export const metadata = {
  title: 'Tanker Yard · First-person survival',
  description:
    'Board up a highway dhaba and hold it against waves of zombies in a first-person shooter.',
};

export default function Page() {
  return <BrowserGame id="tanker-yard" />;
}
