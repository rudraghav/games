// The editor's pixel ratio is tuned for interactive orbiting. Spend the
// larger render budget only on the frame that is encoded for download.
export function photoRatio(
  width: number,
  height: number,
  editor: number,
  compact: boolean,
  gpuLimit: number,
) {
  if (width <= 0 || height <= 0) return editor;
  const longEdge = Math.min(compact ? 1920 : 2560, gpuLimit);
  const pixels = compact ? 2_100_000 : 4_000_000;
  return Math.max(
    editor,
    Math.min(longEdge / Math.max(width, height), Math.sqrt(pixels / (width * height))),
  );
}
