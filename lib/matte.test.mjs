import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

// The client wants matte colours across the whole site: solid fills only.
const BANNED = [
  [/bg-(gradient|linear|radial|conic)-|(linear|radial|conic)-gradient\(|<(linear|radial)Gradient/, 'gradient'],
  [/backdrop-(blur|filter)|\bblur-(\d?xl|lg|md|sm|\[)/, 'frosted glass / blurred glow'],
  [/drop-shadow|text-shadow|textShadow/, 'glow'],
  [/shadow-\[(?!inset)[^\]]*_[1-9]\dpx|['"`:] ?-?\d+(px)? -?\d+px [1-9]\dpx [^'"`]*rgba?\(/, 'large soft shadow (fades like a gradient)'],
  [/bg-white\/(?:\d|[12]\d|\[0)(?![\d])/, 'see-through white fill (looks like glass)'],
  [/shadow-(red|orange|amber|yellow|green|emerald|teal|sky|blue|indigo|purple|pink|rose)-\d/, 'coloured shadow'],
];

test('no gradients, glows or glass anywhere on the site', () => {
  const found = [];
  for (const file of globSync('{app,components,contexts,lib}/**/*.{ts,tsx,css}')) {
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        for (const [re, what] of BANNED) if (re.test(line)) found.push(`${file}:${i + 1} ${what}`);
      });
  }
  assert.deepEqual(found, []);
});
