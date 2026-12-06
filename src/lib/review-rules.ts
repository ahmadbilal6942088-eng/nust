export const cancellationReasons = ['Plans changed', 'Bike unavailable', 'Safety concern', 'Emergency', 'Other'] as const;
export function canRequestCancellation(status: string) { return ['requested', 'confirmed', 'active'].includes(status); }
export function validCancellation(reason: string, details: string) { return cancellationReasons.some(r => r === reason) && (reason !== 'Other' || details.trim().length >= 5); }
export function validPhone(phone: string) { return /^\+?[0-9 ]{7,16}$/.test(phone.trim()); }
export function validCnic(cnic: string) { return /^[0-9]{13}$/.test(cnic); }
export function canReviewPayment(isAdmin: boolean) { return isAdmin; }
export function cancellationClockTime(now: number, cancelledAt: string | null) { return cancelledAt ? Date.parse(cancelledAt) : now; }
