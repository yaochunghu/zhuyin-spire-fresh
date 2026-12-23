import { expect, it } from 'vitest';
import { ROLE_TABLE } from '../../src/theme';

type RGB = [number, number, number];
function rgb(hex: string): RGB {
  return [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255) as RGB;
}
function luminance(color: RGB): number {
  const linear = color.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return linear[0]! * 0.2126 + linear[1]! * 0.7152 + linear[2]! * 0.0722;
}
function contrast(front: RGB, back: RGB, alpha = 1): number {
  const mixed = front.map((channel, i) => channel * alpha + back[i]! * (1 - alpha)) as RGB;
  const a = luminance(mixed), b = luminance(back);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
it('meets every declared VS-A01-rev3 contrast pair in each applicable theme', () => {
  const roles = new Map(ROLE_TABLE.roles.map(role => [role.id, role]));
  for (const pair of ROLE_TABLE.pairs) for (const theme of ['light', 'dark'] as const) {
    if ('themes' in pair && !pair.themes?.includes(theme)) continue;
    const fg = roles.get(pair.fg), bg = roles.get(pair.bg);
    expect(fg, pair.fg).toBeDefined(); expect(bg, pair.bg).toBeDefined();
    let ratio = contrast(rgb(fg![theme]), rgb(bg![theme]), 'alpha' in pair ? pair.alpha : 1);
    if ('alt' in pair && pair.alt) ratio = Math.max(ratio, contrast(rgb(roles.get(pair.alt)![theme]), rgb(bg![theme])));
    expect(ratio, `${theme}: ${pair.fg} on ${pair.bg}`).toBeGreaterThanOrEqual(pair.min);
  }
});
