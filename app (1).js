/**
 * GOSH app.js — Full frontend logic
 * Creator: Andika Saputra | todigosh@gmail.com
 */

const G = { user:null, games:[], page:1, filter:{platform:'all',genre:'all',q:'',sort:'new'} };

/* ── API ─────────────────────────────────────────────────────────── */
async function api(path, method='GET', body=null){
  const o={method,headers:{'Content-Type':'application/json'},credentials:'include'};
  if(body) o.body=JSON.stringify(body);
  const r=await fetch('/api'+path,o);
  const d=await r.json();
  if(!r.ok) throw new Error(d.error||'Error');
  return d;
}
async function apiForm(path,fd){
  const r=await fetch('/api'+path,{method:'POST',body:fd,credentials:'include'});
  const d=await r.json();
  if(!r.ok) throw new Error(d.error||'Error');
  return d;
}

/* ── Toast ───────────────────────────────────────────────────────── */
function toast(msg,type='info',dur=4000){
  let t=document.getElementById('toast');
  if(!t){t=document.createElement('div');t.id='toast';t.className='toast';document.body.appendChild(t);}
  t.textContent=msg; t.className=`toast ${type} show`;
  clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove('show'),dur);
}

/* ── Modal ───────────────────────────────────────────────────────── */
function openModal(id){const e=document.getElementById(id);if(e){e.classList.add('open');e.style.display='flex';}}
function closeModal(id){const e=document.getElementById(id);if(e){e.classList.remove('open');e.style.display='none';e.querySelectorAll('.form-error,.form-success').forEach(x=>x.textContent='');}}
function switchModal(a,b){closeModal(a);openModal(b);}
document.addEventListener('keydown',e=>{if(e.key==='Escape') document.querySelectorAll('.modal-overlay.open').forEach(m=>{m.classList.remove('open');m.style.display='none';});});
document.addEventListener('click',e=>{if(e.target.classList.contains('modal-overlay')){e.target.classList.remove('open');e.target.style.display='none';}});

/* ── Auth ────────────────────────────────────────────────────────── */
async function checkAuth(){
  try{const d=await api('/auth/me');G.user=d.user;updateNav();}
  catch{G.user=null;updateNav();}
}

function updateNav(){
  const auth=document.getElementById('navAuthArea');
  const user=document.getElementById('navUserArea');
  const uplink=document.getElementById('navUploadLink');
  if(!auth||!user) return;
  if(G.user){
    auth.style.display='none'; user.style.display='flex';
    const av=document.getElementById('navAvatar');
    const nm=document.getElementById('navUserName');
    const dn=document.getElementById('dropdownName');
    const de=document.getElementById('dropdownEmail');
    if(av) av.textContent=G.user.username[0].toUpperCase();
    if(nm) nm.textContent=G.user.username;
    if(dn) dn.textContent=G.user.username;
    if(de) de.textContent=G.user.email;
    if(uplink) uplink.style.display='flex';
    // Update sidebar quota box
    updateSidebarQuota();
  } else {
    auth.style.display='flex'; user.style.display='none';
    if(uplink) uplink.style.display='none';
  }
}

function updateSidebarQuota(){
  const el=document.getElementById('sidebarQuotaBox');
  if(!el||!G.user) return;
  if(G.user.is_pro){
    el.querySelector('.f2p-title').textContent='Publisher Pro ✓';
    el.querySelector('.f2p-sub').textContent='Upload tanpa batas';
    const btn=el.querySelector('.btn-upgrade');
    if(btn){btn.textContent='Pro Aktif';btn.className='btn-upgrade pro';btn.disabled=true;}
  } else {
    const rem=Math.max(0,2-G.user.upload_count);
    el.querySelector('.f2p-sub').textContent=`Sisa ${rem} dari 2 upload gratis`;
  }
}

async function doRegister(){
  const username=val('regUsername'),email=val('regEmail'),password=val('regPassword');
  const err=document.getElementById('registerError');
  err.textContent='';
  if(!username||!email||!password){err.textContent='Semua kolom wajib diisi';return;}
  try{
    const d=await api('/auth/register','POST',{username,email,password});
    G.user=d.user; updateNav(); closeModal('registerModal');
    toast(`✅ Selamat datang, ${G.user.username}!`,'success');
    setTimeout(()=>location.reload(),800);
  }catch(e){err.textContent=e.message;}
}

