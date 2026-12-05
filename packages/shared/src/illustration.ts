export const ILLUSTRATION_WIDTH = 2752;
export const ILLUSTRATION_HEIGHT = 1536;
export const ILLUSTRATION_ASPECT = ILLUSTRATION_WIDTH / ILLUSTRATION_HEIGHT;
export function illustrationSizeError(width: number, height: number) {
  return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0
    ? undefined
    : 'Could not read illustration dimensions. Try another file.';
}
