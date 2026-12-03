/** Open a WhatsApp draft from a public form submission without sending any message automatically.
 * The blank tab is created during the user gesture so browsers do not block a later
 * navigation after awaiting the API. Nothing is shared when a submission fails.
 */
export function whatsappDraftUrl(message:string):string{
 return 'https://wa.me/?text='+encodeURIComponent(message);
}
export function beginWhatsAppDraft(){
 const popup=window.open('about:blank','_blank');
 if(popup){
  popup.opener=null;
  popup.document.title='Menyiapkan tiket WhatsApp';
  popup.document.body.textContent='Menyimpan pengajuan ke Kemenhaj Riau…';
 }
 return {
  complete(message:string){
   if(!popup||popup.closed)return false;
   try{popup.location.replace(whatsappDraftUrl(message));return true}
   catch{return false}
  },
  cancel(){try{if(popup&&!popup.closed)popup.close()}catch{/* tab already closed */}}
 };
}
export function publicReceiptMessage(service:string,reference:string,details:string[]=[]):string{
 return ['Kemenhaj Riau — Bukti Pengajuan', 'Layanan: '+service, 'Nomor referensi: '+reference,
   ...details.filter(Boolean),'Status: Pengajuan diterima; menunggu tindak lanjut Kanwil.',
   'Pesan ini disimpan/dikirim sendiri melalui WhatsApp. Periksa halaman status untuk informasi terbaru.'].join('\n');
}