async function doLogin(){
  const email=val('loginEmail'),password=val('loginPassword');
  const err=document.getElementById('loginError');
  err.textContent='';
  if(!email||!password){err.textContent='Email dan password wajib diisi';return;}
  try{
    const d=await api('/auth/login','POST',{email,password});
    G.user=d.user; updateNav(); closeModal('loginModal');
    toast(`👋 Selamat datang, ${G.user.username}!`,'success');
    setTimeout(()=>location.reload(),800);
  }catch(e){err.textContent=e.message;}
}

async function doLogout(){
  await api('/auth/logout','POST').catch(()=>{});
  G.user=null; updateNav(); toast('👋 Sampai jumpa!','info');
  setTimeout(()=>window.location.href='/',600);
}

/* ── Sidebar quick redeem ─────────────────────────────────────────── */
async function sidebarRedeem(){
  const code=(document.getElementById('sidebarRedeemInput')?.value||'').trim().toUpperCase();
  if(!G.user){openModal('loginModal');return;}
  if(!code){toast('Masukkan kode redeem','error');return;}
  try{
    const d=await api('/redeem/use','POST',{code});
    toast(`🎮 ${d.message}`,'success');
    document.getElementById('sidebarRedeemInput').value='';
    setTimeout(()=>window.location.href='/library',1200);
  }catch(e){toast(e.message,'error');}
}

/* ── Games ────────────────────────────────────────────────────────── */
async function loadGames(reset=false){
  if(reset){G.page=1;G.games=[];}
  const grid=document.getElementById('gamesGrid');
  const empty=document.getElementById('gamesEmpty');
  if(!grid) return;

  const p=new URLSearchParams({
    platform:G.filter.platform, genre:G.filter.genre,
    q:G.filter.q, sort:G.filter.sort, page:G.page, per_page:20
  });
  try{
    const d=await api('/games/?'+p);
    if(reset) grid.innerHTML='';
    if(d.games.length===0&&G.page===1){
      grid.style.display='none';
      if(empty) empty.style.display='block';
      return;
    }
    if(empty) empty.style.display='none';
    grid.style.display='grid';
    d.games.forEach((g,i)=>grid.insertAdjacentHTML('beforeend',cardHTML(g,i)));
    G.games.push(...d.games);

    // Update stat counters
    animCount(document.getElementById('statTotal'), d.total);
  }catch(e){toast('Gagal memuat game','error');}
}

function cardHTML(g,i=0){
  const price=g.sale_active?g.sale_price:g.price;
  const isNew=(Date.now()-new Date(g.created_at))<7*86400000;
  return `
  <div class="game-card" style="animation-delay:${i*0.04}s" onclick="goToGame(${g.id})">
    <div class="card-img-wrap">
      ${g.thumbnail_path
        ? `<img src="/api/games/${g.id}/thumbnail" alt="${esc(g.title)}" loading="lazy">`
        : `<div class="card-img-placeholder">🎮</div>`}
      <div class="card-platform-badge">
        <span class="cbadge cbadge-${g.platform}">${g.platform==='pc'?'💻 PC':'📱 APK'}</span>
        ${g.price===0?'<span class="cbadge cbadge-free">FREE</span>':''}
        ${g.sale_active?`<span class="cbadge cbadge-sale">SALE</span>`:''}
        ${isNew&&!g.sale_active?'<span class="cbadge cbadge-new">NEW</span>':''}
      </div>
    </div>
    <div class="card-body">
      <div class="card-genre">${esc(g.genre)}</div>
      <div class="card-title">${esc(g.title)}</div>
      <div class="card-publisher">${esc(g.publisher)}</div>
      <div class="card-footer">
        <div class="card-price-col">
          ${g.sale_active&&g.price>0
            ?`<span class="card-orig-price">Rp ${fmt(g.price)}</span>
              <span class="card-price sale">Rp ${fmt(price)}</span>`
            :g.price===0
              ?`<span class="card-price free">GRATIS</span>`
              :`<span class="card-price paid">Rp ${fmt(price)}</span>`}
          <span class="card-size">${g.file_size_display}</span>
        </div>
        ${g.rating_count>0?`<div class="card-rating">⭐${g.rating_avg}</div>`:''}
      </div>
    </div>
  </div>`;
}

