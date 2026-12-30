import { travelTrackingPath } from './travelTracking';

/** Open a prepared message in the browser's logged-in WhatsApp Web session.
 * No message is sent by the application or without a Kanwil operator clicking Send.
 */
export function indonesiaWhatsAppNumber(raw: string | null | undefined): string | null {
 const cleaned=(raw||'').trim().replace(/[\s().-]/g,'');
 const digits=cleaned.startsWith('+')?cleaned.slice(1):cleaned;
 const normalized=digits.startsWith('0')?'62'+digits.slice(1):digits.startsWith('8')?'62'+digits:digits;
 return /^628[0-9]{7,12}$/.test(normalized)?normalized:null;
}
export function kanwilWhatsAppUrl(phone:string|null|undefined,message:string):string|null{
 const number=indonesiaWhatsAppNumber(phone);
 if(!number)return null;
 return 'https://web.whatsapp.com/send?phone='+number+'&text='+encodeURIComponent(message);
}
export function kanwilReceiptMessage(data:{
 service:string;reference:string;name?:string|null;status:string;
 schedule?:string|null;meetingUrl?:string|null;nextStep?:string|null;
 trackingType?:'travel-account';
}):string{
 const lines=['Assalamu\u2019alaikum.','Kantor Wilayah Kementerian Haji dan Umrah Provinsi Riau.',
  '', 'Informasi layanan Anda:',
  'Layanan: '+data.service,
  'Nomor tiket: '+data.reference,
  ...(data.name?['Pemohon: '+data.name]:[]),
  'Status: '+data.status,
  ...(data.schedule?['Jadwal (WIB): '+data.schedule]:[]),
  ...(data.meetingUrl?['Tautan pertemuan: '+data.meetingUrl]:[]),
  ...(data.nextStep?['Tindak lanjut: '+data.nextStep]:[]),
  '',
  ...(data.trackingType==='travel-account' ? [
   'Cek status pengajuan: https://sapahajiriau.com'+travelTrackingPath(data.reference),
   'Gunakan kunci pelacakan yang ditampilkan saat pengajuan. Jika kunci tidak tersimpan, hubungi Admin Kanwil.',
  ] : ['Silakan periksa status tiket melalui https://sapahajiriau.com/cek-status.']),
  'Pesan disiapkan oleh petugas Kanwil.'];
 return lines.join('\n');
}
