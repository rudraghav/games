import { mounts } from './WingStyles';
import type { Car } from './model';

type Mount = (typeof mounts)[number];
type Support = 'deck' | 'rail';
export type WingChoice = { mount: Mount; cm: number; support: Support };
export type WingProbe = (car: Car, signal: AbortSignal) => Promise<WingChoice | null>;

// Try the player's precise setting first. The remaining search samples the
// visible slider in 5 cm steps, preferring the same hardware and shorter ties.
export function wingSpans(cm: number) {
  const grid = Array.from({ length: 22 }, (_, i) => 100 + 5 * i);
  return [...new Set([cm, ...grid.sort((a, b) => Math.abs(a - cm) - Math.abs(b - cm) || a - b)])];
}

export async function closestSupport(
  car: Car,
  test: (mount: Mount, cm: number) => Support | undefined,
  signal: AbortSignal,
) {
  const selected = car.wingOptions.mount;
  const spans = wingSpans(car.wingWidth);
  const groups = [[selected], mounts.filter((m) => m !== selected)];
  let start = performance.now();
  for (const choices of groups) {
    for (const cm of spans) {
      for (const mount of choices) {
        if (performance.now() - start > 12) {
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
          start = performance.now();
        }
        signal.throwIfAborted();
        const support = test(mount, cm);
        if (support) return { mount, cm, support };
      }
    }
  }
  return null;
}

export function applyMount(car: Car, choice: WingChoice): Partial<Car> {
  return { wingWidth: choice.cm, wingOptions: { ...car.wingOptions, mount: choice.mount } };
}