function goToGame(id){window.location.href=`/game/${id}`;}

function setFilter(key,v,btn,grp){
  G.filter[key]=v;
  if(btn&&grp) document.querySelectorAll(`.${grp}`).forEach(b=>b.classList.remove('on'));
  if(btn) btn.classList.add('on');
  loadGames(true);
}

function setSearch(q){
  G.filter.q=q;
  clearTimeout(G._st);
  G._st=setTimeout(()=>loadGames(true),350);
}

// Real-time polling
function startPolling(){
  setInterval(async()=>{
    if(document.hidden||!document.getElementById('gamesGrid')) return;
    try{
      const d=await api('/games/?per_page=1&sort=new');
      if(d.games.length>0&&G.games.length>0&&d.games[0].id>G.games[0].id){
        toast('🆕 Ada game baru!','info');
        loadGames(true);
      }
    }catch{}
  },30000);
}

/* ── Game Detail ──────────────────────────────────────────────────── */
async function loadGameDetail(gameId){
  const el=document.getElementById('detailContainer');
  try{
    const g=await api(`/games/${gameId}`);
    const owned=G.user?(await api(`/library/owns/${gameId}`)).owns:false;
    renderDetail(g,owned,el);
    loadComments(g.comments);
    document.getElementById('commentsWrap').style.display='block';
  }catch(e){
    if(el) el.innerHTML=`<div class="empty-state"><div class="ico">😢</div><h3>Game tidak ditemukan</h3></div>`;
  }
}

function renderDetail(g,owned,el){
  const price=g.sale_active?g.sale_price:g.price;
  el.innerHTML=`
    <a class="detail-back" onclick="history.back()">← Kembali ke Toko</a>
    <div class="detail-layout">
      ${g.thumbnail_url
        ?`<div class="detail-cover"><img src="${esc(g.thumbnail_url)}" alt="${esc(g.title)}"/></div>`
        :`<div class="detail-cover-ph">🎮</div>`}
      <div class="detail-info">
        <div class="detail-plat-badge ${g.platform}">${g.platform==='pc'?'💻 PC':'📱 Mobile / APK'}</div>
        <h1 class="detail-title">${esc(g.title)}</h1>
        <div class="detail-author">oleh <strong>${esc(g.publisher)}</strong></div>
        <div class="detail-desc">${esc(g.description)}</div>
        <div class="detail-meta-row">
          <div class="dmi"><span class="dmi-label">Ukuran</span><span class="dmi-val">${g.file_size_display}</span></div>
          <div class="dmi"><span class="dmi-label">Format</span><span class="dmi-val">.${g.file_ext}</span></div>
          <div class="dmi"><span class="dmi-label">Platform</span><span class="dmi-val">${g.platform==='pc'?'PC':'Mobile'}</span></div>
          <div class="dmi"><span class="dmi-label">Download</span><span class="dmi-val">${g.downloads}×</span></div>
          ${g.rating_count>0?`<div class="dmi"><span class="dmi-label">Rating</span><span class="dmi-val">⭐ ${g.rating_avg} (${g.rating_count})</span></div>`:''}
        </div>
        <div class="detail-price-area">
          ${g.sale_active&&g.price>0
            ?`<div class="detail-orig-price">Rp ${fmt(g.price)} <span style="background:var(--sale);color:var(--sale-text);padding:1px 7px;border-radius:2px;font-size:0.72rem;font-weight:700">-65%</span></div>
              <div class="detail-price sale">Rp ${fmt(price)}</div>`
            :g.price===0
              ?`<div class="detail-price free">GRATIS</div>`
              :`<div class="detail-price paid">Rp ${fmt(price)}</div>`}
        </div>
        <div class="detail-actions">${renderActions(g,owned,price)}</div>
        ${G.user?`<div style="margin-top:12px">
          <div style="font-size:0.74rem;color:var(--text3);margin-bottom:6px">Beri Rating:</div>
          <div class="star-row" id="starRow">${[1,2,3,4,5].map(s=>`<span class="star" onclick="rateGame(${g.id},${s})">☆</span>`).join('')}</div>
        </div>`:''}
      </div>
    </div>`;
}

