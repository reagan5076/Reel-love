// Small helpers so the same code works installed from Safari (web) and as a native app.
import { Alert, Platform, Share } from 'react-native';

export const isWeb = Platform.OS === 'web';
const g = globalThis as any;

export function say(title: string, message?: string) {
  if (isWeb) g.alert?.(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}

export async function shareText(message: string) {
  if (isWeb) {
    try {
      if (g.navigator?.share) return await g.navigator.share({ text: message });
      await g.navigator?.clipboard?.writeText(message);
      say('Copied', 'Paste it in a text to your partner.');
    } catch { /* closed the share sheet */ }
    return;
  }
  await Share.share({ message });
}

export type Picked = { uri: string; base64: string | null };

/** Shrink a picked photo to a feed-friendly JPEG (web), returning a Blob. */
export async function webJpeg(uri: string, max = 1440): Promise<Blob> {
  const im: any = await new Promise((res, rej) => {
    const i = new g.Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = uri;
  });
  const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
  const c = g.document.createElement('canvas');
  c.width = Math.round(im.naturalWidth * k);
  c.height = Math.round(im.naturalHeight * k);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b: Blob) => res(b), 'image/jpeg', 0.82));
}

/** The app's own address (web), to include in invites. */
export const appLink = () => (isWeb ? String(g.location?.origin ?? '') + (process.env.EXPO_PUBLIC_BASE_URL ?? '') + '/' : '');
