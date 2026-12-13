import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localDate, addDays, weekStart, weekday, daysBetween, mmss } from '../js/util.js';
test('localDate garde la date locale', () => assert.equal(localDate(new Date(2026, 11, 13, 23, 30)), '2026-12-13'));
test('addDays et weekStart', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(weekStart('2026-12-13'), '2026-12-07');
  assert.equal(weekday('2026-12-14'), 0);
  assert.equal(daysBetween('2026-12-07', '2026-12-09'), 2);
  assert.equal(mmss(90), '1:30');
});
