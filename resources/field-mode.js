/* El Kantara field operations. Original source attributes are preserved. */
(function(){
'use strict';
var cfg=window.ELKANTARA_CONFIG||{};
var sb=null, session=null, profile=null, selected=null, statuses=new Map(), userMarker=null;
var toolbar=document.createElement('section');toolbar.className='field-toolbar';toolbar.innerHTML=
'<button class="field-btn primary" id="field-locate">⌖ تحديد موقعي</button>'+
'<div class="field-status" id="field-progress">حالة الإنجاز: جارٍ التحميل…</div>'+
'<button class="field-btn secondary" id="field-account">تسجيل الدخول</button>';
document.body.appendChild(toolbar);
var panel=document.createElement('section');panel.className='field-panel';panel.hidden=true;panel.id='field-panel';document.body.appendChild(panel);
function el(id){return document.getElementById(id)}
function show(html){panel.innerHTML=html;panel.hidden=false}
function close(){panel.hidden=true}
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function notify(msg){var n=document.createElement('div');n.className='field-status';n.textContent=msg;toolbar.appendChild(n);setTimeout(function(){n.remove()},4000)}
function allBuildings(){return typeof json_Batie_1!=='undefined'&&Array.isArray(json_Batie_1.features)?json_Batie_1.features:[]}
function getId(f){var v=f.get('ID_Batie');return v==null?'':String(v)}
function getKey(f){return String(f.get('__elkantara_key')||'')}
function initializeStableKeys(){
 var raw=allBuildings();
 raw.forEach(function(feature,index){
  feature.properties=feature.properties||{};
  feature.properties.__elkantara_key='elkantara:batie_1:'+String(index).padStart(5,'0');
 });
 if(typeof jsonSource_Batie_1!=='undefined'){
  jsonSource_Batie_1.getFeatures().forEach(function(feature,index){
   feature.set('__elkantara_key','elkantara:batie_1:'+String(index).padStart(5,'0'));
  });
 }
}
initializeStableKeys();
function updateProgress(){
 var total=allBuildings().length;
 var done=Array.from(statuses.values()).filter(function(x){return x.installed}).length;
 el('field-progress').textContent='تم تركيب '+done+' من '+total+' مبنى';
}
function applyStatus(){
 if(typeof jsonSource_Batie_1!=='undefined'){
  jsonSource_Batie_1.getFeatures().forEach(function(f){
   var s=statuses.get(getKey(f));f.set('installation_status',s&&s.installed?'installed':'pending');
  });
 }
 if(typeof lyr_Batie_1!=='undefined')lyr_Batie_1.changed();
 updateProgress();
}
function loadStatuses(){
 if(!sb)return Promise.resolve();
 return sb.from('building_installations').select('building_key,id_batie,id_quartie,id_rue,installed,installed_at,installed_by').then(function(r){
  if(r.error){console.error(r.error);notify('تعذر تحميل حالات التركيب');return}
  statuses.clear();(r.data||[]).forEach(function(x){statuses.set(String(x.building_key),x)});applyStatus();
 });
}
function setStatus(feature,installed){
 if(!sb||!session){notify('سجّل الدخول أولاً');return}
 var p=feature.getProperties(),key=getKey(feature);
 var payload={building_key:key,id_batie:p.ID_Batie==null?null:String(p.ID_Batie),id_quartie:p.ID_Quartie==null?null:String(p.ID_Quartie),id_rue:p.ID_Rue==null?null:String(p.ID_Rue),installed:installed,installed_at:installed?new Date().toISOString():null,installed_by:session.user.id};
 sb.from('building_installations').upsert(payload,{onConflict:'building_key'}).select().single().then(function(r){
  if(r.error){notify('لم يتم الحفظ: '+r.error.message);return}
  statuses.set(key,r.data);applyStatus();showBuilding(selected);notify(installed?'تم تسجيل تركيب اللوحة':'تم إلغاء حالة التركيب');
 });
}
function showBuilding(f){
 selected=f;var id=getId(f),p=f.getProperties(),key=getKey(f),s=statuses.get(key),done=!!(s&&s.installed);
 var canWrite=!!(session&&profile&&(profile.role==='contractor'||profile.role==='admin'));
 show('<h2>المبنى رقم '+esc(id||'غير محدد')+'</h2>'+
 '<p>الحي: '+esc(p.ID_Quartie==null?'—':p.ID_Quartie)+' | الشارع: '+esc(p.ID_Rue==null?'—':p.ID_Rue)+'</p>'+
 '<p>المعرف الداخلي: <span dir="ltr">'+esc(key)+'</span></p>'+
 '<p>الحالة: <strong class="'+(done?'field-done':'')+'">'+(done?'تم تركيب اللوحة':'لم تُركّب اللوحة بعد')+'</strong></p>'+
 (s&&s.installed_at?'<p class="field-muted">آخر تحديث: '+esc(new Date(s.installed_at).toLocaleString())+'</p>':'')+
 (canWrite?'<div class="field-actions"><button class="field-btn primary" id="field-toggle">'+(done?'إلغاء تأكيد التركيب':'✓ تم تركيب اللوحة')+'</button><button class="field-btn secondary" id="field-close">إغلاق</button></div>':'<p class="field-muted">تسجيل الإنجاز متاح للمقاولين والمدير بعد تسجيل الدخول.</p><button class="field-btn secondary" id="field-close">إغلاق</button>'));
 var toggle=el('field-toggle');if(toggle)toggle.onclick=function(){setStatus(f,!done)};
 el('field-close').onclick=close;
}
function openLogin(){
 show('<h2>دخول المستخدمين</h2><label>البريد الإلكتروني<input id="field-email" type="email" autocomplete="username"></label><label>كلمة المرور<input id="field-password" type="password" autocomplete="current-password"></label><div class="field-actions"><button class="field-btn primary" id="field-login">دخول</button><button class="field-btn secondary" id="field-cancel">إلغاء</button></div><p class="field-muted">الحسابات ينشئها المدير؛ لا يوجد تسجيل ذاتي.</p>');
 el('field-cancel').onclick=close;el('field-login').onclick=function(){
  sb.auth.signInWithPassword({email:el('field-email').value,password:el('field-password').value}).then(function(r){if(r.error){notify('تعذر الدخول: '+r.error.message);return}session=r.data.session;loadProfile()});
 };
}
function loadProfile(){
 if(!session){profile=null;el('field-account').textContent='تسجيل الدخول';return Promise.resolve()}
 return sb.from('profiles').select('role,display_name').eq('id',session.user.id).single().then(function(r){
  if(r.error){profile=null;notify('الحساب غير مربوط بدور في profiles');return}
  profile=r.data;el('field-account').textContent=(profile.display_name||session.user.email)+' · '+(profile.role==='admin'?'مدير':'مقاول');
  el('field-account').onclick=openAccount;return loadStatuses();
 });
}
function openAccount(){
 if(!session){openLogin();return}
 show('<h2>الحساب</h2><p>'+esc(session.user.email)+'</p><p>الصلاحية: '+esc(profile&&profile.role||'غير محددة')+'</p>'+
 (profile&&profile.role==='admin'?'<p class="field-muted">إدارة الحسابات وإنشاء المستخدمين تتم حالياً من لوحة Supabase Authentication؛ لا يمكن وضع مفتاح الإدارة السري في المتصفح.</p>':'')+
 '<div class="field-actions"><button class="field-btn secondary" id="field-logout">تسجيل الخروج</button><button class="field-btn secondary" id="field-close">إغلاق</button></div>');
 el('field-close').onclick=close;el('field-logout').onclick=function(){sb.auth.signOut().then(function(){session=null;profile=null;el('field-account').textContent='تسجيل الدخول';close();notify('تم تسجيل الخروج')})};
}
el('field-account').onclick=openLogin;
// Disable the legacy QGIS2Web popups; the field panel owns map-click interaction.
if(typeof onSingleClickFeatures==='function')map.un('singleclick',onSingleClickFeatures);
if(typeof onSingleClickWMS==='function')map.un('singleclick',onSingleClickWMS);
el('field-locate').onclick=function(){
 if(!navigator.geolocation){notify('المتصفح لا يدعم تحديد الموقع');return}
 navigator.geolocation.getCurrentPosition(function(pos){
  var c=ol.proj.fromLonLat([pos.coords.longitude,pos.coords.latitude]);map.getView().animate({center:c,zoom:19,duration:500});
  if(userMarker)map.removeLayer(userMarker);
  userMarker=new ol.layer.Vector({source:new ol.source.Vector({features:[new ol.Feature(new ol.geom.Point(c))]}),style:new ol.style.Style({image:new ol.style.Circle({radius:10,fill:new ol.style.Fill({color:'#1677ff'}),stroke:new ol.style.Stroke({color:'#fff',width:3})})})});userMarker.setZIndex(9999);map.addLayer(userMarker);
 },function(e){notify(e.code===1?'يجب السماح بالوصول إلى الموقع': 'تعذر تحديد الموقع: '+e.message)},{enableHighAccuracy:true,timeout:15000,maximumAge:5000});
};
map.on('singleclick',function(evt){
 var found=null;map.forEachFeatureAtPixel(evt.pixel,function(feature,layer){
  if(layer===lyr_Batie_1){var members=feature.get('features')||[feature];if(members.length===1)found=members[0];else{map.getView().animate({center:evt.coordinate,zoom:Math.min(map.getView().getZoom()+2,22),duration:250})}return true}
 });
 if(found)showBuilding(found);
});
if(typeof ol!=='undefined'&&typeof style_Batie_1==='function'){
 var originalStyle=style_Batie_1;
 style_Batie_1=function(feature,resolution){
  var members=feature.get('features')||[feature];
  if(members.length===1){var s=statuses.get(getKey(members[0]));if(s&&s.installed)return [new ol.style.Style({image:new ol.style.Circle({radius:7,fill:new ol.style.Fill({color:'#087f5b'}),stroke:new ol.style.Stroke({color:'#fff',width:2})}),text:new ol.style.Text({text:String(getId(members[0])),font:'bold 12px sans-serif',offsetY:-15,fill:new ol.style.Fill({color:'#063'})})})]}
  return originalStyle(feature,resolution);
 };
 if(typeof lyr_Batie_1!=='undefined')lyr_Batie_1.setStyle(style_Batie_1);
}
if(cfg.url&&cfg.anonKey&&window.supabase){sb=window.supabase.createClient(cfg.url,cfg.anonKey);sb.auth.getSession().then(function(r){session=r.data.session;loadProfile()});sb.auth.onAuthStateChange(function(_event,s){session=s;loadProfile()});loadStatuses()}
else{el('field-progress').textContent='وضع المشاهدة — يلزم إعداد Supabase';notify('الخريطة تعمل، يلزم ربط قاعدة البيانات لتفعيل الحفظ المركزي')}
})();
