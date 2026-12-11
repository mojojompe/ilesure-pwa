import { describe, it, expect } from 'vitest';
import { decideAutoEnable, subscriptionKeyStatus, urlBase64ToUint8Array, type AutoEnableInput } from './pushSupport';

const base: AutoEnableInput = {
  supported: true,
  standalone: true,
  permission: 'default',
  optedOut: false,
  alreadyAsked: false,
};

describe('decideAutoEnable', () => {
  it('asks once in the installed app when permission has never been requested', () => {
    expect(decideAutoEnable(base)).toBe('ask');
  });

  it('never asks automatically in a browser tab', () => {
    expect(decideAutoEnable({ ...base, standalone: false })).toBe('none');
  });

  it('does not ask a second time on the same install', () => {
    expect(decideAutoEnable({ ...base, alreadyAsked: true })).toBe('none');
  });

  it('subscribes quietly when permission is already granted, installed or not', () => {
    expect(decideAutoEnable({ ...base, permission: 'granted' })).toBe('subscribe');
    expect(decideAutoEnable({ ...base, permission: 'granted', standalone: false })).toBe('subscribe');
  });

  it('does nothing once push was switched off on this device, even with permission granted', () => {
    expect(decideAutoEnable({ ...base, optedOut: true })).toBe('none');
    expect(decideAutoEnable({ ...base, optedOut: true, permission: 'granted' })).toBe('none');
  });

  it('does nothing when notifications are blocked at system level', () => {
    expect(decideAutoEnable({ ...base, permission: 'denied' })).toBe('none');
  });

  it('does nothing when the browser cannot do push', () => {
    expect(decideAutoEnable({ ...base, supported: false, permission: 'granted' })).toBe('none');
  });
});

describe('subscriptionKeyStatus', () => {
  const keyA = 'BA5-IiK8vFEx-9NQLspSDtTC2HXBlUZV8BQnrKDEAA2Rw9q7clSV1mmZuxzNs-R9woyXaFnBvkJSzaFjr1-ZXOw';
  const keyB = 'BCnW17-pLmhx35RPgU2KoXap1x0ZiPsqzRObks0wG6HTNRVNn7c4eTg-I5dlEkpLUXHHdKDr-sLopd0z0HWgnoY';

  it('decodes a VAPID public key to 65 bytes', () => {
    expect(urlBase64ToUint8Array(keyA)).toHaveLength(65);
  });

  it('reports a match for the same key', () => {
    const current = urlBase64ToUint8Array(keyA);
    const existing = urlBase64ToUint8Array(keyA).buffer as ArrayBuffer;
    expect(subscriptionKeyStatus(existing, current)).toBe('match');
  });

  it('reports a mismatch for a different key', () => {
    const current = urlBase64ToUint8Array(keyA);
    const existing = urlBase64ToUint8Array(keyB).buffer as ArrayBuffer;
    expect(subscriptionKeyStatus(existing, current)).toBe('mismatch');
  });

  it('reports unknown when the browser does not expose the key', () => {
    expect(subscriptionKeyStatus(null, urlBase64ToUint8Array(keyA))).toBe('unknown');
    expect(subscriptionKeyStatus(undefined, urlBase64ToUint8Array(keyA))).toBe('unknown');
  });
});
