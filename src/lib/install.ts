/** How this visitor can add Strivo to their home screen. */
export type InstallWay =
  | 'button' // the browser offered an install, so a button can start it
  | 'iphone' // Apple has no install button, only steps
  | 'menu' // Android, but the browser made no offer
  | 'inside'; // opened inside another app, which can't add to the home screen

export const SNOOZE_DAYS = 3;

export function installWay({ agent, touchPoints, installed, offered, waited }: {
  agent: string; touchPoints: number; installed: boolean; offered: boolean; waited: boolean;
}): InstallWay | null {
  // iPads call themselves Macs, but Macs have no touch screen.
  const apple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1);
  const android = /Android/.test(agent);
  if (installed || (!apple && !android)) return null;
  if (/FBAN|FBAV|Instagram|Snapchat|LinkedInApp|; wv\)/.test(agent)) return 'inside';
  if (apple) return 'iphone';
  if (offered) return 'button';
  return waited ? 'menu' : null;
}

/** Chrome can offer the install before React starts, so this runs first and keeps the offer. */
export const CATCH_INSTALL = "addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.strivoInstall=e;dispatchEvent(new Event('strivo-install'))})";
