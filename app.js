(()=>{
const $=id=>document.getElementById(id),esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),opts=(a,v)=>a.map(z=>'<option '+(v===z?'selected':'')+'>'+esc(z)+'</option>').join('');let ph=[];
let session={},page=0,q='',phase='',pending=false;
const main=$('main');
async function call(op,data={}){
 if(pending)throw Error('Tunggu proses sebelumnya');pending=true;document.body.classList.add('busy');$('msg').textContent='Memproses…';
 try{return await new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).api({op,token:session.token,...data}))}
 finally{pending=false;document.body.classList.remove('busy');$('msg').textContent=''}
}
window.addEventListener('unhandledrejection',e=>{$('msg').textContent=e.reason.message||String(e.reason);if($('msg').textContent.includes('masuk kembali'))login()});
function login(){
 document.body.className='';document.querySelector('#shell')?.remove();board=null;session={};q=phase='';page=0;$('user').textContent='';$('exit').hidden=true;
 main.innerHTML='<section class="login"><small>JAWA TENGAH / 2027</small><h1>Masuk IEES 2027</h1><form id="auth"><label>Akun<input required id="uid" autocomplete="username"></label><label>Kode privat<input required id="pw" type="password" autocomplete="current-password"></label><button class="primary">Masuk</button></form></section>';
 $('auth').onsubmit=async e=>{e.preventDefault();session=await call('login',{id:$('uid').value,code:$('pw').value});ph=session.ph;$('user').textContent=session.u.id+' · '+session.u.role;$('exit').hidden=false;mount();await list()}
}
$('exit').onclick=async()=>{try{await call('out')}finally{login()}};

