import { expect, it } from 'vitest';
import { devicePreviewConfig } from '../apps/client/src/device-preview-config';
it('rotates the phone viewport and moves protection to the notch side', () => {
  const portrait = devicePreviewConfig('iphone', false, 'notch');
  const landscape = devicePreviewConfig('iphone', true, 'notch');
  expect([landscape.width, landscape.height]).toEqual([
    portrait.height,
    portrait.width,
  ]);
  expect(portrait.insets).toEqual({ top: 47, right: 0, bottom: 34, left: 0 });
  expect(landscape.insets).toEqual({ top: 0, right: 0, bottom: 21, left: 47 });
});
it('reserves more room for the island and leaves iPad sides clear', () => {
  expect(devicePreviewConfig('iphone', true, 'island').insets.left).toBe(59);
  for (const landscape of [true, false]) {
    const tablet = devicePreviewConfig('ipad', landscape, 'notch');
    expect(tablet.insets).toEqual({ top: 24, right: 0, bottom: 20, left: 0 });
  }
});

it('moves both the cutout and the inset when the phone is flipped', () => {
  for (const cutout of ['notch', 'island'] as const) {
    const normal = devicePreviewConfig('iphone', true, cutout);
    const flipped = devicePreviewConfig('iphone', true, cutout, 'right');
    expect(flipped.insets).toEqual({
      ...normal.insets,
      left: 0,
      right: normal.insets.left,
    });
    expect(devicePreviewConfig('iphone', false, cutout, 'right')).toEqual(
      devicePreviewConfig('iphone', false, cutout),
    );
  }
});
