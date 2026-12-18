/* El Kantara field operations: viewport-only spatial loading. */
(function(){
'use strict';
var cfg=window.ELKANTARA_CONFIG||{};
var sb=null,session=null,profile=null,selected=null,userMarker=null;
var statuses=new Map(),chunkFeatures=new Map(),pendingChunks=new Set(),wantedChunks=new Set(),featureByKey=new Map();
var chunkQueue=[],activeChunkLoads=0,maxChunkLoads=2,selectionEpoch=0;
var manifest=null,totalDone=null,totalCount=6540,loadTimer=null;
var validStreetPairs=new Set(),streetByPair=new Map(),streetMetricGeometries=new Map(),streetFeatures=[],selectedSpatialKeys=new Set(),selectedStreetMetricGeometry=null,activeMode='streets',selectedStreetKey=null,selectedStreetName='',streetLayerReady=false,streetLayerFailed=false;
var toolbar=document.createElement('section');toolbar.className='field-toolbar';toolbar.innerHTML=
'<button class="field-btn secondary field-menu-toggle" id="field-menu-toggle" type="button">☰ الأدوات</button>'+
'<button class="field-btn primary" id="field-locate">⌖ تحديد موقعي</button>'+
'<button class="field-btn secondary" id="field-streets">اختيار شارع بالنقر</button>'+
'<button class="field-btn secondary" id="field-orphans">لوحات غير مرتبطة بشارع</button>'+
'<button class="field-btn secondary field-help-button" id="field-about" type="button" aria-label="شرح المنصة وطريقة الاستخدام" title="شرح المنصة وطريقة الاستخدام">؟ المساعدة</button>'+
'<button class="field-btn secondary" id="field-layout">العرض: تلقائي</button>'+
'<div class="field-status" id="field-progress">جارٍ تحميل نطاق الخريطة…</div>'+
'<button class="field-btn secondary" id="field-account">تسجيل الدخول</button>';
document.body.appendChild(toolbar);
var panel=document.createElement('section');panel.className='field-panel';panel.hidden=true;panel.id='field-panel';document.body.appendChild(panel);
var streetRestore=document.createElement('button');streetRestore.type='button';streetRestore.className='field-btn secondary field-street-restore';streetRestore.textContent='عرض الشارع المحدد';streetRestore.hidden=true;document.body.appendChild(streetRestore);
var installAction=document.createElement('button');installAction.type='button';installAction.className='field-btn primary field-install-action';installAction.hidden=true;document.body.appendChild(installAction);
var installedToggle=document.createElement('button');installedToggle.type='button';installedToggle.className='field-btn primary field-installed-toggle';installedToggle.textContent='✓ الأرقام المركّبة';document.body.appendChild(installedToggle);
streetRestore.onclick=function(){panel.hidden=false;streetRestore.hidden=true};
function el(id){return document.getElementById(id)}
var toolbarCollapsed=!!(window.matchMedia&&window.matchMedia('(max-width:699px)').matches);
function setToolbarCollapsed(value){toolbarCollapsed=!!value;toolbar.classList.toggle('field-toolbar-collapsed',toolbarCollapsed);el('field-menu-toggle').textContent=toolbarCollapsed?'☰ الأدوات':'إخفاء الأدوات'}
el('field-menu-toggle').onclick=function(){setToolbarCollapsed(!toolbarCollapsed)};
setToolbarCollapsed(toolbarCollapsed);
var layoutModes=['auto','mobile','desktop'],layoutModeIndex=0;
function applyLayoutMode(){
 var mode=layoutModes[layoutModeIndex];
 document.body.classList.remove('force-mobile-layout','force-desktop-layout');
 if(mode==='mobile')document.body.classList.add('force-mobile-layout');
 if(mode==='desktop')document.body.classList.add('force-desktop-layout');
 el('field-layout').textContent='العرض: '+(mode==='auto'?'تلقائي':mode==='mobile'?'هاتف':'حاسوب');
 setTimeout(function(){map.updateSize();scheduleViewport()},80);
}
el('field-layout').onclick=function(){layoutModeIndex=(layoutModeIndex+1)%layoutModes.length;applyLayoutMode()};
function show(html){panel.innerHTML=html;panel.hidden=false;streetRestore.hidden=true;installAction.hidden=true}
function close(){panel.hidden=true;installAction.hidden=true;streetRestore.hidden=!(activeMode==='street'&&!!selectedStreetKey)}
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function openHelp(){
  show('<div class="field-help-content">'+
   '<h2>؟ دليل استخدام منصة متابعة تركيب لوحات مداخل البنايات</h2>'+
   '<p>منصة ميدانية لبلدية القنطرة، تتيح متابعة تقدم تركيب لوحات مداخل البنايات على الخريطة، وتسجيل حالة كل لوحة مع الاحتفاظ بهوية العامل الذي نفّذ العملية.</p>'+
   '<h3>1. تسجيل الدخول</h3><p>اضغط على زر الحساب وسجّل الدخول بالبريد الإلكتروني وكلمة المرور المخصصين لك. لا يوجد تسجيل ذاتي؛ الحسابات ينشئها المدير. يجب تسجيل الدخول بحساب عامل أو مدير لتأكيد التركيب أو إلغائه.</p>'+
   '<h3>2. اختيار الشارع</h3><p>اضغط «اختيار شارع بالنقر»، ثم انقر قرب الشارع المطلوب على الخريطة. ستظهر نقاط لوحات مداخل البنايات المرتبطة بمعرّف الحي والشارع، إضافة إلى النقاط الواقعة على مسافة 25 مترًا أو أقل من مسار الشارع.</p>'+
   '<p class="field-help-note">النقاط القريبة مكانيًا تحتاج إلى تحقق بصري من العامل قبل تسجيل تركيبها. ظهور النقطة قرب الشارع لا يغيّر ارتباطها الأصلي ولا يعني وحده أنها تخص ذلك الشارع.</p>'+
   '<h3>3. تسجيل تركيب لوحة</h3><ol><li>انقر على نقطة اللوحة المطلوبة على الخريطة.</li><li>راجع بيانات اللوحة الظاهرة للتأكد من أنك اخترت المدخل الصحيح.</li><li>اضغط زر «تم تركيب لوحة المدخل» لتسجيل الإنجاز.</li><li>إذا سُجلت الحالة بالخطأ، افتح النقطة نفسها واضغط «إلغاء تأكيد التركيب» لتصحيحها.</li></ol>'+
   '<p>تُسجّل العملية باسم الحساب الذي نفّذها، مع وقت التحديث. يمكن للعاملين العمل على الخريطة المشتركة نفسها، وتُجمع إنجازاتهم في إحصائيات المشروع.</p>'+
   '<h3>4. فهم الخريطة والإحصائيات</h3><ul><li><b>تم تركيب … من 6540:</b> إجمالي اللوحات المركّبة في المشروع من جميع العمال، وليس إنجاز الحساب الحالي فقط.</li><li><b>المعروض:</b> عدد النقاط المحمّلة حاليًا على نطاق الخريطة.</li><li><b>الشارع المحدد:</b> عدد اللوحات المركّبة من النقاط المحمّلة والمرتبطة بنطاق الشارع المحدد.</li><li><b>الأرقام المركّبة:</b> يعرض اللوحات التي سُجل تركيبها، ويمكن الضغط مرة أخرى للعودة إلى وضع اختيار الشوارع.</li></ul>'+
   '<h3>5. أدوات إضافية</h3><div class="field-help-warning"><strong>تحذير — يُمنع تفعيل «لوحات غير مرتبطة بشارع» في المرحلة الحالية.</strong><p>هذا الوضع يعرض عددًا كبيرًا من النقاط دفعة واحدة وقد يؤدي إلى بطء شديد أو تجمّد الواجهة، خصوصًا على الهواتف. يُرجى تركه دون استخدام إلى المراحل النهائية، بعد إتمام جميع اللوحات المرتبطة بالشوارع.</p></div><ul><li><b>لوحات غير مرتبطة بشارع:</b> مخصّصة للمرحلة النهائية لمراجعة النقاط التي لا تملك ارتباط شارع صالحًا؛ لا تُهمل هذه النقاط.</li><li><b>تحديد موقعي:</b> لمساعدتك على معرفة موقعك الميداني على الخريطة.</li><li><b>العرض: تلقائي / هاتف / حاسوب:</b> لتغيير تخطيط الواجهة حسب الجهاز.</li><li><b>الأدوات:</b> لإظهار أو إخفاء قائمة الأزرار، خصوصًا على الهاتف.</li></ul>'+
   '<div class="field-help-note"><strong>ميزة قادمة — إظهار اللوحات غير المركّبة</strong><p>ستُضاف في مرحلة متقدمة من المشروع أيقونة مخصّصة لإظهار مواقع اللوحات التي لم يتم تركيبها بعد، عندما تتقدم أشغال التركيب الميداني وتصبح متابعة المواقع المتبقية أكثر أهمية. ستعمل الميزة عند طلب المستخدم فقط، مع إمكانية إخفاء العرض والعودة إلى وضع الخريطة العادي، حفاظًا على أداء الهواتف.</p></div>'+
   '<h3>تنبيهات مهمة</h3><ul><li>لا تؤكد التركيب إلا بعد التحقق ميدانيًا من وجود اللوحة وتركيبها عند المدخل الصحيح.</li><li>لا تغيّر أرقام أو ارتباطات اللوحات الأصلية من خلال هذه المنصة.</li><li>إذا تعذر تحميل الخريطة أو لم تظهر نقطة، حرّك الخريطة أو كبّر مستوى التقريب وانتظر اكتمال التحميل، ثم أبلغ المدير عند استمرار المشكلة.</li><li>سجّل الخروج عند استخدام جهاز مشترك بعد الانتهاء من العمل.</li></ul>'+
   '<div class="field-actions"><button class="field-btn secondary" id="field-help-close">إغلاق الدليل</button></div></div>');
  el('field-help-close').onclick=close;
 }
 el('field-about').onclick=openHelp;
 function notify(msg){var n=document.createElement('div');n.className='field-status';n.textContent=msg;toolbar.appendChild(n);setTimeout(function(){n.remove()},4000)}
function getId(f){var v=f.get('ID_Batie');return v==null?'':String(v)}
function getKey(f){return String(f.get('__elkantara_key')||'')}
function pairKey(q,r){if(q==null||r==null)return '';q=String(q).trim();r=String(r).trim();if(!q||!r||q==='0'||r==='0')return '';return q+'|'+r}
function featurePairKey(f){return pairKey(f.get('ID_Quartie'),f.get('ID_Rue'))}
function isStreetAssociated(f){var k=featurePairKey(f);return !!k&&validStreetPairs.has(k)}
function visiblePointMembers(cluster){return (cluster.get('features')||[cluster]).filter(function(f){if(activeMode==='installed')return true;if(activeMode==='all')return true;if(activeMode==='street')return (!!selectedStreetKey&&featurePairKey(f)===selectedStreetKey)||selectedSpatialKeys.has(getKey(f));if(activeMode==='orphans')return !isStreetAssociated(f);return false})}
function showStreetMode(){activeMode='streets';installedToggle.textContent='✓ الأرقام المركّبة';selectionEpoch++;chunkQueue=[];pendingChunks.clear();wantedChunks.clear();chunkFeatures.forEach(function(_fs,id){removeChunk(id)});selectedStreetKey=null;selectedStreetName='';selectedStreetMetricGeometry=null;selectedSpatialKeys.clear();streetRestore.hidden=true;lyr_Batie_1.setVisible(false);lyr_Rue.setVisible(false);lyr_Batie_1.changed();close();if(!streetLayerReady){if(streetLayerFailed){activeMode='all';lyr_Batie_1.setVisible(true);lyr_Batie_1.changed();notify('تعذر تحميل بيانات الشوارع؛ عُرضت جميع اللوحات حفاظاً على البيانات')}else{notify('جارٍ تحميل بيانات الشوارع للاختيار بالنقر')}return}updateProgress();notify('انقر فوق موقع الشارع على الخريطة لاختيار نطاقه')}
function showInstalledMode(){
 if(activeMode==='installed'){showStreetMode();return}
 selectionEpoch++;chunkQueue=[];pendingChunks.clear();wantedChunks.clear();chunkFeatures.forEach(function(_fs,id){removeChunk(id)});selectedStreetKey=null;selectedStreetName='';selectedStreetMetricGeometry=null;selectedSpatialKeys.clear();activeMode='installed';streetRestore.hidden=true;panel.hidden=true;installAction.hidden=true;lyr_Batie_1.setVisible(true);lyr_Rue.setVisible(false);lyr_Batie_1.changed();installedToggle.textContent='↩ العودة لوضع الشوارع';if(!streetLayerReady&&!streetLayerFailed)notify('جارٍ تجهيز بيانات الحالات المركّبة');syncViewport();updateProgress();notify('عرض اللوحات التي تأكد تركيبها فقط؛ حرّك الخريطة لاستعراض بقية النطاق');
}
function showOrphanMode(){installedToggle.textContent='✓ الأرقام المركّبة';selectionEpoch++;chunkQueue=[];pendingChunks.clear();chunkFeatures.forEach(function(_fs,id){removeChunk(id)});selectedStreetMetricGeometry=null;if(!streetLayerReady){if(streetLayerFailed){activeMode='all';selectedStreetKey=null;lyr_Batie_1.setVisible(true);lyr_Batie_1.changed();close();scheduleViewport();notify('تعذر تحميل بيانات الشوارع؛ عُرضت جميع اللوحات دون استثناء')}else{notify('انتظر اكتمال تحميل بيانات الشوارع');}return}activeMode='orphans';selectedStreetKey=null;selectedStreetName='';selectedStreetMetricGeometry=null;selectedSpatialKeys.clear();streetRestore.hidden=true;lyr_Batie_1.setVisible(true);lyr_Rue.setVisible(false);lyr_Batie_1.changed();close();scheduleViewport();updateProgress();notify('وضع اللوحات غير المرتبطة بشارع؛ حرّك الخريطة لاستعراضها')}
function geometryHasCoordinates(g){if(!g||typeof g.getCoordinates!=='function'||typeof g.getClosestPoint!=='function')return false;var c=g.getCoordinates();function hasPair(v){if(!Array.isArray(v))return false;if(v.length>=2&&typeof v[0]==='number'&&typeof v[1]==='number')return Number.isFinite(v[0])&&Number.isFinite(v[1]);return v.some(hasPair)}return hasPair(c)}
function pointNearSelectedStreet(f){if(!selectedStreetMetricGeometry)return false;var g=f.getGeometry();if(!geometryHasCoordinates(g))return false;var c=g.getCoordinates(),p=selectedStreetMetricGeometry.getClosestPoint(c),ll=ol.proj.transform(c,'EPSG:3857','EPSG:4326'),groundDistance=Math.hypot(c[0]-p[0],c[1]-p[1])*Math.cos(ll[1]*Math.PI/180);return groundDistance<=25}
function refreshSelectedSpatialKeys(features){(features||Array.from(featureByKey.values())).forEach(function(f){var key=getKey(f);if(key&&pointNearSelectedStreet(f))selectedSpatialKeys.add(key);else selectedSpatialKeys.delete(key)})}
function findNearestStreet(coord,maxDistance){var ll=ol.proj.transform(coord,'EPSG:3857','EPSG:4326'),cosLat=Math.cos(ll[1]*Math.PI/180),best=null,bestDistance=Infinity;streetMetricGeometries.forEach(function(g,f){var p=g.getClosestPoint(coord),d=Math.hypot(coord[0]-p[0],coord[1]-p[1])*cosLat;if(d<bestDistance){bestDistance=d;best=f}});return best&&bestDistance<=maxDistance?best:null}
function selectStreet(f,clickCoord){var k=pairKey(f.get('ID_Quartie'),f.get('ID_Rue'));activeMode='street';selectedStreetKey=k;selectedStreetName=String(f.get('Dénominat')||'شارع بدون تسمية');selectedStreetMetricGeometry=streetMetricGeometries.get(f)||null;selectionEpoch++;chunkQueue=[];pendingChunks.clear();chunkFeatures.forEach(function(_fs,id){jsonSource_Batie_1.removeFeatures(_fs)});chunkFeatures.clear();featureByKey.clear();statuses.clear();selectedSpatialKeys.clear();streetRestore.hidden=true;lyr_Rue.setVisible(false);lyr_Batie_1.setVisible(true);lyr_Batie_1.changed();if(clickCoord){var view=map.getView();view.animate({center:clickCoord,zoom:Math.max(view.getZoom()||17,18),duration:220})}syncViewport();updateProgress();var q=f.get('ID_Quartie'),r=f.get('ID_Rue');show('<h2>'+esc(selectedStreetName)+'</h2><p>الحي: '+esc(q==null?'—':q)+' · رقم الشارع: '+esc(r==null?'—':r)+'</p><p>تظهر اللوحات المرتبطة بمعرف الشارع، إضافة إلى كل لوحة تبعد عنه 25 مترًا أو أقل. اللوحات القريبة مكانيًا تُعرض للعامل ليتحقق منها بنظره؛ لا نغيّر ارتباطاتها الأصلية.</p><div class="field-actions"><button class="field-btn secondary" id="field-back-streets">اختيار شارع آخر</button><button class="field-btn secondary" id="field-close">تصغير</button></div>');el('field-back-streets').onclick=showStreetMode;el('field-close').onclick=close;}
function loadStreetLayer(){fetch('resources/streets/Rue.geojson').then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(data){var features=new ol.format.GeoJSON().readFeatures(data,{dataProjection:'EPSG:4326',featureProjection:'EPSG:3857'});features.forEach(function(f){var k=pairKey(f.get('ID_Quartie'),f.get('ID_Rue')),g=f.getGeometry();if(geometryHasCoordinates(g)){streetFeatures.push(f);streetMetricGeometries.set(f,g.clone());if(k){validStreetPairs.add(k);streetByPair.set(k,f)}}});streetLayerReady=true;lyr_Rue.setVisible(false);lyr_Batie_1.setVisible(activeMode!=='streets');lyr_Batie_1.changed();notify('جاهز: '+streetFeatures.length+' مقطع شارع للاختيار بالنقر');}).catch(function(err){console.error('Street data load failed',err);streetLayerFailed=true;activeMode='all';lyr_Batie_1.setVisible(true);lyr_Rue.setVisible(false);lyr_Batie_1.changed();notify('تعذر تحميل بيانات الشوارع؛ عُرضت جميع اللوحات دون تصنيف أو إخفاء')})}
function loadedCount(){var n=0;chunkFeatures.forEach(function(a){n+=a.length});return n}
function updateProgress(){
 var localDone=Array.from(statuses.values()).filter(function(x){return x.installed}).length;
 var label='تم تركيب '+(totalDone===null?localDone:totalDone)+' من '+totalCount+' لوحة مدخل · المعروض '+loadedCount();
 if(activeMode==='street'&&selectedStreetMetricGeometry){var n=0,d=0;chunkFeatures.forEach(function(fs){fs.forEach(function(f){if((!!selectedStreetKey&&featurePairKey(f)===selectedStreetKey)||selectedSpatialKeys.has(getKey(f))){n++;var st=statuses.get(getKey(f));if(st&&st.installed)d++}})});label+=' · الشارع المحدد: '+d+'/'+n+' من النقاط المحمّلة'}
 if(activeMode==='installed'){label+=' · يعرض المركّب فقط ضمن نطاق الخريطة الحالي'}
 if(activeMode==='orphans'){var orphanCount=0;chunkFeatures.forEach(function(fs){fs.forEach(function(f){if(!isStreetAssociated(f))orphanCount++})});label+=' · غير المرتبطة المحمّلة: '+orphanCount}
 el('field-progress').textContent=label;
}
function applyStatus(keys){
 (keys||[]).forEach(function(key){var f=featureByKey.get(key);if(f)f.set('installation_status',statuses.has(key)&&statuses.get(key).installed?'installed':'pending')});
 lyr_Batie_1.changed();updateProgress();
}
function loadOverallCount(){
 if(!sb)return Promise.resolve();
 return sb.from('building_installations').select('building_key',{count:'exact',head:true}).eq('installed',true).then(function(r){
  if(r.error){console.warn('Installation count unavailable',r.error);return}
  totalDone=r.count||0;updateProgress();
 });
}
function bboxIntersects(a,b){return a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1]}
function viewportBbox(){
 var size=map.getSize();if(!size||!size[0]||!size[1])return null;
 var e=map.getView().calculateExtent(size),dx=(e[2]-e[0])*.35,dy=(e[3]-e[1])*.35;
 return ol.proj.transformExtent([e[0]-dx,e[1]-dy,e[2]+dx,e[3]+dy],'EPSG:3857','EPSG:4326');
}
function removeChunk(id){
 (chunkFeatures.get(id)||[]).forEach(function(f){var key=getKey(f);jsonSource_Batie_1.removeFeature(f);featureByKey.delete(key);statuses.delete(key);selectedSpatialKeys.delete(key)});
 chunkFeatures.delete(id);
}
function processChunkQueue(){
 while(activeChunkLoads<maxChunkLoads&&chunkQueue.length){
  let chunk=chunkQueue.shift(),pendingKey=chunk.epoch+':'+chunk.id;
  if(chunk.epoch!==selectionEpoch||!wantedChunks.has(chunk.id)){pendingChunks.delete(pendingKey);continue}
  activeChunkLoads++;
  fetch(chunk.path).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(data){
   var features=new ol.format.GeoJSON().readFeatures(data,{dataProjection:'EPSG:4326',featureProjection:'EPSG:3857'});
   if(chunk.epoch!==selectionEpoch||!wantedChunks.has(chunk.id))return;
   if(activeMode==='street')features=features.filter(function(f){return featurePairKey(f)===selectedStreetKey||pointNearSelectedStreet(f)});
   else if(activeMode==='orphans')features=features.filter(function(f){return !isStreetAssociated(f)});
   features.forEach(function(f){var key=String(f.get('__elkantara_key')||'');f.set('__elkantara_key',key);featureByKey.set(key,f)});
   if(activeMode==='street')refreshSelectedSpatialKeys(features);
   var loadEpoch=chunk.epoch,loadMode=activeMode;
   if(loadMode==='installed'){var statusJob=sb?loadChunkStatuses(features):Promise.resolve();return statusJob.then(function(){if(loadEpoch!==selectionEpoch||activeMode!=='installed')return;var installed=sb?features.filter(function(f){var st=statuses.get(getKey(f));return !!(st&&st.installed)}):[];features.forEach(function(f){if(!installed.includes(f)){featureByKey.delete(getKey(f));statuses.delete(getKey(f))}});jsonSource_Batie_1.addFeatures(installed);chunkFeatures.set(chunk.id,installed);updateProgress();});}
   jsonSource_Batie_1.addFeatures(features);chunkFeatures.set(chunk.id,features);updateProgress();
   return sb?loadChunkStatuses(features):null;
  }).catch(function(err){console.error('Chunk load failed:',chunk.path,err);notify('تعذر تحميل جزء من الخريطة')})
   .finally(function(){pendingChunks.delete(pendingKey);activeChunkLoads--;processChunkQueue()});
 }
}
function loadChunk(chunk){
 var pendingKey=selectionEpoch+':'+chunk.id;
 if(pendingChunks.has(pendingKey)||chunkFeatures.has(chunk.id))return;
 pendingChunks.add(pendingKey);chunkQueue.push(Object.assign({},chunk,{epoch:selectionEpoch}));processChunkQueue();
}
function loadChunkStatuses(features){
 if(!sb||!features.length)return Promise.resolve();
 var keys=features.map(getKey).filter(Boolean),jobs=[];
 for(var i=0;i<keys.length;i+=100){
  (function(batch){jobs.push(sb.from('building_installations').select('building_key,id_batie,id_quartie,id_rue,installed,installed_at,installed_by').in('building_key',batch).then(function(r){
   if(r.error){console.warn('Chunk statuses unavailable',r.error);return}
   (r.data||[]).forEach(function(x){var key=String(x.building_key);if(featureByKey.has(key))statuses.set(key,x)});
  }))})(keys.slice(i,i+100));
 }
 return Promise.all(jobs).then(function(){applyStatus(keys)});
}
function syncViewport(){
 if(!manifest)return;
 var box;
 if(activeMode==='streets'){
  wantedChunks=new Set();chunkQueue=[];
  chunkFeatures.forEach(function(_fs,id){removeChunk(id)});
  updateProgress();return;
 }
 if(activeMode==='street'&&selectedStreetMetricGeometry){
  var extent=selectedStreetMetricGeometry.getExtent(),pad=30;
  box=ol.proj.transformExtent([extent[0]-pad,extent[1]-pad,extent[2]+pad,extent[3]+pad],'EPSG:3857','EPSG:4326');
 }else{box=viewportBbox();if(!box)return;}
 wantedChunks=new Set(manifest.chunks.filter(function(c){return bboxIntersects(c.bbox,box)}).map(function(c){return c.id}));
 chunkFeatures.forEach(function(_f,id){if(!wantedChunks.has(id))removeChunk(id)});
 manifest.chunks.forEach(function(c){if(wantedChunks.has(c.id))loadChunk(c)});
 updateProgress();
}
function scheduleViewport(){if(loadTimer)clearTimeout(loadTimer);loadTimer=setTimeout(syncViewport,280)}
function loadManifest(){
 fetch('resources/buildings/manifest.json').then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(d){
  manifest=d;totalCount=d.total||6540;updateProgress();syncViewport();loadOverallCount();
 }).catch(function(err){console.error(err);notify('تعذر تحميل فهرس بيانات الخريطة')});
}
function setStatus(feature,installed){
 if(!sb||!session){notify('سجّل الدخول أولاً');return}
 var p=feature.getProperties(),key=getKey(feature);
 var payload={building_key:key,id_batie:p.ID_Batie==null?null:String(p.ID_Batie),id_quartie:p.ID_Quartie==null?null:String(p.ID_Quartie),id_rue:p.ID_Rue==null?null:String(p.ID_Rue),installed:installed,installed_at:installed?new Date().toISOString():null,installed_by:session.user.id};
 sb.from('building_installations').upsert(payload,{onConflict:'building_key'}).select().single().then(function(r){
  if(r.error){notify('لم يتم الحفظ: '+r.error.message);return}
  statuses.set(key,r.data);if(activeMode==='installed'&&!installed){jsonSource_Batie_1.removeFeature(f);featureByKey.delete(key);chunkFeatures.forEach(function(fs,id){chunkFeatures.set(id,fs.filter(function(x){return getKey(x)!==key}))})}showBuilding(selected);applyStatus([key]);loadOverallCount();
  notify(installed?'تم تسجيل تركيب لوحة المدخل':'تم إلغاء حالة التركيب');
 });
}
function showBuilding(f){
 selected=f;var id=getId(f),p=f.getProperties(),key=getKey(f),s=statuses.get(key),done=!!(s&&s.installed);
 var canWrite=!!(session&&profile&&(profile.role==='contractor'||profile.role==='admin')),street=streetByPair.get(featurePairKey(f)),streetLabel=street?String(street.get('Dénominat')||'بدون تسمية'):'غير مرتبط بشارع صالح',relationLabel=(activeMode==='street'&&selectedStreetKey&&featurePairKey(f)===selectedStreetKey)?'مرتبط بمعرف الشارع المحدد':(activeMode==='street'&&selectedSpatialKeys.has(key)?'قريب مكانيًا من الشارع المحدد (≤ 25م) — تحقق بصريًا':'');
 show('<h2>لوحة مدخل رقم '+esc(id||'غير محدد')+'</h2>'+
 '<p>الحي: '+esc(p.ID_Quartie==null?'—':p.ID_Quartie)+' | الشارع المسجل: '+esc(streetLabel)+'</p>'+(relationLabel?'<p>'+esc(relationLabel)+'</p>':'')+
 '<p>المعرف الداخلي: <span dir="ltr">'+esc(key)+'</span></p>'+
 '<p>الحالة: <strong class="'+(done?'field-done':'')+'">'+(done?'تم تركيب لوحة المدخل':'لم تُركّب لوحة المدخل بعد')+'</strong></p>'+
 (s&&s.installed_at?'<p class="field-muted">آخر تحديث: '+esc(new Date(s.installed_at).toLocaleString())+'</p>':'')+
 (canWrite?'<p class="field-muted">زر تأكيد التركيب مستقل عن قائمة الأدوات.</p>':'<p class="field-muted">تسجيل الإنجاز متاح للمقاولين والمدير بعد تسجيل الدخول.</p>')+'<button class="field-btn secondary" id="field-close">إغلاق</button>');
 if(canWrite){installAction.textContent=done?'إلغاء تأكيد التركيب':'✓ تم تركيب لوحة المدخل';installAction.classList.toggle('field-install-done',done);installAction.onclick=function(){setStatus(f,!done)};installAction.hidden=false;}
 el('field-close').onclick=close;
}
function openLogin(){
 show('<h2>دخول المستخدمين</h2><label>البريد الإلكتروني<input id="field-email" type="email" autocomplete="username"></label><label>كلمة المرور<input id="field-password" type="password" autocomplete="current-password"></label><div class="field-actions"><button class="field-btn primary" id="field-login">دخول</button><button class="field-btn secondary" id="field-cancel">إلغاء</button></div><p class="field-muted">الحسابات ينشئها المدير؛ لا يوجد تسجيل ذاتي.</p>');
 el('field-cancel').onclick=close;el('field-login').onclick=function(){sb.auth.signInWithPassword({email:el('field-email').value,password:el('field-password').value}).then(function(r){if(r.error){notify('تعذر الدخول: '+r.error.message);return}session=r.data.session;loadProfile()})};
}
function loadProfile(){
 if(!session){profile=null;el('field-account').textContent='تسجيل الدخول';el('field-account').onclick=openLogin;return Promise.resolve()}
 return sb.from('profiles').select('role,display_name').eq('id',session.user.id).single().then(function(r){
  if(r.error){profile=null;notify('الحساب غير مربوط بدور في profiles');return}
  profile=r.data;el('field-account').textContent=(profile.display_name||session.user.email)+' · '+(profile.role==='admin'?'مدير':'مقاول');el('field-account').onclick=openAccount;
 });
}
function openAccount(){
 if(!session){openLogin();return}
 show('<h2>الحساب</h2><p>'+esc(session.user.email)+'</p><p>الصلاحية: '+esc(profile&&profile.role||'غير محددة')+'</p>'+
 (profile&&profile.role==='admin'?'<p class="field-muted">إدارة الحسابات وإنشاء المستخدمين تتم حالياً من لوحة Supabase Authentication؛ لا يمكن وضع مفتاح الإدارة السري في المتصفح.</p>':'')+
 '<div class="field-actions"><button class="field-btn secondary" id="field-logout">تسجيل الخروج</button><button class="field-btn secondary" id="field-close">إغلاق</button></div>');
 el('field-close').onclick=close;el('field-logout').onclick=function(){sb.auth.signOut().then(function(){session=null;profile=null;el('field-account').textContent='تسجيل الدخول';el('field-account').onclick=openLogin;statuses.clear();applyStatus(Array.from(featureByKey.keys()));loadOverallCount();close();notify('تم تسجيل الخروج')})};
}
el('field-account').onclick=openLogin;
if(typeof onSingleClickFeatures==='function')map.un('singleclick',onSingleClickFeatures);
if(typeof onSingleClickWMS==='function')map.un('singleclick',onSingleClickWMS);
map.on('singleclick',function(evt){
 var found=null,streetFound=null,pointHit=false;
 var touchDevice=!!(window.matchMedia&&window.matchMedia('(pointer: coarse)').matches);
 map.forEachFeatureAtPixel(evt.pixel,function(feature,layer){
  if(layer===lyr_Batie_1){var members=visiblePointMembers(feature);if(!members.length)return false;pointHit=true;if(members.length===1)found=members[0];else map.getView().animate({center:evt.coordinate,zoom:Math.min(map.getView().getZoom()+1,22),duration:180});return true}
  if(layer===lyr_Rue){streetFound=feature;return true}
 },{hitTolerance:touchDevice?22:12,layerFilter:function(layer){return layer===lyr_Batie_1||layer===lyr_Rue}});
 if(found)showBuilding(found);
 else if(pointHit)return;
 else if(activeMode!=='all'&&activeMode!=='orphans'&&streetLayerReady){var nearest=findNearestStreet(evt.coordinate,35);if(nearest)selectStreet(nearest,evt.coordinate);else notify('لم يُعثر على شارع ضمن 35 مترًا من موضع النقر')}
 else if(streetFound)selectStreet(streetFound,evt.coordinate);
});
el('field-streets').onclick=showStreetMode;el('field-orphans').onclick=showOrphanMode;installedToggle.onclick=showInstalledMode;
var pointStyles={
 pending:new ol.style.Style({geometry:function(cluster){var fs=visiblePointMembers(cluster);return fs.length?fs[0].getGeometry():null},image:new ol.style.Circle({radius:4,fill:new ol.style.Fill({color:'#d94841'}),stroke:new ol.style.Stroke({color:'#fff',width:1})})}),
 installed:new ol.style.Style({geometry:function(cluster){var fs=visiblePointMembers(cluster);return fs.length?fs[0].getGeometry():null},image:new ol.style.Circle({radius:5,fill:new ol.style.Fill({color:'#009DFF'}),stroke:new ol.style.Stroke({color:'#FFD400',width:2.5})})})
};
var clusterStyleCache=new Map(),singleStyleCache=new Map();
style_Batie_1=function(feature,resolution){
 var members=visiblePointMembers(feature),count=members.length;if(!count)return null;
 if(count>1){
  var bucket=count,cached=clusterStyleCache.get(bucket);
  if(cached)return cached;
  var radius=7+Math.min(8,Math.log(count)*2);
  cached=new ol.style.Style({geometry:function(cluster){var fs=visiblePointMembers(cluster),x=0,y=0;if(!fs.length)return null;fs.forEach(function(f){var c=f.getGeometry().getCoordinates();x+=c[0];y+=c[1]});return new ol.geom.Point([x/fs.length,y/fs.length])},image:new ol.style.Circle({radius:radius,fill:new ol.style.Fill({color:activeMode==='installed'?'rgba(0,157,255,.92)':'rgba(24,75,110,.82)'}),stroke:new ol.style.Stroke({color:activeMode==='installed'?'#FFD400':'#fff',width:activeMode==='installed'?2.5:1.5})}),text:new ol.style.Text({text:String(count),font:'bold 11px sans-serif',fill:new ol.style.Fill({color:'#fff'})})});
  clusterStyleCache.set(bucket,cached);return cached;
 }
 var f=members[0],done=!!(statuses.get(getKey(f))&&statuses.get(getKey(f)).installed);
 if(resolution>0.65)return pointStyles[done?'installed':'pending'];
 var key=getKey(f),cacheKey=key+(done?'|done':'|pending'),cachedSingle=singleStyleCache.get(cacheKey);
 if(cachedSingle)return cachedSingle;
 cachedSingle=new ol.style.Style({geometry:function(cluster){var fs=visiblePointMembers(cluster);return fs.length?fs[0].getGeometry():null},image:new ol.style.Circle({radius:done?6:5,fill:new ol.style.Fill({color:done?'#009DFF':'#d94841'}),stroke:new ol.style.Stroke({color:done?'#FFD400':'#fff',width:done?2.5:1})}),text:new ol.style.Text({text:getId(f),font:'bold 10px sans-serif',offsetY:-12,fill:new ol.style.Fill({color:'#14202b'}),stroke:new ol.style.Stroke({color:'#fff',width:2})})});
 singleStyleCache.set(cacheKey,cachedSingle);return cachedSingle;
};
lyr_Batie_1.setStyle(style_Batie_1);lyr_Batie_1.setVisible(false);lyr_Rue.setVisible(false);map.on('moveend',scheduleViewport);map.on('change:size',scheduleViewport);
el('field-locate').onclick=function(){
 if(!navigator.geolocation){notify('المتصفح لا يدعم تحديد الموقع');return}
 navigator.geolocation.getCurrentPosition(function(pos){
  var c=ol.proj.fromLonLat([pos.coords.longitude,pos.coords.latitude]);map.getView().animate({center:c,zoom:19,duration:350});
  if(userMarker)map.removeLayer(userMarker);
  userMarker=new ol.layer.Vector({source:new ol.source.Vector({features:[new ol.Feature(new ol.geom.Point(c))]}),style:new ol.style.Style({image:new ol.style.Circle({radius:9,fill:new ol.style.Fill({color:'#1677ff'}),stroke:new ol.style.Stroke({color:'#fff',width:3})})})});userMarker.setZIndex(9999);map.addLayer(userMarker);
 },function(e){notify(e.code===1?'يجب السماح بالوصول إلى الموقع':'تعذر تحديد الموقع: '+e.message)},{enableHighAccuracy:true,timeout:15000,maximumAge:5000});
};
if(cfg.url&&cfg.anonKey&&window.supabase){sb=window.supabase.createClient(cfg.url,cfg.anonKey);sb.auth.getSession().then(function(r){session=r.data.session;loadProfile()});sb.auth.onAuthStateChange(function(_event,s){session=s;loadProfile()});loadOverallCount()}
else{el('field-progress').textContent='وضع المشاهدة — يلزم إعداد Supabase'}
loadStreetLayer();loadManifest();
})();
