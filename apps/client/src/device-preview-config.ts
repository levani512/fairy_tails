export type PreviewDevice = 'iphone' | 'ipad';
export type PreviewCutout = 'notch' | 'island';
export function devicePreviewConfig(
  device: PreviewDevice,
  landscape: boolean,
  cutout: PreviewCutout,
  side: 'left' | 'right' = 'left',
) {
  const phone = device === 'iphone';
  const portraitWidth = phone ? (cutout === 'island' ? 393 : 390) : 820;
  const portraitHeight = phone ? (cutout === 'island' ? 852 : 844) : 1180;
  const notchInset = cutout === 'island' ? 59 : 47;
  return {
    width: landscape ? portraitHeight : portraitWidth,
    height: landscape ? portraitWidth : portraitHeight,
    bezel: phone ? 12 : 20,
    radius: phone ? 47 : 22,
    insets: {
      top: phone ? (landscape ? 0 : notchInset) : 24,
      right: phone && landscape && side === 'right' ? notchInset : 0,
      bottom: phone ? (landscape ? 21 : 34) : 20,
      left: phone && landscape && side === 'left' ? notchInset : 0,
    },
  };
}