function renderActions(g,owned,price){
  if(!G.user) return `<button class="btn btn-blue btn-lg" onclick="openModal('loginModal')">Login untuk ${g.price===0?'Ambil':'Beli'}</button>`;
  if(owned) return `<button class="btn btn-primary btn-lg" onclick="downloadGame(${g.id})">⬇ Download Game (${g.file_size_display})</button>`;
  if(g.price===0) return `<button class="btn btn-primary btn-lg" onclick="claimFree(${g.id})">🎮 Ambil Gratis</button>`;
  return `<button class="btn btn-blue btn-lg" onclick="openBuyModal(${g.id},'${esc(g.title)}',${price},'${g.thumbnail_path}')">🛒 Beli — Rp ${fmt(price)}</button>
          <button class="btn btn-outline btn-sm" onclick="toggleWishlist(${g.id})">♡ Wishlist</button>`;
}

function loadComments(comments){
  const el=document.getElementById('commentsList');
  if(!el) return;
  if(!comments||comments.length===0){el.innerHTML=`<p style="color:var(--text3);font-size:0.8rem">Belum ada komentar.</p>`;return;}
  el.innerHTML=comments.map(c=>`
    <div class="comment-item">
      <div class="c-avatar">${c.user[0].toUpperCase()}</div>
      <div>
        <div><span class="c-user">${esc(c.user)}</span><span class="c-date">${timeAgo(c.created_at)}</span></div>
        <div class="c-text">${esc(c.content)}</div>
      </div>
    </div>`).join('');
}

async function submitComment(gameId){
  if(!G.user){openModal('loginModal');return;}
  const ta=document.getElementById('commentText');
  const content=(ta?.value||'').trim();
  if(!content){toast('Tulis komentar dulu','error');return;}
  try{
    const c=await api(`/games/${gameId}/comment`,'POST',{content});
    ta.value='';
    const el=document.getElementById('commentsList');
    if(el) el.insertAdjacentHTML('afterbegin',`
      <div class="comment-item">
        <div class="c-avatar">${G.user.username[0].toUpperCase()}</div>
        <div>
          <div><span class="c-user">${esc(G.user.username)}</span><span class="c-date">Baru saja</span></div>
          <div class="c-text">${esc(c.content)}</div>
        </div>
      </div>`);
    toast('Komentar ditambahkan!','success');
  }catch(e){toast(e.message,'error');}
}

async function rateGame(gameId,score){
  if(!G.user){openModal('loginModal');return;}
  try{
    const d=await api(`/games/${gameId}/rate`,'POST',{score});
    document.querySelectorAll('.star').forEach((s,i)=>s.textContent=i<score?'⭐':'☆');
    toast(`Rating ${score}★ tersimpan!`,'success');
  }catch(e){toast(e.message,'error');}
}

async function claimFree(id){
  if(!G.user){openModal('loginModal');return;}
  try{const d=await api(`/library/claim-free/${id}`,'POST');toast(d.message,'success');location.reload();}
  catch(e){toast(e.message,'error');}
}

async function downloadGame(id){
  if(!G.user){openModal('loginModal');return;}
  try{
    toast('⏳ Menyiapkan link download...','info');
    const d=await api(`/games/${id}/download`);
    const a=document.createElement('a');
    a.href=d.download_url; a.download=d.filename; a.target='_blank';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    toast('✅ Download dimulai!','success');
  }catch(e){toast(e.message,'error');}
}

async function toggleWishlist(id){
  if(!G.user){openModal('loginModal');return;}
  try{const d=await api(`/games/${id}/wishlist`,'POST');toast(d.message,'info');}
  catch(e){toast(e.message,'error');}
}

