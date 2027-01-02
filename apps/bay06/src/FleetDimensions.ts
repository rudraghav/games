import entries from './fleet.json';
import { ix35Dimensions } from './Ix35';

// Keep every geometry consumer on the same measurements as the loaded rig.
// Source labels vary by collection. Give each marque one filter and
// catalogue heading while preserving the attribution in the source files.
const marques = new Map([
  ['Citroen', 'Citroën'],
  ['Skoda', 'Škoda'],
]);
export default entries.map((entry) => {
  const make = marques.get(entry.make);
  const v = make ? { ...entry, make } : entry;
  // Ignore the swept extent of the open door when fitting hardware.
  if (v.id === 'mach1') return { ...v, width: 1.958 };
  if (v.id === 'hyuix35') return { ...v, ...ix35Dimensions };
  // Extents of the levelled roof and the 96.2nd percentile of the rear deck.
  if (v.id === 'chemontecarloss') return { ...v, height: 1.314, waist: 0.923, deck: 0.905 };
  return v;
});
