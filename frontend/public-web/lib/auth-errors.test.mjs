import assert from 'node:assert/strict';
import test from 'node:test';
import { authErrorText, bookingCopy } from './i18n.ts';

test('sign-in errors tell the customer what to do, without saying which part was wrong', () => {
  for (const lang of ['vi', 'en']) {
    const copy = bookingCopy[lang];
    const text = (code) => authErrorText(code, copy);
    assert.equal(text('auth/wrong-password'), text('auth/user-not-found'));
    assert.equal(text('auth/invalid-credential'), text('auth/user-not-found'));
    assert.equal(text('auth/network-request-failed'), copy.unreachable);
    const others = ['auth/wrong-password', 'auth/email-already-in-use', 'auth/invalid-email', 'auth/weak-password', 'auth/too-many-requests', 'auth/popup-blocked', 'auth/anything-else'].map(text);
    assert.equal(new Set(others).size, others.length);
    assert.equal(text(undefined), copy.account.failed);
    // Closing Google's window is a choice, not a fault.
    assert.equal(text('auth/popup-closed-by-user'), '');
    assert.equal(text('auth/cancelled-popup-request'), '');
  }
});
