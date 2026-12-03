const wib = 'Asia/Jakarta';

export function departureDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: wib, dateStyle: 'long' }).format(new Date(value));
}

export function departureTime(value: string) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: wib, hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

export function departureDateInput(value: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: wib, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date(value));
  return ['year', 'month', 'day'].map(key => parts.find(part => part.type === key)?.value).join('-');
}

export const unpublishedDepartureMessage = 'Jadwal keberangkatan untuk kloter Anda belum dipublikasikan oleh Kanwil.';
