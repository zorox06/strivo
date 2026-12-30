import { describe, expect, it } from 'vitest';
import { installWay } from '../src/lib/install';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const PIXEL = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
const ask = (agent: string, more = {}) => installWay({ agent, touchPoints: 5, installed: false, offered: false, waited: false, ...more });

describe('installWay', () => {
  it('shows steps on iPhone and iPad', () => { expect(ask(IPHONE)).toBe('iphone'); expect(ask(MAC)).toBe('iphone'); });
  it('uses the real install on Android', () => expect(ask(PIXEL, { offered: true })).toBe('button'));
  it('waits for Android to offer, then shows steps', () => { expect(ask(PIXEL)).toBeNull(); expect(ask(PIXEL, { waited: true })).toBe('menu'); });
  it('sends people out of in-app browsers', () => { expect(ask(`${IPHONE} Instagram 350.0`)).toBe('inside'); expect(ask(PIXEL.replace('Pixel 8', 'Pixel 8; wv'), { offered: true })).toBe('inside'); });
  it('stays away once installed, and on computers', () => { expect(ask(IPHONE, { installed: true })).toBeNull(); expect(ask(MAC, { touchPoints: 0, waited: true })).toBeNull(); });
});
