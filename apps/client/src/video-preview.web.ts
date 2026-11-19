// Decode a real frame ahead of navigation: Android WebView may leave a paused
// video blank until play(), even when its metadata has already loaded.
const previews = new Map<string, Promise<string | undefined>>();
export function prepareVideoPreview(url: string): Promise<string | undefined> {
  const existing = previews.get(url);
  if (existing) return existing;
  const result = new Promise<string | undefined>((resolve) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    let finished = false;
    let frameCallback: number | undefined;
    const finish = (frame?: string) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      if (frameCallback !== undefined)
        video.cancelVideoFrameCallback(frameCallback);
      video.onloadeddata = null;
      video.onerror = null;
      video.pause();
      video.removeAttribute('src');
      video.load();
      resolve(frame);
    };
    const capture = () => {
      if (finished || video.readyState < 2 || !video.videoWidth) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d')!.drawImage(video, 0, 0);
        finish(canvas.toDataURL('image/jpeg', 0.9));
      } catch {
        finish();
      }
    };
    const timeout = setTimeout(() => finish(), 8000);
    video.onerror = () => finish();
    video.onloadeddata = () => {
      if ('requestVideoFrameCallback' in video)
        frameCallback = video.requestVideoFrameCallback(capture);
      else capture();
    };
    video.src = url;
    void video.play().catch(() => capture());
  });
  previews.set(url, result);
  if (previews.size > 6) previews.delete(previews.keys().next().value!);
  return result;
}