/* ── Upload ───────────────────────────────────────────────────────── */
function initUpload(){
  const gf=document.getElementById('gameFileInput');
  const tf=document.getElementById('thumbInput');
  if(gf) gf.addEventListener('change',function(){
    if(!this.files[0]) return;
    const f=this.files[0];
    const info=document.getElementById('fileInfo');
    const nm=document.getElementById('fileInfoName');
    const sz=document.getElementById('fileInfoSize');
    if(info) info.classList.add('show');
    if(nm) nm.textContent=f.name;
    if(sz) sz.textContent=fmtBytes(f.size);
  });
  if(tf) tf.addEventListener('change',function(){
    if(!this.files[0]) return;
    const prev=document.getElementById('thumbPreview');
    if(prev){prev.src=URL.createObjectURL(this.files[0]);prev.style.display='block';}
  });
  // Drag drop
  const drop=document.getElementById('dropArea');
  if(drop){
    drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('over');});
    drop.addEventListener('dragleave',()=>drop.classList.remove('over'));
    drop.addEventListener('drop',e=>{
      e.preventDefault();drop.classList.remove('over');
      const f=e.dataTransfer.files[0];
      if(f&&gf){const dt=new DataTransfer();dt.items.add(f);gf.files=dt.files;gf.dispatchEvent(new Event('change'));}
    });
  }
  updateQuota();
}

async function updateQuota(){
  const el=document.getElementById('quotaInfo');
  if(!el||!G.user) return;
  if(G.user.is_pro){
    el.className='quota-info';
    el.innerHTML='🏆 <strong>Publisher Pro</strong> — Upload tanpa batas!';
  } else {
    const rem=Math.max(0,2-G.user.upload_count);
    if(rem===0){
      el.className='quota-info danger';
      el.innerHTML=`⚠️ Kuota habis. <a href="#" onclick="openBuyProModal()" style="color:var(--blue2)">Upgrade Pro (Rp 37.000)</a> untuk unlimited.`;
    } else {
      el.className=rem===1?'quota-info warn':'quota-info';
      el.innerHTML=`📦 Sisa <strong>${rem}</strong>/2 upload gratis. <a href="#" onclick="openBuyProModal()" style="color:var(--blue2)">Upgrade Pro</a>.`;
    }
  }
}

async function submitUpload(){
  if(!G.user){openModal('loginModal');return;}
  const title=val('upTitle'),desc=val('upDesc'),genre=val('upGenre'),
        platform=val('upPlatform'),price=parseInt(val('upPrice')||'0',10)||0;
  const gf=document.getElementById('gameFileInput')?.files[0];
  const tf=document.getElementById('thumbInput')?.files[0];
  const err=document.getElementById('uploadError');
  const btn=document.getElementById('uploadBtn');
  err.textContent='';
  if(!title){err.textContent='Nama game wajib diisi';return;}
  if(!gf){err.textContent='File game wajib diupload';return;}
  const fd=new FormData();
  fd.append('title',title);fd.append('description',desc);fd.append('genre',genre);
  fd.append('platform',platform);fd.append('price',price);fd.append('game_file',gf);
  if(tf) fd.append('thumbnail',tf);
  btn.disabled=true;btn.innerHTML='<div class="spinner"></div> Mengupload...';
  try{
    const d=await apiForm('/games/upload',fd);
    toast(`🎮 "${d.game.title}" berhasil dipublish!`,'success');
    setTimeout(()=>window.location.href='/library',1200);
  }catch(e){
    err.textContent=e.message;
    btn.disabled=false;btn.innerHTML='🚀 Publish Game';
  }
}

/* ── Payment ──────────────────────────────────────────────────────── */
let _buyGameId=null;

function openBuyModal(gameId,title,price,thumbPath){
  if(!G.user){openModal('loginModal');return;}
  _buyGameId=gameId;
  const el=document.getElementById('buyGameInfo');
  if(el) el.innerHTML=`
    <img class="pay-thumb" src="${thumbPath?`/api/games/${gameId}/thumbnail`:''}" onerror="this.style.display='none'" alt="">
    <div>
      <div class="pay-name">${esc(title)}</div>
      <div class="pay-price">Rp ${fmt(price)}</div>
    </div>`;
  document.getElementById('buyBtn').onclick=()=>processPay('game',gameId);
  document.getElementById('buyError').textContent='';
  openModal('buyModal');
}

