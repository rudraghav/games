import type { Metadata } from 'next';
import { GarageEntry } from './GarageEntry';

export const metadata: Metadata = {
  title: 'Bay 06 · Games',
  description: 'Pick a car, tune its look and photograph it in your own garage.',
};

export default function Bay06Page() {
  return <GarageEntry />;
}
