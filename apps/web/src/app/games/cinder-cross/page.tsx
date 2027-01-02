import { BrowserGame } from '@/games/BrowserGame';
import '../../../../../../packages/ui/src/styles/arcade-base.css';
import '../../../../../../packages/ui/src/styles/first-person.css';
import '../../../../../../packages/ui/src/styles/cinder-cross.css';

export const metadata = {
  title: 'Cinder Cross · First-person survival',
  description:
    'Defend a burning market town from zombies in a first-person shooter, alone or with a bot.',
};

export default function Page() {
  return <BrowserGame id="cinder-cross" />;
}
