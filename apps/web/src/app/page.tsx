import { Lounge } from '@/features/lounge/Lounge';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import styles from './bay06/garage.module.css';

export default function HomePage() {
  // Only expose the public flag. Restricted sessions still need the authenticated directory.
  return (
    <>
      <Link href="/bay06" prefetch={false} className={styles.feature}>
        <span className={styles.cover} aria-hidden="true" />
        <strong>Bay 06</strong>
        <span>Customise a car</span>
        <ArrowRight size={17} aria-hidden="true" />
      </Link>
      <Lounge publicLounges={process.env.LOUNGE_ACCESS === 'everyone'} />
    </>
  );
}
