import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';

const isNative = Capacitor.isNativePlatform();

export async function initMobileNativeUI(): Promise<void> {
  if (!isNative) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.hide();
  } catch {
    // Safe fallback if status bar API unavailable
  }
}

export function hapticImpact(level: 'light' | 'medium' | 'heavy'): void {
  if (!isNative) return;
  const style =
    level === 'heavy'
      ? ImpactStyle.Heavy
      : level === 'medium'
        ? ImpactStyle.Medium
        : ImpactStyle.Light;
  Haptics.impact({ style }).catch(() => {});
}
