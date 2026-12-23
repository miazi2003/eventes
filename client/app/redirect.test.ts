import test from 'node:test';
import assert from 'node:assert/strict';
import { getDashboardPath } from './redirect.ts';

test('attendees can return to event details after login', () => {
  const path = '/events/1234567890abcdef12345678';
  assert.equal(getDashboardPath(path, 'attendee'), path);
  assert.equal(getDashboardPath(path, 'organizer'), '/organizer/dashboard');
});
test('redirects reject external, malformed and other-role destinations', () => {
  for (const path of ['https://example.com', '//example.com', '/admin/dashboard', '/events/invalid', '/events/1234567890abcdef12345678?next=https://example.com', null]) {
    assert.equal(getDashboardPath(path, 'attendee'), '/attendee/dashboard');
  }
});
