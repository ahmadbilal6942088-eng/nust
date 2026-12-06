import { describe, expect, it } from 'vitest';
import { DEFAULT_SECURITY_DEPOSIT, canApproveListing } from './listing-rules';
describe('listing requirements', () => {
  it('uses a PKR 1,000 refundable deposit', () => expect(DEFAULT_SECURITY_DEPOSIT).toBe(1000));
  it('requires the host ID check', () => expect(canApproveListing(false, true, true, 1)).toBe(false));
  it('requires the licence check', () => expect(canApproveListing(true, false, true, 1)).toBe(false));
  it('requires bike photo inspection', () => expect(canApproveListing(true, true, false, 1)).toBe(false));
  it('requires an uploaded bike photo', () => expect(canApproveListing(true, true, true, 0)).toBe(false));
  it('allows approval after all checks', () => expect(canApproveListing(true, true, true, 2)).toBe(true));
});