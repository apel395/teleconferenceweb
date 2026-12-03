/** Staff-only Hajj return report text. Public/shareable variant omits identifying health cases. */
export type ReturnDetails={
 origin_airport?:string;destination_airport?:string;
 risk_total?:number|null;risk_male?:number|null;risk_female?:number|null;
 mutation_in_count?:number|null;mutation_out_count?:number|null;
 supervision_count?:number|null;ambulance_count?:number|null;
 inflight_handling?:string;ambulance_details?:string;all_indonesia_url?:string;important_notes?:string;
};
export type ReturnReportRecord={
 kloter_code?:string;hajj_year?:number|null;regions?:string[];wave?:number|null;
 flight_number?:string;origin?:string;destination?:string;departure_at?:string|null;arrival_at?:string|null;
 total_people?:number|null;male_count?:number|null;female_count?:number|null;
 risk_high?:number|null;risk_medium?:number|null;risk_low?:number|null;non_risk?:number|null;
 under_60?:number|null;age_60_plus?:number|null;wheelchair_count?:number|null;
 hospitalized_count?:number|null;death_count?:number|null;
 staff?:Record<string,string>[];accommodation?:Record<string,string>[];
 disease_counts?:Record<string,string>[];sensitive_cases?:Record<string,string>[];
 notes?:string|null;report_details?:ReturnDetails;
};
const str=(v:unknown)=>v===undefined||v===null||v===''?'—':String(v);
const lines=(v:string)=>v.trim().split('\n').filter(Boolean);
const date=(v:string|null|undefined,zone:string)=>!v?'—':new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(v));
const section=(name:string,rows:string[])=>['','*'+name+'*','=======================',...rows];
const casetype=(value:string)=>value.toLowerCase().normalize('NFKD');
export function hajjReturnReportText(record:ReturnReportRecord,includeSensitive=false):string{
 const r=record,d=r.report_details||{},staff=r.staff||[],hotels=r.accommodation||[],diseases=(r.disease_counts||[]).slice(0,10),cases=r.sensitive_cases||[];
 const has=(kind:string)=>cases.filter(x=>casetype(x['Jenis kasus']||'').includes(kind));
 const details=(kind:string)=>has(kind).map((c,i)=>String(i+1)+'. '+str(c['Nama jemaah'])+' / '+str(c['Nomor porsi'])+' / '+str(c['Usia'])+' th / '+str(c['Diagnosis'])+' / '+str(c['Asal kloter'])+' / '+str(c['Catatan']));
 const special=(label:string,count:unknown,kind:string)=>[label+': '+str(count)+' orang',...(includeSensitive?details(kind):[])];
 const output=[
  '*LAPORAN KEPULANGAN KLOTER '+str(r.kloter_code)+' ('+(r.regions||[]).join(', ')+')*',
  '',"Assalamu'alaikum wr. wb.",
  ...section('INFORMASI PENERBANGAN',[
   'Kode: '+str(r.kloter_code),'Gelombang: '+str(r.wave),
   'Flight: '+str(r.flight_number),
   'Asal: '+str(r.origin)+' - '+str(d.origin_airport),
   'Estimasi Take Off: '+date(r.departure_at,'Asia/Riyadh')+' WAS',
   'Tujuan: '+str(r.destination)+' - '+str(d.destination_airport),
   'Estimasi Landing: '+date(r.arrival_at,'Asia/Jakarta')+' WIB',
  ]),
  ...section('INFORMASI PETUGAS',staff.length?staff.map(x=>str(x.Jabatan)+': '+str(x.Nama)+' ('+str(x.Kontak)+')'):['Belum diisi']),
  ...section('INFORMASI PENEMPATAN KLOTER',hotels.length?hotels.map(x=>str(x.Kota)+' · Sektor '+str(x.Sektor)+' · '+str(x.Hotel)):['Belum diisi']),
  ...section('INFORMASI KONDISI JAMAAH',[
   'Total jemaah + petugas: '+str(r.total_people)+' orang',
   'Laki-laki: '+str(r.male_count)+' orang','Perempuan: '+str(r.female_count)+' orang',
   '', 'Top 10 penyakit:',...(diseases.length?diseases.map((x,i)=>String(i+1)+'. '+str(x['Kode / penyakit'])+' '+str(x.Jumlah)):['Belum diisi']),
   '', 'Jemaah risti: '+str(d.risk_total),'Risti L: '+str(d.risk_male),'Risti P: '+str(d.risk_female),
   'Risti berat: '+str(r.risk_high),'Risti sedang: '+str(r.risk_medium),'Risti ringan: '+str(r.risk_low),
   'Non Risti: '+str(r.non_risk),'Usia <60: '+str(r.under_60),'Usia >=60: '+str(r.age_60_plus)
  ]),
  ...section('INFORMASI KONDISI KHUSUS',[
   ...special('Jemaah membutuhkan kursi roda',r.wheelchair_count,'kursi roda'),
   '', 'Jemaah yang masih dirawat: '+str(r.hospitalized_count)+' orang',
   '',...special('Mutasi keluar',d.mutation_out_count,'mutasi keluar'),
   '',...special('Mutasi masuk / Tanazul',d.mutation_in_count,'mutasi masuk'),
   '',...special('Jemaah perlu pengawasan',d.supervision_count,'pengawasan'),
   '', 'Penanganan selama penerbangan: '+str(d.inflight_handling),
   'Jemaah membutuhkan ambulans saat tiba: '+str(d.ambulance_count),
   'Keterangan ambulans: '+str(d.ambulance_details),
   '',...special('Jemaah meninggal',r.death_count,'meninggal'),
   '', 'Pengisian All Indonesia: '+str(d.all_indonesia_url),
   'Catatan penting untuk PPIH Embarkasi: '+str(d.important_notes)
  ]),
  '', 'Demikian laporan kepulangan ini kami buat.',"Wassalamu'alaikum wr. wb.",'','*Petugas Kloter '+str(r.kloter_code)+'*'
 ];
 if(!includeSensitive)output.push('','[Rincian identitas dan diagnosis jemaah tidak disertakan dalam ringkasan ini.]');
 return lines(output.join('\n')).join('\n');
}
