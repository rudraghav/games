// The catalogue identity and saved build stay the same. Prefer the reviewed
// reimport everywhere we load or count the rendered body, including offline.
export function rigAsset(id: string) {
  return id === 'lamdiablosv' ? 'parts/diablo-sv.glb' : 'cars/' + id + '.glb';
}
