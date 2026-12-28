import { Color, LinearSRGBColorSpace } from 'three';

// Salon textures and output use the painted channels directly. Match their
// tints without changing Three's colour management for other games.
export function paintedColour(hex: string) {
  return new Color().setStyle(hex, LinearSRGBColorSpace);
}
