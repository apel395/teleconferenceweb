export const travelTrackingRoute = '/pengajuan-akun-travel/lacak';

export function normalizeTravelReference(reference: string) {
  return reference.trim().toUpperCase();
}

export function travelTrackingPath(reference: string) {
  return travelTrackingRoute + '?' + new URLSearchParams({ref: normalizeTravelReference(reference)});
}
