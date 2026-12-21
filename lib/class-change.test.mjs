import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classChangeText } from './cabin.ts';

const base = { requested: 'B', shown: ['E'], missingLegs: [0], wholeTrip: true };

test('one-way: names the missing class and what is shown', () => {
  const t = classChangeText({ ...base, shown: ['PE', 'E'] }, ['Kolkata → Delhi']);
  assert.equal(t.title, 'No Business Class flights available');
  assert.match(t.message, /showing Premium Economy and Economy flights instead/);
});

test('round trip: only the return lacks the class', () => {
  const t = classChangeText({ ...base, missingLegs: [1], wholeTrip: false }, ['A → B', 'B → A']);
  assert.match(t.message, /no Business Class flights for B → A/);
  assert.match(t.message, /still available on the rest/);
});

test('round trip searched again as a whole', () => {
  const t = classChangeText({ ...base, missingLegs: [1] }, ['A → B', 'B → A']);
  assert.match(t.message, /Economy flights for your whole trip/);
});