let board=null,view='home',filters={},color='',map=null,leave=()=>true,epoch=0;
const tabs={home:'Dashboard',gis:'Peta GIS',new:'Rekam KUBE',center:'Command Center',queue:'Semua usulan',sync:'Transfer J-KUBE',audit:'Jejak audit',quota:'Kuota dan SDM',docs:'Pusat Dokumen',geo:'Profil GIS',lpj:'Pertanggungjawaban'};
const menu8={A:[['work','Tugas saya'],['st0','Proposal & RAB'],['st1','BNBA & penugasan'],['geo','Profil GIS']],B:[['st2','Wawancara dan usaha'],['advisor','Baseline & intervensi'],['st3','Verifikasi faktual'],['st4','Rekomendasi daerah']],C:[['st5','DESK bersama'],['st6','SK & rekening'],['st7','Pencairan'],['st8','Arsip & pengajuan ulang']],D:[['docs','Pusat Dokumen'],['task','Tugas dan jadwal'],['case','Temuan dan resolusi'],['sla','Waktu pelayanan']]};
const groups=['Pengusulan','Asesmen & verval','Keputusan & bantuan','Dokumen & kendali'];
Object.assign(tabs,{accounts:'Akun petugas',templates:'Template Manager',alloc:'Alokasi & lokus',docs:'Pusat Dokumen'});
function download4(v){
 const b=document.createElement('a');b.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(v.bytes),c=>c.charCodeAt(0))],{type:v.mime}));b.download=v.name;b.click();setTimeout(()=>URL.revokeObjectURL(b.href),30000)
}
async function setup4(k){
 const a=await call('settings');
 main.innerHTML='<section><h1>'+tabs[k]+'</h1><div id="config"></div></section>';
 const c=$('config');
 if(k==='accounts'){
 c.innerHTML='<form class="grid" id="adduser"><label>Nama akun<input id="username" required pattern="[a-z0-9._-]{3,50}"></label><label>Peran<select id="role">'+opts(['KABKOTA','PENDAMPING','KOORDINATOR','KUBE'])+'</select></label><label>Wilayah<select id="area">'+opts(session.areas)+'</select></label><div><button class="primary">Buat akun</button></div></form>'+table(['Akun','Peran','Wilayah','Aktif',''],a.accounts.map(v=>[...v,'']));
 $('adduser').onsubmit=async e=>{e.preventDefault();const code=await call('account',{name:$('username').value,role:$('role').value,area:$('area').value});prompt('Salin kode privat lalu simpan aman',code);setup4(k)};
 c.querySelectorAll('tbody tr').forEach((tr,i)=>{let v=a.accounts[i];if(v[1]==='ADMIN')return;let b=document.createElement('button');b.textContent=v[3]==='YA'?'Nonaktifkan':'Aktifkan';b.onclick=async()=>{if(confirm('Ubah status '+v[0]+'?')){await call('toggle',{name:v[0]});setup4(k)}};tr.lastChild.append(b)})
 }else if(k==='alloc'){
 c.innerHTML='<p>Pisahkan desa dengan titik koma. Jumlah alokasi harus 750.</p><nav class="sticky"><strong id="sum"></strong><button id="apply" class="primary">Simpan alokasi</button></nav>'+a.quotas.map(([w,n,l],i)=>'<div class="alloc"><b>'+esc(w)+'</b><input aria-label="Kuota" id="n'+i+'" type="number" min="0" value="'+n+'"><input aria-label="Desa" id="l'+i+'" value="'+esc(l)+'"></div>').join('');
 const read=()=>a.quotas.map(([w],i)=>[w,+$('n'+i).value,$('l'+i).value]);
 c.oninput=()=>{$('sum').textContent=read().reduce((s,r)=>s+r[1],0)+' / 750 KUBE'};c.oninput();$('apply').onclick=async()=>{await call('allocate',{rows:read()});await list()}
 }else{
 c.innerHTML='<label>Dokumen<select id="template">'+opts(a.tpl.map(v=>v[0]))+'</select></label><div class="grid"><div><label>Impor teks DOCX (tanpa format)<input id="word" type="file" accept=".docx"></label><label>Redaksi<textarea id="body" style="min-height:280px"></textarea></label><div id="tokens"></div></div><div class="paper"><small>CONTOH · DATA FIKTIF</small><pre id="preview"></pre></div></div><button id="apply" class="primary">Simpan versi baru</button>';
 const text=$('body'),sample={nama:'KUBE Melati',desa:'Desa Uji',usaha:'Olahan pangan',ketua:'Ketua contoh',sk:'SK-UJI',nominal:'20.000.000',wilayah:'Wonosobo'};
 $('word').onchange=async()=>{const f=$('word').files[0];if(!f||f.size>2000000)throw Error('Pilih DOCX hingga 2 MB');const bytes=await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(fr.result.split(',')[1]);fr.onerror=no;fr.readAsDataURL(f)});text.value=await call('importText',{bytes});text.oninput()};
 text.oninput=()=>{$('preview').textContent=text.value.replace(/{{(\w+)}}/g,(_,z)=>sample[z]||'['+z+']')};
 for(let key of [...Object.keys(sample),'rab','plan','anggota','ba','tglBA','nomor','ref','fakta']){const b=document.createElement('button');b.textContent='{{'+key+'}}';b.onclick=()=>{text.setRangeText(b.textContent,text.selectionStart,text.selectionEnd,'end');text.oninput();text.focus()};$('tokens').append(b)}
 const sel=$('template');sel.onchange=()=>{text.value=a.tpl[sel.selectedIndex][1];text.oninput()};sel.onchange();
 $('apply').onclick=async()=>{const v=a.tpl[sel.selectedIndex],body=text.value;await call('template',{name:v[0],old:v[1],body});v[1]=body;alert('Versi tersimpan')}
 }
}
function budget4(d){
 const field=$('rab'),host=document.createElement('div');field.closest('label').after(host);
 host.innerHTML='<strong>Rincian anggaran</strong><div id="lines"></div><button type="button" id="plus">Tambah komponen</button> <b id="rupiah"></b>';
 const read=()=>[...host.querySelectorAll('.cost')].map(row=>[...row.querySelectorAll('input')].map(v=>v.value));
 const total=()=>{const data=read();field.readOnly=!!data.length;const n=data.reduce((a,v)=>a+v[1]*v[2],0);$('rupiah').textContent='Rp '+n.toLocaleString('id-ID');field.value=data.length?data.map(v=>v[0]+' • '+v[1]+' × '+v[2]+' = '+v[1]*v[2]).join('\n')+'\nTotal Rp '+n:''};
 function add(v=['',1,0]){const row=document.createElement('div');row.className='cost';row.innerHTML='<input placeholder="Uraian" value="'+esc(v[0])+'"><input type="number" title="Volume" min="0" value="'+esc(v[1])+'"><input type="number" title="Harga satuan" min="0" value="'+esc(v[2])+'"><button type="button">×</button>';row.querySelector('button').onclick=()=>{row.remove();total()};$('lines').append(row);total()}
 (d.budget||[]).forEach(add);$('plus').onclick=()=>{if(!read().length&&field.value&&!confirm('Ganti narasi RAB dengan tabel baru?'))return;add()};host.oninput=total;return read
}
async function files4(key,i,edit){
 const out=$('files'),v=await call('attachments',{key});if(!out.isConnected)return;
 out.innerHTML=table(['Dokumen','Waktu','Pengunggah',''],v.map(z=>[...z,'']));
 out.querySelectorAll('tbody tr').forEach((tr,j)=>{const b=document.createElement('button');b.textContent='PDF';b.onclick=async()=>download4(await call('download',{key,name:v[j][0],at:v[j][1]}));tr.lastChild.append(b)});
 if(edit&&(i<=4||i===7)){out.insertAdjacentHTML('beforeend','<select id="attkey">'+opts(i===7?board.cair:board.pers)+'</select><input type="file" accept=".pdf" id="att"><button id="put">Unggah PDF · maks. 3 MB</button>');
 $('put').onclick=async()=>{const f=$('att').files[0];if(!f||f.size>3000000)throw Error('Pilih PDF maksimal 3 MB');const pdf=await new Promise((ok,no)=>{const t=new FileReader();t.onload=()=>ok(t.result.split(',')[1]);t.onerror=no;t.readAsDataURL(f)});await call('attach',{key,name:$('attkey').value,pdf});files4(key,i,edit)}}
}
async function sla4(){
 const starts=await call('deadlines');
 const rows=board.items.filter(r=>['DESK','Layak','Pencairan'].includes(r[4])).map(r=>{
 const start=starts[r[0]]?.[1]||'',date=new Date(start);
 if(!start||!start.includes('T')||!Number.isFinite(+date))return [r[1],r[4],'Periksa riwayat','—','—'];
 const day=date.getUTCDate();date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+1);date.setUTCDate(Math.min(day,new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate()));
 return [r[1],r[4],start.slice(0,10),date.toISOString().slice(0,10),Math.ceil((date-Date.now())/86400000)]});
 main.innerHTML='<section><h1>Waktu pelayanan</h1><p>Pengingat satu bulan kalender dari masuk DESK untuk penetapan dan dari masuk Pencairan untuk penyaluran, berdasarkan audit ISO (UTC). Tanggal berkas lengkap perlu dikonfirmasi petugas. Angka negatif berarti lewat target.</p>'+table(['KUBE','Tahap','Masuk','Target','Sisa hari'],rows)+'</section>'
}