function openBuyProModal(){
  if(!G.user){openModal('loginModal');return;}
  const el=document.getElementById('buyGameInfo');
  if(el) el.innerHTML=`
    <div style="font-size:2rem;width:76px;text-align:center">🏆</div>
    <div>
      <div class="pay-name">Gosh Publisher Pro</div>
      <div class="pay-price">Rp 37.000 (~$2) — Bayar Sekali, Selamanya</div>
    </div>`;
  document.getElementById('buyBtn').onclick=()=>processPay('pro',null);
  document.getElementById('buyError').textContent='';
  openModal('buyModal');
}

async function processPay(type,gameId){
  const err=document.getElementById('buyError');
  const btn=document.getElementById('buyBtn');
  err.textContent=''; btn.disabled=true;
  btn.innerHTML='<div class="spinner"></div>';
  try{
    const d=await api('/payment/create','POST',{type,game_id:gameId});
    if(!window.snap){
      const snapUrl=d.is_production
        ?'https://app.midtrans.com/snap/snap.js'
        :'https://app.sandbox.midtrans.com/snap/snap.js';
      await new Promise((res,rej)=>{
        const s=document.createElement('script');
        s.src=snapUrl; s.setAttribute('data-client-key',d.client_key);
        s.onload=res; s.onerror=rej; document.head.appendChild(s);
      });
    }
    window.snap.pay(d.token,{
      onSuccess:async()=>{
        closeModal('buyModal');
        for(let i=0;i<8;i++){await sleep(1500);try{const s=await api(`/payment/status/${d.order_id}`);if(s.status==='success') break;}catch{}}
        toast('✅ Pembayaran berhasil!','success');
        await checkAuth(); setTimeout(()=>location.reload(),1000);
      },
      onPending:()=>{closeModal('buyModal');toast('⏳ Pembayaran pending. Cek email kamu.','info');},
      onError:(e)=>{err.textContent='Gagal: '+(e.status_message||'');btn.disabled=false;btn.textContent='💳 Bayar via Midtrans';},
      onClose:()=>{btn.disabled=false;btn.textContent='💳 Bayar via Midtrans';},
    });
  }catch(e){
    err.textContent=e.message;
    btn.disabled=false; btn.textContent='💳 Bayar via Midtrans';
  }
}

/* ── Redeem ───────────────────────────────────────────────────────── */
async function submitRedeem(){
  if(!G.user){closeModal('redeemModal');openModal('loginModal');return;}
  const code=(val('redeemInput')||'').toUpperCase();
  const err=document.getElementById('redeemError');
  const suc=document.getElementById('redeemSuccess');
  err.textContent=''; suc.textContent='';
  if(!code){err.textContent='Masukkan kode';return;}
  try{
    const d=await api('/redeem/use','POST',{code});
    suc.textContent=`🎮 ${d.message}`;
    document.getElementById('redeemInput').value='';
    setTimeout(()=>{closeModal('redeemModal');window.location.href='/library';},1600);
  }catch(e){err.textContent=e.message;}
}

async function generateRedeemCodes(gameId,count=1){
  if(!G.user) return;
  try{
    const d=await api('/redeem/generate','POST',{game_id:gameId,count});
    const el=document.getElementById('redeemCodesList');
    if(el) el.innerHTML=d.codes.map(c=>`
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
        <code style="background:rgba(0,0,0,0.3);padding:6px 12px;border-radius:3px;letter-spacing:2px;color:var(--blue2);border:1px solid rgba(78,106,128,0.4);font-size:0.82rem;flex:1">${c}</code>
        <button class="btn btn-sm btn-outline" onclick="copyText('${c}')">📋</button>
      </div>`).join('');
    toast(`✅ ${d.codes.length} kode dibuat!`,'success');
  }catch(e){toast(e.message,'error');}
}

