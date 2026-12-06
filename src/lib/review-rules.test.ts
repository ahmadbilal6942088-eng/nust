import { describe, expect, it } from 'vitest';
import { canRequestCancellation, validCancellation, validPhone, validCnic, canReviewPayment, cancellationClockTime } from './review-rules';
describe('admin review rules', () => {
 it('only admin can review payments', () => { expect(canReviewPayment(false)).toBe(false); expect(canReviewPayment(true)).toBe(true); });
 it('allows early active-ride cancellation requests', () => expect(canRequestCancellation('active')).toBe(true));
 it('does not cancel completed rides', () => expect(canRequestCancellation('completed')).toBe(false));
 it('requires a specified reason', () => expect(validCancellation('', '')).toBe(false));
 it('requires explanation for Other', () => { expect(validCancellation('Other', '')).toBe(false); expect(validCancellation('Other', 'Unexpected emergency')).toBe(true); });
 it('runs while request awaits approval', () => expect(cancellationClockTime(2000, null)).toBe(2000));
 it('freezes at approved cancellation time', () => expect(cancellationClockTime(9999, '1970-01-01T00:00:02Z')).toBe(2000));
 it('requires phone for accounts', () => { expect(validPhone('')).toBe(false); expect(validPhone('03001234567')).toBe(true); });
 it('requires a 13-digit CNIC', () => { expect(validCnic('1234512345671')).toBe(true); expect(validCnic('12345')).toBe(false); });
});
