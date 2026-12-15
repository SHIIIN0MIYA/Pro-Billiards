import { comfort } from '../Comfort';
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

const patterns = {
  tap: [1],
  shot: [2],
  break: [3, 1],
  cushion: [1],
  pot: [1, 2],
  scratch: [3, 3],
  finish: [1, 2, 3],
};
let cooldown = 0,
  sequence = 0;
export function hapticImpact(event: keyof typeof patterns): void {
  if (!isNative || !comfort.strength || document.hidden) return;
  const group =
    event === 'cushion'
      ? 'collision'
      : event === 'pot'
        ? 'pot'
        : event === 'scratch' || event === 'finish'
          ? 'special'
          : 'strike';
  const now = performance.now();
  if (!comfort[group] || (group === 'collision' && now < cooldown)) return;
  const token = ++sequence;
  const steps = patterns[event];
  const gap = event === 'scratch' ? 154 : 96;
  cooldown = now + gap * (steps.length - 1) + 165;
  steps.forEach((v, i) => {
    const pulse = () => {
      if (token !== sequence || !comfort.strength || !comfort[group] || document.hidden) return;
      const intensity = v + comfort.strength - 2;
      const style =
        intensity <= 1 ? ImpactStyle.Light : intensity >= 3 ? ImpactStyle.Heavy : ImpactStyle.Medium;
      Haptics.impact({ style }).catch(() => {});
    };
    if (i) window.setTimeout(pulse, i * gap);
    else pulse();
  });
}
