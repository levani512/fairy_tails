const APP_URL = 'https://fairy-tails-1.onrender.com';

export async function shareApp(): Promise<void> {
  if (navigator.userAgent.includes('FairyTailsAndroid/1')) {
    window.location.assign('fairytails://share-app');
    return;
  }
  try {
    if (navigator.share) {
      await navigator.share({
        title: 'FairyTails',
        text: 'Read, watch and explore stories with FairyTails!',
        url: APP_URL,
      });
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(APP_URL);
      window.alert('FairyTails app link copied. You can paste it to share the app.');
    } else {
      window.prompt('Copy this link to share FairyTails:', APP_URL);
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return;
    window.prompt('Copy this link to share FairyTails:', APP_URL);
  }
}
