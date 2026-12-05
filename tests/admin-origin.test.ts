import { expect, test } from 'vitest';
import { validAdminOrigin } from '../apps/cms/src/admin-origin';

test('accepts the configured public admin behind an internal HTTP proxy', () => {
  expect(
    validAdminOrigin(
      'https://fairy-tails-txie.onrender.com',
      'http://localhost:10000/api/story-import',
      'https://fairy-tails-txie.onrender.com/',
    ),
  ).toBe(true);
});
test('rejects other origins, internal origin, and missing origins', () => {
  for (const origin of [
    null,
    'null',
    'https://evil.example',
    'http://localhost:10000',
    'https://fairy-tails-txie.onrender.com.evil.example',
  ]) {
    expect(
      validAdminOrigin(
        origin,
        'http://localhost:10000/api/story-import',
        'https://fairy-tails-txie.onrender.com',
      ),
    ).toBe(false);
  }
});
test('supports local admin and fails closed for invalid configuration', () => {
  expect(
    validAdminOrigin(
      'http://localhost:3000',
      'http://localhost:3000/api/story-import',
      'http://localhost:3000',
    ),
  ).toBe(true);
  expect(
    validAdminOrigin(
      'http://localhost:3000',
      'http://localhost:3000/api/story-import',
      undefined,
    ),
  ).toBe(true);
  expect(
    validAdminOrigin(
      'http://localhost:3000',
      'http://localhost:3000/api/story-import',
      'invalid',
    ),
  ).toBe(false);
});