/* ── Library ──────────────────────────────────────────────────────── */
async function loadLibrary(){
  if(!G.user){window.location.href='/';return;}
  try{
    const d=await api('/library/');
    const grid=document.getElementById('libraryGrid');
    const empty=document.getElementById('libraryEmpty');
    if(!d.games||d.games.length===0){
      if(grid) grid.style.display='none';
      if(empty) empty.style.display='block';
      return;
    }
    if(empty) empty.style.display='none';
    if(grid){
      grid.style.display='grid';
      grid.innerHTML=d.games.map((g,i)=>`
        <div class="game-card" style="animation-delay:${i*0.04}s" onclick="goToGame(${g.id})">
          <div class="card-img-wrap">
            ${g.thumbnail_url?`<img src="${esc(g.thumbnail_url)}" alt="${esc(g.title)}" loading="lazy">`:`<div class="card-img-placeholder">🎮</div>`}
            <div class="card-platform-badge">
              <span class="cbadge cbadge-${g.platform}">${g.platform==='pc'?'💻 PC':'📱 APK'}</span>
            </div>
          </div>
          <div class="card-body">
            <div class="card-genre">${esc(g.genre)}</div>
            <div class="card-title">${esc(g.title)}</div>
            <div class="card-publisher">${esc(g.publisher)}</div>
            <div class="card-footer">
              <span class="owned-tag">✓ Dimiliki</span>
              <button class="card-btn" onclick="event.stopPropagation();downloadGame(${g.id})">⬇ Download</button>
            </div>
          </div>
        </div>`).join('');
    }
  }catch(e){toast('Gagal memuat library','error');}
}

/* ── Sale page ────────────────────────────────────────────────────── */
async function loadSale(){
  try{
    const d=await api('/games/?per_page=40&sort=new');
    const saleGames=d.games.filter(g=>g.sale_active&&g.price>0);
    const grid=document.getElementById('saleGrid');
    const empty=document.getElementById('saleEmpty');
    if(!d.sale_active||saleGames.length===0){
      if(grid) grid.style.display='none';
      if(empty) empty.style.display='block';
      return;
    }
    if(empty) empty.style.display='none';
    if(grid){grid.style.display='grid';grid.innerHTML=saleGames.map(cardHTML).join('');}
  }catch(e){toast('Error: '+e.message,'error');}
}

/* ── Profile ──────────────────────────────────────────────────────── */
async function loadProfile(){
  if(!G.user){window.location.href='/';return;}
  const nm=document.getElementById('profileName');
  const em=document.getElementById('profileEmail');
  const av=document.getElementById('profileAvatar');
  const bdg=document.getElementById('profileBadge');
  const up=document.getElementById('profileUploads');
  const quo=document.getElementById('profileQuota');
  const upg=document.getElementById('upgradeCard');
  if(nm) nm.textContent=G.user.username;
  if(em) em.textContent=G.user.email;
  if(av) av.textContent=G.user.username[0].toUpperCase();
  if(bdg){bdg.textContent=G.user.is_pro?'🏆 Publisher Pro':'Akun Gratis';if(G.user.is_pro)bdg.classList.add('pro');}
  if(up) up.textContent=G.user.upload_count;
  if(quo) quo.textContent=G.user.is_pro?'∞':Math.max(0,2-G.user.upload_count);
  if(G.user.is_pro&&upg) upg.style.display='none';
  try{const ld=await api('/library/');const libEl=document.getElementById('profileLib');if(libEl) libEl.textContent=ld.total;}catch{}
  loadMyUploads(); loadWishlist();
}

async function loadMyUploads(){
  try{
    const d=await api('/games/my/uploads');
    const el=document.getElementById('myUploads');
    const sel=document.getElementById('redeemGameSel');
    if(!d.games||d.games.length===0){if(el) el.innerHTML=`<p style="color:var(--text3);font-size:0.8rem">Belum ada game. <a href="/upload" style="color:var(--blue2)">Upload →</a></p>`;return;}
    if(el) el.innerHTML=d.games.map(g=>`
      <div style="display:flex;align-items:center;gap:10px;padding:10px;background:rgba(0,0,0,0.2);border-radius:3px;margin-bottom:6px;border:1px solid rgba(0,0,0,0.3)">
        <div style="font-size:1.5rem">🎮</div>
        <div style="flex:1">
          <div style="font-weight:600;font-size:0.82rem;color:var(--panel)">${esc(g.title)}</div>
          <div style="color:var(--text3);font-size:0.7rem">${g.platform.toUpperCase()} · ${g.file_size_display} · ${g.downloads} unduhan</div>
        </div>
        <a href="/game/${g.id}" class="btn btn-sm btn-outline">Lihat</a>
      </div>`).join('');
    if(sel){d.games.forEach(g=>{const o=document.createElement('option');o.value=g.id;o.textContent=g.title;sel.appendChild(o);});}
  }catch{}
}

