import test from 'node:test';
import assert from 'node:assert/strict';
import { treatment, prac, money, addDays } from '../src/features/bookings/rules.js';

test('treatment and practitioner lookup retain booking configuration', () => {
  assert.equal(treatment('Consultation').deposit, 2500);
  assert.equal(prac('lucy').name, 'Lucy');
  assert.equal(treatment('Unknown treatment'), undefined);
  assert.equal(prac('unknown'), undefined);
});

test('deposits display whole pounds and pence correctly', () => {
  assert.equal(money(2500), '£25');
  assert.equal(money(2599), '£25.99');
});

test('booking date arithmetic survives daylight saving transitions', () => {
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(addDays('2026-10-24', 2), '2026-10-26');
});
