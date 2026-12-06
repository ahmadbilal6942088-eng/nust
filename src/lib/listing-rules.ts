export const DEFAULT_SECURITY_DEPOSIT = 1000;
export function canApproveListing(idChecked: boolean, licenceChecked: boolean, photosChecked: boolean, photoCount: number) {
  return idChecked && licenceChecked && photosChecked && photoCount > 0;
}