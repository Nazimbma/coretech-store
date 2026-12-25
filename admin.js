const $ = id => document.getElementById(id);
const categories = {chargers:'الشواحن',powerbank:'البطاريات المحمولة',airpods:'AirPods',casque:'سماعات الرأس',accessories:'الإكسسوارات',misc:'متنوعة',speakers:'مكبرات الصوت',cameras:'الكاميرات'};
let products = [], revision = '', editing = null, imageData = '', imageLoading = false;
for (const [value, label] of Object.entries(categories)) {
  const option = document.createElement('option'); option.value = value; option.textContent = label; $('category').append(option);
}
function notice(message, error = false) {
  $('notice').textContent = message; $('notice').className = 'status' + (error ? ' error' : ''); $('notice').hidden = !message;
}
function showLogin() {
  $('login').hidden = false; $('dashboard').hidden = true; $('logout').hidden = true;
}
async function api(body) {
  const response = await fetch('/api/admin', body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {cache:'no-store'});
  const data = await response.json();
  if (response.status === 401 && body?.action !== 'login') showLogin();
  if (!response.ok || !data.ok) throw new Error(data.error || 'تعذر إتمام العملية');
  return data;
}
function resetEditor() {
  editing = null; imageData = ''; imageLoading = false;
  $('productForm').reset(); $('preview').hidden = true; $('preview').removeAttribute('src');
  $('editorTitle').textContent = 'إضافة منتج'; $('save').textContent = 'حفظ المنتج'; $('cancel').hidden = true;
}
function editProduct(p) {
  resetEditor(); editing = p.id;
  for (const key of ['name','price','category','spec','description','badge']) $(key).value = p[key] || '';
  $('highlights').value = (p.highlights || []).join('\n');
  if (p.image) { $('preview').src = p.image; $('preview').hidden = false; }
  $('editorTitle').textContent = 'تعديل المنتج'; $('save').textContent = 'حفظ التعديلات'; $('cancel').hidden = false;
  $('editor').scrollIntoView({behavior:'smooth', block:'start'}); $('name').focus();
}
function render() {
  const query = $('search').value.trim().toLowerCase();
  $('count').textContent = products.length + ' منتج';
  $('list').replaceChildren();
  const filtered = products.filter(p => p.name.toLowerCase().includes(query));
  if (!filtered.length) { const p = document.createElement('p'); p.className='muted'; p.textContent='لا توجد منتجات مطابقة'; $('list').append(p); }
  for (const p of filtered) {
    const row = document.createElement('div'); row.className='item';
    const thumb = document.createElement(p.image ? 'img' : 'div'); thumb.className='thumb';
    if (p.image) { thumb.src=p.image; thumb.alt=''; } else thumb.textContent=p.icon || '📦';
    const details = document.createElement('div'); details.className='details';
    const title = document.createElement('strong'); title.textContent=p.name;
    const meta = document.createElement('div'); meta.className='muted'; meta.textContent=p.price.toLocaleString('ar-DZ')+' د.ج · '+(categories[p.category] || '');
    details.append(title,meta);
    const actions = document.createElement('div'); actions.className='actions';
    const edit = document.createElement('button'); edit.textContent='تعديل'; edit.onclick=()=>editProduct(p);
    const del = document.createElement('button'); del.className='danger'; del.textContent='حذف';
    del.onclick=async()=>{
      if (!confirm('حذف هذا المنتج من المتجر؟')) return;
      del.disabled=true;
      try { const data=await api({action:'delete',id:p.id,revision}); products=data.products; revision=data.revision;
        if (editing===p.id) resetEditor(); render(); notice('تم حذف المنتج من المتجر'); }
      catch(e){notice(e.message,true)} finally{del.disabled=false}
    };
    actions.append(edit,del); row.append(thumb,details,actions); $('list').append(row);
  }
}
async function loadDashboard() {
  const data=await api(); products=data.products; revision=data.revision;
  $('login').hidden=true; $('dashboard').hidden=false; $('logout').hidden=false; render();
}
$('loginForm').onsubmit=async e=>{
  e.preventDefault(); const btn=e.submitter; btn.disabled=true; notice('');
  try { await api({action:'login',password:$('password').value}); $('password').value=''; await loadDashboard(); }
  catch(err){notice(err.message,true)} finally{btn.disabled=false}
};
$('logout').onclick=async()=>{
  try { await api({action:'logout'}); resetEditor(); showLogin(); notice('تم تسجيل الخروج'); }
  catch(e){notice(e.message,true)}
};
$('cancel').onclick=resetEditor;
$('search').oninput=render;
$('image').onchange=()=>{
  imageData=''; const file=$('image').files[0]; if(!file) return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>2*1024*1024) {
    $('image').value=''; notice('اختر صورة JPG أو PNG أو WebP حتى 2 ميغابايت',true); return;
  }
  imageLoading=true; $('save').disabled=true;
  const reader=new FileReader();
  reader.onload=()=>{imageData=reader.result; $('preview').src=imageData; $('preview').hidden=false; imageLoading=false; $('save').disabled=false; notice('')};
  reader.onerror=()=>{imageLoading=false; $('save').disabled=false; notice('تعذر قراءة الصورة',true)};
  reader.readAsDataURL(file);
};
$('productForm').onsubmit=async e=>{
  e.preventDefault(); if(imageLoading) return;
  const product={id:editing,name:$('name').value.trim(),price:Number($('price').value),category:$('category').value,
    spec:$('spec').value.trim(),description:$('description').value.trim(),badge:$('badge').value.trim(),
    highlights:$('highlights').value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,8)};
  $('save').disabled=true; notice('');
  try {
    const data=await api({action:'save',revision,product,image:imageData});
    products=data.products; revision=data.revision; resetEditor(); render(); notice('تم حفظ المنتج وتحديث المتجر');
  } catch(err){notice(err.message,true)} finally{$('save').disabled=false}
};
loadDashboard().catch(()=>showLogin());