function mount(){
 document.body.classList.add('in');
 const u=session.u,staff=u.role!=='KUBE',link=(k,l,ico='›')=>'<button data-nav="'+k+'"><span>'+ico+'</span>'+esc(l)+'</button>';
 document.body.insertAdjacentHTML('beforeend','<div id="shell"><aside><div class="brand"><b>K</b><div>KUBE IEES<small>JAWA TENGAH · 2027</small></div></div><div class="scroll"><small>UTAMA</small>'+link('home','Dashboard','⊞')+link('gis','Peta GIS','◎')+(['ADMIN','KOORDINATOR'].includes(u.role)?'':link('new','Rekam KUBE','⊕'))+link('center','Command Center','▦')+(staff?Object.entries(menu8).map(([v,m],i)=>'<details><summary>'+groups[i]+'</summary>'+m.map(([k,l])=>{tabs[k]=l;return link(k,l)}).join('')+'</details>').join(''):link('docs',tabs.docs))+'<small>PENGELOLAAN</small>'+link('queue',tabs.queue)+(staff?link('quota',tabs.quota)+link('audit',tabs.audit):'')+(u.role==='ADMIN'?link('alloc',tabs.alloc)+link('accounts',tabs.accounts)+link('templates',tabs.templates)+link('sync',tabs.sync):'')+'</div><footer>'+esc(u.id)+'<small>'+esc(u.role)+' · '+esc(u.area==='*'?'SEMUA WILAYAH':u.area)+'</small><button id="bye">↪ Keluar</button></footer></aside><div id="bar"><button id="toggle">☰</button><div><small>KUBE · INTEGRATED ECONOMIC EMPOWERMENT SYSTEM</small><strong id="title"></strong></div><mark>'+esc(u.role)+'</mark></div></div>');
 $('bye').onclick=()=>$('exit').click();$('toggle').onclick=()=>document.body.classList.toggle('fold');
 $('shell').onclick=e=>{const b=e.target.closest('[data-nav]');if(b)go(b.dataset.nav)};
}
function title(t){$('title').textContent=t;document.querySelectorAll('[data-nav]').forEach(b=>b.classList.toggle('on',b.dataset.nav===view))}
async function list(){board=await call('board');go('home',true)}
function go(k,force=false){
 if(pending||!board||!force&&!leave())return;
 leave=()=>true;epoch++;view=k;filters={};page=0;color='';title(tabs[k]);window.scrollTo(0,0);if(innerWidth<850)document.body.classList.remove('fold');
 if(k==='new')return open();
 if(board.modules[k])return modulePage(k);
 if(k==='audit')return trail();
 if(k==='quota'||k==='center')return center();
 if(['alloc','accounts','templates'].includes(k))return setup4(k);if(k==='sla')return sla4();if(/^st[0-8]$/.test(k))filters[4]=ph[+k.slice(2)];draw()
}
const status=r=>r[4]==='Ditolak'?'Merah':['Layak','Pencairan'].includes(r[4])?'Hijau':'Kuning';
const cell=(r,k)=>String(Number.isInteger(+k)?r[k]??'':r[12][k]||'');
const table=(h,a)=>'<div class="table"><table><thead><tr>'+h.map(l=>'<th>'+esc(l)+'</th>').join('')+'</tr></thead><tbody>'+a.map(z=>'<tr>'+z.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function center(){
 let rows=board.items;
 const regions=board.quotas.map(([w,n,l])=>{const a=rows.filter(r=>r[2]===w),pass=a.filter(r=>status(r)==='Hijau').length;return [w,n,a.length,pass,n-pass,a.filter(r=>r[8]==='Terkirim').length,l]});
 const staff=[...new Set(rows.flatMap(r=>[r[10],r[11]]).filter(Boolean))];
 main.innerHTML='<section><h1>'+tabs[view]+'</h1>'+ph.map(p=>'<button data-stage="'+p+'">'+p+' · '+rows.filter(r=>r[4]===p).length+'</button> ').join('')+'<h2>Distribusi wilayah</h2>'+table(['Kabupaten/kota','Kuota','Usulan','Layak','Sisa','Transfer','Lokus'],regions)+'<h2>Beban petugas</h2>'+table(['Akun','Pendamping','Koordinator'],staff.map(v=>[v,...[10,11].map(k=>rows.filter(r=>r[k]===v&&r[4]!=='Ditolak').length)]))+'</section>';
 main.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{filters[4]=b.dataset.stage;view='queue';title(tabs.queue);draw()})
}
async function trail(){const a=await call('trail');main.innerHTML='<section><h1>Jejak audit</h1>'+table(['Waktu','Petugas','Kelompok','Aksi','Versi'],a)+'</section>'}
function draw(){
 const u=session.u,labels={2:'Kabupaten / kota',kec:'Kecamatan',3:'Desa / kelurahan',sumber:'Kuota dari',4:'Tahap',10:'Pendamping',klaster:'Klaster usaha',8:'Transfer'};
 const a=board.items.filter(r=>view==='sync'?status(r)==='Hijau':view==='ews'?status(r)==='Kuning'&&Date.now()-Date.parse(r[9])>7*86400000:view==='work'?({BNBA:'KABKOTA',Asesmen:'PENDAMPING',Verval:'KOORDINATOR',Rekomendasi:'KABKOTA',DESK:'ADMIN',Layak:'ADMIN',Pencairan:'ADMIN'}[r[4]]===u.role||['Proposal','Ditolak'].includes(r[4])&&u.id===r[5]):true);
 const sub=a.filter(r=>Object.entries(filters).every(([k,v])=>!v||(k==='q'?r.slice(1,4).join(' ').toLowerCase().includes(v.toLowerCase()):cell(r,k)===v)));
 const rows=sub.filter(r=>!color||status(r)===color).reverse(),slice=rows.slice(page*20,page*20+20);
 main.innerHTML='<div class="crumb">'+esc(u.id)+' / '+esc(u.role)+' / '+esc(u.area==='*'?'SEMUA WILAYAH':u.area)+'</div><div class="hero"><small>JAWA TENGAH　 /　 2027</small><h1>'+(view==='home'?'Monitor kesiapan KUBE':tabs[view])+'</h1>'+(view==='ews'?'Usulan dalam telaah tanpa pembaruan lebih dari 7 hari':view==='sync'?'Buka kelompok untuk memeriksa dan mengirim data':view==='docs'?'Pilih kelompok untuk membuka dokumen versi tersimpan':'Pengusulan, asesmen lapangan dan verifikasi bantuan')+'</div><div class="cards">'+['Semua','Hijau','Kuning','Merah'].map((l,i)=>'<button data-c="'+(i?l:'')+'" style="--tone:'+['#21465c','#17865f','#e4ac2c','#bb3b4e'][i]+'">'+l+'<b>'+sub.filter(r=>!i||status(r)===l).length+'</b>'+['Usulan','Layak · BA','Perlu telaah','Ditolak'][i]+'</button>').join('')+'</div><section><div class="filter"><strong>▾　GIS · Filter lokasi dan usulan</strong><div class="inputs">'+['2','kec','3','sumber','4','10','q','klaster','8'].map(k=>k==='q'?'<label>Pencarian<input id="search" placeholder="Kelompok atau wilayah" value="'+esc(filters.q)+'"></label>':'<label>'+labels[k]+'<select data-f="'+k+'"><option value="">Semua</option>'+opts([...new Set(a.map(r=>cell(r,k)).filter(Boolean))].sort(),filters[k])+'</select></label>').join('')+'</div><div class="line"><button id="mapBtn">'+(view==='gis'?'Tutup peta':'Buka peta GIS')+'</button><button id="reset">Reset</button><button id="refresh">Muat ulang</button><button id="csv">Ekspor CSV</button></div></div><div id="mapZone"></div><nav><h2>'+rows.length+' usulan '+color+'</h2><div><button id="prev" '+(!page?'disabled':'')+'>←</button> '+(page+1)+' <button id="next" '+((page+1)*20>=rows.length?'disabled':'')+'>→</button></div></nav>'+table(['Kelompok','Wilayah','Desa','Tahap','Pendamping','Transfer',''],slice.map(r=>[r[1],r[2],r[3],r[4],r[10],r[8],'']))+(!rows.length?'<p>Belum ada usulan pada pilihan ini.</p>':'')+'</section>';
 main.querySelectorAll('tbody tr').forEach((tr,i)=>{const b=document.createElement('button');b.textContent='Buka';b.onclick=async()=>{title(slice[i][1]);await open(slice[i][0]);if(view==='advisor'){if($('baseline'))$('baseline').scrollIntoView();else alert('Asesmen kelompok belum tersimpan.')}if(view==='docs')$('doc')?.scrollIntoView()};tr.lastChild.append(b)});
 main.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{color=b.dataset.c;page=0;draw()});
 main.querySelectorAll('[data-f]').forEach(b=>b.onchange=()=>{filters[b.dataset.f]=b.value;page=0;draw()});
 $('search').oninput=e=>{filters.q=e.target.value;page=0;draw();$('search').focus()};
 $('reset').onclick=()=>go(view);$('refresh').onclick=async()=>{board=await call('board');page=0;draw()};
 $('prev').onclick=()=>{page--;draw()};$('next').onclick=()=>{page++;draw()};
 $('csv').onclick=()=>{const b=document.createElement('a');b.href=URL.createObjectURL(new Blob(['\ufeff'+[['Nama','Wilayah','Desa','Tahap','Transfer'],...rows.map(r=>[r[1],r[2],r[3],r[4],r[8]])].map(line=>line.map(v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}));b.download='IEES-2027.csv';b.click();setTimeout(()=>URL.revokeObjectURL(b.href),10000)};
 $('mapBtn').onclick=()=>{view=view==='gis'?'home':'gis';title(tabs[view]);draw()};if(view==='gis')gis(rows)
}
function gis(rows){
 const zone=$('mapZone'),pts=rows.filter(r=>r[12].lat&&r[12].lng);
 zone.innerHTML='<p>'+pts.length+' titik • '+(rows.length-pts.length)+' belum dipetakan. Input koordinat usaha di Profil GIS.</p>';
 if(!pts.length)return;
 const start=()=>{if(!zone.isConnected)return;const div=document.createElement('div');div.style.height='370px';zone.append(div);map=L.map(div);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map);
 const bounds=pts.map(r=>[+r[12].lat,+r[12].lng]);pts.forEach((r,i)=>L.circleMarker(bounds[i],{radius:8,color:({Hijau:'green',Merah:'red',Kuning:'#ce8900'})[status(r)]}).addTo(map).bindPopup(esc(r[1])));map.fitBounds(bounds,{maxZoom:14})};
 if(window.L)return start();const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.append(css);const lib=document.createElement('script');lib.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';lib.integrity='sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';lib.crossOrigin='anonymous';lib.onload=start;lib.onerror=()=>zone.append('Peta tidak dapat dimuat. Daftar tetap tersedia.');document.head.append(lib)
}
async function modulePage(k){
 const [label,states,fields]=board.modules[k],log=await call('entries',{kind:k});
 const pick=board.items.map(r=>'<option value="'+esc(r[0])+'">'+esc(r[1]+' · '+r[3])+'</option>').join('');
 main.innerHTML='<section><h1>'+esc(label)+'</h1><label>Kelompok<select id="pick"><option value="">Pilih KUBE</option>'+pick+'</select></label><div id="summary"></div><form id="entry" hidden><div class="grid">'+fields.map(([name,l,t,a],i)=>'<label>'+esc(l)+(a?'<select id="f'+i+'">'+opts(a)+'</select>':t==='textarea'?'<textarea id="f'+i+'"></textarea>':'<input id="f'+i+'" type="'+(t||'text')+'" '+(t==='number'?'min="0" step="any"':'')+'>')+'</label>').join('')+'<label>Status<select id="state">'+opts(states)+'</select></label></div><button class="primary">Catat kegiatan</button></form></section><section><h2>Riwayat</h2><div id="records"></div></section>';
 const names=new Map(board.items.map(r=>[r[0],r[1]]));
 function render(){
 const id=$('pick').value,z=log.filter(v=>!id||v[1]===id);
 $('entry').hidden=!id;
 $('summary').textContent=k==='ledger'?'Saldo catatan aktif · Rp '+z.reduce((s,v)=>s+(v[3]==='Batal'?0:(v[5].jenis==='Masuk'?1:-1)*Number(v[5].biaya)),0).toLocaleString('id-ID'):k==='plan'?'Total komponen tercatat · Rp '+z.reduce((s,v)=>s+v[5].jumlah*v[5].biaya,0).toLocaleString('id-ID'):'';
 $('records').innerHTML=table(['KUBE','Tanggal','Status','Petugas',...fields.map(f=>f[1])],z.map(v=>[names.get(v[1]),v[0].slice(0,10),v[3],v[4],...fields.map(f=>v[5][f[0]])]))
 }
 $('pick').onchange=()=>{$('entry').reset();render()};render();
 $('entry').onsubmit=async e=>{e.preventDefault();const key=$('pick').value;await call('record',{key,kind:k,state:$('state').value,values:Object.fromEntries(fields.map(([n],i)=>[n,$('f'+i).value]))});if(k==='geo')board=await call('board');await modulePage(k);$('pick').value=key;$('pick').onchange()}
}
async function open(key=''){
 const {r,d,edit,staff,proofs=[],baseline=null}=key?await call('open',{key}):{r:['','','','','Proposal','',0],d:{},edit:true,staff:[]};
 const i=ph.indexOf(r[4]),admin=session.u.role==='ADMIN',names=(d.anggota||'').split('\n').map(z=>z.split('|')[0]),fields=session.forms[i].filter(([k])=>i!==3||k!==(d.jalur==='VA'?'p7':'p8'));
 const buttons=i===8?['Proposal']:i===5?['Layak','Ditolak']:i<7?[ph[i+1]]:[];
 const groups={};
 for(const [k,l,type] of fields){
 const match=k.match(/^a(\d)_/),title=match?'Anggota '+(+match[1]+1)+' • '+names[+match[1]]:i===2?(Number(k.slice(1))<8?'Dinamika kelompok':'Kesiapan usaha'):i===3?(k.startsWith('p')&&k!=='petugas'?'Berkas pengusulan':k.startsWith('vm')?'Konfirmasi anggota':'Verifikasi faktual'):r[4];
 const sel=Array.isArray(type)?'<option value="">Pilih…</option>'+opts(type,d[k]):['PENDAMPING','KOORDINATOR'].includes(type)?'<option value="">Pilih petugas</option>'+staff.filter(v=>v[1]===type).map(v=>'<option value="'+esc(v[0])+'" '+(d[k]===v[0]?'selected':'')+'>'+esc(v[0])+' · '+v[2]+' KUBE</option>').join(''):'';
 const control=sel?'<select id="'+k+'">'+sel+'</select>':type==='memo'?'<textarea id="'+k+'">'+esc(d[k])+'</textarea>':'<input id="'+k+'" type="'+(type==='date'?'date':'text')+'" value="'+esc(d[k])+'">';
 (groups[title]??=[]).push('<label>'+esc(l)+(k.startsWith('vm')?' · '+esc(names[+k.slice(2)]):'')+control+'</label>')
 }
 const review=session.forms.flat().filter(([k])=>d[k]&&!/^a\d/.test(k)).map(([k,l])=>'<small>'+esc(l)+'</small><pre>'+esc(d[k])+'</pre>').join('');
 main.innerHTML='<nav><button id="back">← Daftar</button><mark>'+r[4]+' · v'+r[6]+'</mark></nav><section><h1>'+esc(r[1]||'Pendaftaran calon')+'</h1>'+(d.perbaikan?'<p>Riwayat koreksi · '+esc(d.perbaikan)+'</p>':'')+(key?'<details><summary>Data tersimpan dan rencana pendampingan</summary>'+review+'<pre>'+esc(d.plan)+'</pre></details>':'')+
 (edit?'<form id="work"><p id="progress"></p>'+(i===0?'<p>Urutan anggota mulai dari ketua, sekretaris, bendahara, lalu tujuh anggota.</p>':'')+Object.entries(groups).map(([name,controls],n)=>'<details '+(n===0?'open':'')+'><summary>'+esc(name)+'</summary><div class="grid">'+controls.join('')+'</div></details>').join('')+
 ([3,4,5].includes(i)?'<label>PDF bertanda tangan · '+({3:'BA faktual',4:'Surat rekomendasi',5:'BA DESK untuk keputusan layak'}[i])+'<input type="file" id="file" accept="application/pdf"></label>':'')+([3,4,5,6].includes(i)?'<p><label><input id="sah" type="checkbox"> '+(i===6?'SK dan rekening atau VA atas nama KUBE telah diperiksa':'Dokumen telah disahkan pihak berwenang')+'</label></p>':'')+
 '<div class="line">'+(i!==8?'<button data-next="">Simpan</button>':'')+(i>=1&&i<=5?'<button data-return="1">Kembalikan</button>':'')+buttons.map(v=>'<button class="primary" data-next="'+v+'">'+(i===8?'Ajukan ulang':i===5?v:'Lanjut ke '+v)+'</button>').join('')+'</div></form>':'<p>Menunggu petugas tahap '+r[4]+'.</p>')+'</section>'+
 (key?'<section><h2>Pusat Dokumen</h2><small>Draf berdasarkan versi tersimpan</small><select id="doc">'+opts(session.docs)+'</select><div class="line">'+['preview','pdf','docx',...(i===7?['zip']:[])].map(k=>'<button data-mode="'+k+'">'+(k==='preview'?'Pratinjau':k==='zip'?'ZIP pencairan':k.toUpperCase())+'</button>').join('')+'</div><pre id="paper"></pre></section>':'')+(admin&&[6,7].includes(i)?'<section>'+(r[8]==='Terkirim'?'Terkirim ke J-KUBE':'<button id="send">Transfer ke J-KUBE</button>')+'</section>':'');
 const readBudget=edit&&i===0?budget4(d):()=>undefined;
 if(key){
 const panel=document.createElement('section');panel.innerHTML='<h2>Lampiran dan riwayat PDF</h2><button id="loadFiles">Buka lampiran</button><div id="files"></div>';main.append(panel);$('loadFiles').onclick=()=>files4(key,i,edit);
 if(baseline?.items.length){
 const info=document.createElement('section');info.id='baseline';info.innerHTML='<h2>Profil kapasitas awal</h2><div class="line">'+Object.entries(baseline.skills).map(([k,n])=>'<mark>'+esc(k)+' · '+n+'</mark>').join('')+'</div><p>Peran yang dipilih anggota. Hasil digunakan untuk pendampingan.</p>'+table(['Dimensi','Indikator','Observasi'],baseline.items)+'<pre>'+esc(baseline.plan)+'</pre><button id="baselineDownload">Ekspor ringkasan kelompok</button>';main.firstElementChild.after(info);
 $('baselineDownload').onclick=()=>{const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify({kode:r[0],nikube:r[7],...baseline},null,2)],{type:'application/json'}));link.download='baseline-'+r[0]+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)}
 }}
  let dirty=false,timer;leave=()=>{if(dirty&&!confirm("Tinggalkan perubahan?"))return false;clearTimeout(timer);return true};
 $('back').onclick=()=>{if(!dirty||confirm('Tinggalkan perubahan?')){clearTimeout(timer);dirty=false;list()}};
 window.scrollTo(0,0);
 if(edit){
 const data=()=>Object.fromEntries(fields.map(([k])=>[k,$(k).value]));
 const progress=()=>{$('progress').textContent=Object.values(data()).filter(Boolean).length+' / '+fields.length+' isian terisi · termasuk opsional'};
 progress();$('work').onsubmit=e=>e.preventDefault();
 $('work').oninput=()=>{dirty=true;progress();clearTimeout(timer);
 if(i===2)timer=setTimeout(async()=>{if(!pending&&$('work')&&session.token){const v=data();await call('save',{key,rev:r[6],data:v});r[6]=Number(r[6])+1;dirty=JSON.stringify(data())!==JSON.stringify(v);if(!dirty)$('progress').textContent+=' · Draf tersimpan'}},15000)};
 main.querySelectorAll('#work button[data-next],#work button[data-return]').forEach(b=>b.onclick=async e=>{
 e.preventDefault();clearTimeout(timer);const back=!!b.dataset.return,next=back?ph[[0,0,0,2,3,3][i]]:b.dataset.next,reason=back||i===8?prompt('Alasan dan tindak lanjut'):'';
 if((back||i===8)&&!reason)return;
 if(next&&!confirm('Pindah ke tahap '+next+'?'))return;
 let pdf='',file=$('file')?.files[0];
 if(file&&next&&!back){if(file.size>3000000)throw Error('Maksimal 3 MB');pdf=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result.split(',')[1]);f.onerror=no;f.readAsDataURL(file)})}
 const saved=await call('save',{key,rev:r[6],data:data(),budget:readBudget(),next,back,reason,pdf,sah:!!$('sah')?.checked});
 dirty=false;board=await call('board');await open(saved)
 })
 }
 if($('send'))$('send').onclick=async()=>{if(confirm('Transfer identitas kelompok dan 10 anggota ke tujuan?')){await call('send',{key,rev:r[6]});board=await call('board');await open(key)}};
 for(const k of proofs){const b=document.createElement('button');b.textContent='Unduh bukti '+({verFile:'BA faktual',recFile:'rekomendasi',file:'BA DESK'}[k]);b.dataset.mode='proof';b.dataset.kind=k;$('paper').before(b)}
 main.querySelectorAll('[data-mode]').forEach(b=>b.onclick=async()=>{
 const mode=b.dataset.mode,v=await call(mode==='proof'?'proof':'doc',{key,kind:b.dataset.kind,name:$('doc').value,mode});if(mode==='preview'){$('paper').textContent=v;return}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(v.bytes),c=>c.charCodeAt(0))],{type:v.mime}));a.download=v.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 })
}
login()
})();