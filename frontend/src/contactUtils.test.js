import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_EMAIL_LEN,
  MAX_MESSAGE_LEN,
  MAX_NAME_LEN,
  parseApiError,
  validateContactForm,
} from './contactUtils.js';

test('validateContactForm trims and accepts valid submission', () => {
  const res = validateContactForm({
    name: '  Ashish Pradhan  ',
    email: '  ashish@example.com  ',
    message: '  Let us build something great.  ',
  });
  assert.deepEqual(res, {
    valid: true,
    payload: {
      name: 'Ashish Pradhan',
      email: 'ashish@example.com',
      message: 'Let us build something great.',
    },
  });
});

test('validateContactForm rejects empty and whitespace-only inputs', () => {
  for (const input of [
    { name: '', email: 'a@b.com', message: 'hi' },
    { name: '   ', email: 'a@b.com', message: 'hi' },
    { name: 'Alice', email: '   ', message: 'hi' },
    { name: 'Alice', email: 'a@b.com', message: '   ' },
    null,
  ]) {
    const res = validateContactForm(input);
    assert.equal(res.valid, false);
    assert.match(res.error, /required/i);
  }
});

test('validateContactForm rejects invalid email and oversized fields', () => {
  assert.equal(validateContactForm({ name: 'A', email: 'invalid', message: 'hi' }).valid, false);
  assert.equal(validateContactForm({ name: 'A', email: 'a@b', message: 'hi' }).valid, false);
  assert.equal(
    validateContactForm({ name: 'A'.repeat(MAX_NAME_LEN + 1), email: 'a@b.com', message: 'hi' }).valid,
    false
  );
  assert.equal(
    validateContactForm({ name: 'A', email: `${'a'.repeat(MAX_EMAIL_LEN)}@b.com`, message: 'hi' }).valid,
    false
  );
  assert.equal(
    validateContactForm({ name: 'A', email: 'a@b.com', message: 'M'.repeat(MAX_MESSAGE_LEN + 1) }).valid,
    false
  );
});

test('parseApiError extracts JSON error without crashing on HTML 500 bodies', async () => {
  const jsonErr = new Response(JSON.stringify({ error: 'Invalid email' }), { status: 400 });
  assert.equal(await parseApiError(jsonErr), 'Invalid email');

  const htmlErr = new Response('<!doctype html><h1>500 Internal Server Error</h1>', { status: 500 });
  assert.equal(await parseApiError(htmlErr), 'Request failed (500)');

  const emptyErr = new Response('', { status: 502 });
  assert.equal(await parseApiError(emptyErr), 'Request failed (502)');
});
