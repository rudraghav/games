import { BrowserGame } from '@/games/BrowserGame';
import '../../../../../../packages/ui/src/styles/arcade-base.css';
import '../../../../../../packages/ui/src/styles/last-local.css';

export const metadata = {
  title: 'Last Local · Solo survival',
  description:
    'Fight through 34 destinations in a solo twin-stick zombie shooter. Play in 2D or 3D.',
};

export default function Page() {
  return <BrowserGame id="last-local" />;
}