async function loadWishlist(){
  try{
    const d=await api('/library/wishlist');
    const el=document.getElementById('wishlistItems');
    if(!d.games||d.games.length===0){if(el) el.innerHTML=`<p style="color:var(--text3);font-size:0.8rem">Wishlist kosong.</p>`;return;}
    if(el) el.innerHTML=d.games.map(g=>`
      <div style="display:flex;align-items:center;gap:10px;padding:10px;background:rgba(0,0,0,0.2);border-radius:3px;margin-bottom:6px;border:1px solid rgba(0,0,0,0.3)">
        ${g.thumbnail_url?`<img src="${esc(g.thumbnail_url)}" style="width:52px;height:32px;object-fit:cover;border-radius:2px">`:`<div style="font-size:1.5rem">🎮</div>`}
        <div style="flex:1">
          <div style="font-weight:600;font-size:0.82rem;color:var(--panel)">${esc(g.title)}</div>
          <div style="color:var(--text3);font-size:0.7rem">Rp ${fmt(g.price)}</div>
        </div>
        <a href="/game/${g.id}" class="btn btn-sm btn-blue">Beli</a>
      </div>`).join('');
  }catch{}
}

async function doGenRedeem(){
  const gameId=document.getElementById('redeemGameSel')?.value;
  const count=parseInt(document.getElementById('redeemCount')?.value||'1');
  if(!gameId){toast('Pilih game dulu','error');return;}
  await generateRedeemCodes(parseInt(gameId),count);
}

/* ── Helpers ──────────────────────────────────────────────────────── */
function val(id){return(document.getElementById(id)?.value||'').trim()}
function esc(s){if(!s)return'';return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function fmt(n){return new Intl.NumberFormat('id-ID').format(n||0)}
function fmtBytes(b){if(b<1024)return b+' B';if(b<1048576)return(b/1024).toFixed(1)+' KB';if(b<1073741824)return(b/1048576).toFixed(1)+' MB';return(b/1073741824).toFixed(2)+' GB';}
function timeAgo(s){const sec=(Date.now()-new Date(s))/1000;if(sec<60)return'Baru saja';if(sec<3600)return~~(sec/60)+' menit lalu';if(sec<86400)return~~(sec/3600)+' jam lalu';return~~(sec/86400)+' hari lalu';}
function animCount(el,target){if(!el)return;let c=0;const s=Math.max(1,Math.ceil(target/50));const iv=setInterval(()=>{c=Math.min(c+s,target);el.textContent=c;if(c>=target)clearInterval(iv);},25);}
function sleep(ms){return new Promise(r=>setTimeout(r,ms))}
function copyText(t){navigator.clipboard.writeText(t).then(()=>toast('📋 Disalin!','success'))}

/* ── Init ─────────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded',async()=>{
  await checkAuth();
  const path=window.location.pathname;
  if(path==='/'||path==='/store'){await loadGames(true);startPolling();}
  else if(path.startsWith('/game/')){const id=parseInt(path.split('/').pop());if(id) await loadGameDetail(id);}
  else if(path==='/library') await loadLibrary();
  else if(path==='/profile') await loadProfile();
  else if(path==='/sale') await loadSale();
  else if(path==='/upload'){if(!G.user) openModal('loginModal');initUpload();}

  // Check sale month for hero banner
  const month=new Date().getMonth()+1;
  const isSale=month===3||month===8;
  if(isSale){
    document.getElementById('heroBannerSale')?.classList.add('show');
    document.getElementById('heroSaleMini')?.classList.add('show');
  } else {
    document.getElementById('heroBannerNormal')?.style&&(document.getElementById('heroBannerNormal').style.display='flex');
  }
});
