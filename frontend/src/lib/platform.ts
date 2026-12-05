/** Mac and iPhone write the search shortcut as ⌘K. Everything else uses Ctrl K. */
export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const hints = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = hints.userAgentData?.platform ?? navigator.platform ?? '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export const searchShortcutLabel = () => (isApplePlatform() ? '⌘K' : 'Ctrl K');
