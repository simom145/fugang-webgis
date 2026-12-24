'use strict';

const categories = {
  all: {name:'全部'},
  traffic: {name:'交通', color:'#2c575d', icon:'站'},
  event: {name:'活動', color:'#a6412c', icon:'演'},
  exhibit: {name:'展覽', color:'#8b5218', icon:'展'},
  food: {name:'美食', color:'#854866', icon:'食'},
  walk: {name:'街區', color:'#45652f', icon:'遊'}
};
const sources = {
  rail:'https://www.railway.gov.tw/Fukang/',
  mesona:'https://agriculture.tycg.gov.tw/News_Content.aspx?n=10591&s=1999412',
  event:'https://culture.tycg.gov.tw/News_Content.aspx?n=11099&s=1998982',
  stamp:'https://www.tyart-tour.tycg.gov.tw/activity/stamp/fktd',
  noodle:'https://travel.line.me/poi/63b7de331ec66b001fd4d52c',
  jinmei:"https://alwa1919.pixnet.net/blog/posts/7122594345",
  mingfa:"https://woman.udn.com/woman/story/123162/8167628",
  dajingtou:"https://tw.tripperway.com/article.php?t=%E5%AF%8C%E5%B2%A1%E8%80%81%E8%A1%97%E7%9A%84%E5%A4%A7%E4%BA%95%E9%A0%AD%E5%B0%8F%E5%90%83%E5%BA%97",
  bogong:"https://fengtaiwanway.com/taoyuan_food-2284/",
  jiabin:"https://www.openrice.com/zh-tw/taoyuan/review/%E6%A1%83%E5%9C%92%E6%A5%8A%E6%A2%85%E5%8D%80%E3%80%82%E4%BD%B3%E8%B3%93%E9%A4%90%E5%9D%8A-e187328",
  street:'https://www.taiwan.net.tw/m1.aspx?id=A12-00383&sNo=0001107'
};
const byId = id => document.getElementById(id);
const map = L.map('map', {
  zoomControl:false, minZoom:13, maxZoom:20, zoomSnap:.25,
  maxBounds:[[24.901,121.066],[24.949,121.108]], maxBoundsViscosity:.9,
  attributionControl:true
});
map.attributionControl.setPrefix(false);
map.attributionControl.addAttribution('<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>');
L.control.zoom({position:'bottomright',zoomInTitle:'放大',zoomOutTitle:'縮小'}).addTo(map);
L.control.scale({position:'bottomleft',imperial:false,maxWidth:90}).addTo(map);

const coords = pair => [pair[1],pair[0]];
const places = PLACES.map(p => ({...p, latLng:coords(p.coord)}));
const extent = L.latLngBounds(places.map(p => p.latLng));
const stationExtent = L.latLngBounds(places.filter(p => p.id!=='mesona').map(p => p.latLng));
const styles = {
  green:{color:'#c6cfaa',fillColor:'#d7dfbf',weight:1,fillOpacity:.67},
  building:{color:'#c4b5a1',fillColor:'#e0cfb8',weight:1,fillOpacity:.69},
  water:{color:'#7aaeb1',fillColor:'#9ec8c6',weight:2,fillOpacity:.8},
  rail:{color:'#5a5148',weight:3.3,dashArray:'4 5'},
  road:{color:'#fffdf3',weight:4.5,opacity:1},
  main:{color:'#fffaf0',weight:8,opacity:1}
};
const basemap = {};
for (const [key,kinds] of Object.entries({green:['green','water'],building:['building'],road:['road','main'],rail:['rail']})) {
  const layer=L.layerGroup().addTo(map);
  for (const kind of kinds) {
    const matching=GEO.features.filter(feature=>feature.properties.kind===kind);
    if (kind==='road'||kind==='main') {
      L.geoJSON(matching,{interactive:false,style:{color:'#c7c7b2',weight:styles[kind].weight+2,opacity:.85}}).addTo(layer);
    }
    L.geoJSON(matching,{interactive:false,style:styles[kind]}).addTo(layer);
  }
  basemap[key]=layer;
}
const labels=L.layerGroup().addTo(map);
for(const [label,center,rotate] of [
  ['中正路',[24.93578,121.08267],-70],['成功路',[24.93479,121.08455],-12],
  ['中華街',[24.93401,121.08005],-14],['信義街',[24.93554,121.0840],-13]
]){
  L.marker(center,{interactive:false,keyboard:false,icon:L.divIcon({className:'road-label',iconSize:[52,14],iconAnchor:[26,7],html:'<span style="transform:rotate('+rotate+'deg)">'+label+'</span>'})}).addTo(labels);
}
const markerLayer=L.layerGroup().addTo(map);
const pathLayer=L.layerGroup().addTo(map);
const measurementLayer=L.layerGroup().addTo(map);
const measurementPoints=[];
const measureButton=byId('measure');
let measuring=false;

function renderMeasurement(){
  measurementLayer.clearLayers();
  let total=0;
  measurementPoints.forEach((point,index)=>{
    if(index>0)total+=map.distance(measurementPoints[index-1],point);
    L.marker(point,{
      interactive:false,keyboard:false,
      icon:L.divIcon({className:'measure-point',html:String(index+1),iconSize:[20,20],iconAnchor:[10,10]})
    }).addTo(measurementLayer);
  });
  if(measurementPoints.length>=2){
    L.polyline(measurementPoints,{color:'#1e6860',weight:4,interactive:false}).addTo(measurementLayer);
  }
  const count=measurementPoints.length;
  const distance=total>=1000?(total/1000).toFixed(2)+' 公里':Math.round(total)+' 公尺';
  byId('measurement-length').textContent=count<2
    ? (count===0?'選取第一個點':'再選一個點')
    : count+' 點 · 總距離 '+distance;
  byId('undo-measure').disabled=count===0;
  byId('clear-measure').disabled=count===0;
}

function addMeasurementPoint(point){
  if(measurementPoints.at(-1)?.equals(point))return;
  measurementPoints.push(L.latLng(point));
  renderMeasurement();
}

measureButton.addEventListener('click',()=>{
  measuring=!measuring;
  measureButton.setAttribute('aria-pressed',String(measuring));
  byId('measurement').hidden=!measuring;
  byId('map').classList.toggle('measuring',measuring);
  if(measuring)clearRoute();
  else measurementPoints.length=0;
  renderMeasurement();
});
map.on('click',event=>{
  if(measuring)addMeasurementPoint(event.latlng);
});
byId('undo-measure').addEventListener('click',()=>{
  measurementPoints.pop();
  renderMeasurement();
});
byId('clear-measure').addEventListener('click',()=>{
  measurementPoints.length=0;
  renderMeasurement();
});
let activeCategory='all';
let selection=null;
function resetMap(bounds=extent){
  map.fitBounds(bounds,{paddingTopLeft:[38,65],paddingBottomRight:[43,58],maxZoom:18.15,animate:false});
}
resetMap(stationExtent);
const markers=new Map();
for(const p of places){
  const c=categories[p.category];
  const icon=L.divIcon({
    className:'map-marker',iconSize:[29,29],iconAnchor:[14,14],
    html:'<span class="marker-dot" style="--mark:'+c.color+'">'+c.icon+'</span>'
  });
  const marker=L.marker(p.latLng,{icon,alt:p.name,title:p.name,riseOnHover:true});
  marker.bindTooltip(p.name,{direction:'top',offset:[0,-14],opacity:1});
  marker.on('click',event=>{
    if(measuring){
      L.DomEvent.stopPropagation(event);
      addMeasurementPoint(p.latLng);
    }else select(p,false);
  });
  markers.set(p.id,marker);
}

const filters=byId('filters');
for(const [id,meta] of Object.entries(categories)){
  const b=document.createElement('button');
  b.type='button';
  b.dataset.category=id;
  b.textContent=meta.name;
  b.addEventListener('click',()=>{activeCategory=id;render();});
  filters.append(b);
}
function filtered(){
  const q=byId('search').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return places.filter(p=>(activeCategory==='all'||activeCategory===p.category)
    &&q.every(term=>(p.name+' '+p.address+' '+p.desc).toLowerCase().includes(term)));
}
function clearRoute(){
  pathLayer.clearLayers();
  byId('route').hidden=true;
}
function drawRoute(p){
  if(!p.route.length)return;
  if(measuring)measureButton.click();
  clearRoute();
  const latLngs=p.route.map(coords);
  L.polyline(latLngs,{color:'#fffefa',weight:8,interactive:false}).addTo(pathLayer);
  L.polyline(latLngs,{color:'#a03e28',weight:4,dashArray:'8 5',interactive:false}).addTo(pathLayer);
  const minutes=Math.max(1,Math.ceil(p.meters/70));
  byId('route-length').textContent='約 '+p.meters+' 公尺 · '+minutes+' 分鐘';
  byId('route').hidden=false;
  map.fitBounds(L.latLngBounds(latLngs),{padding:[75,83],maxZoom:19});
}
function select(p,move){
  if(selection!==p.id)clearRoute();
  selection=p.id;
  if(move){
    if(p.id==='mesona')map.fitBounds(L.latLngBounds([places[0].latLng,p.latLng]),{padding:[42,70],animate:false});
    else map.setView(p.latLng,Math.max(18,map.getZoom()),{animate:false});
  }
  render();
  markers.get(p.id).openTooltip();
}
function render(){
  const visible=filtered();
  if(!visible.some(p=>p.id===selection)){selection=null;clearRoute();}
  [...filters.children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===activeCategory)));
  byId('count').textContent=visible.length+' 個地點';
  markerLayer.clearLayers();
  const list=byId('list');
  list.replaceChildren();
  for(const p of visible){
    const c=categories[p.category], m=markers.get(p.id);
    m.addTo(markerLayer);
    m.getElement().classList.toggle('selected',p.id===selection);
    m.setZIndexOffset(p.id===selection?400:0);
    const row=document.createElement('button');
    row.type='button';row.className='spot';
    row.dataset.id=p.id;
    row.setAttribute('aria-current',String(p.id===selection));
    row.innerHTML='<span class="dot" style="--mark:'+c.color+'">'+c.icon+'</span><span><b>'+p.name+'</b><small>'+p.address+'</small></span>';
    row.addEventListener('click',()=>{
      if(measuring){
        addMeasurementPoint(p.latLng);
        map.panInside(p.latLng,{animate:false,padding:[28,28]});
      }else{
        select(p,true);
        byId('detail').focus({preventScroll:true});
      }
    });
    list.append(row);
  }
  if(!visible.length){const msg=document.createElement('p');msg.textContent='找不到符合的地點，請換個關鍵字。';list.append(msg);}
  showDetail(visible.find(p=>p.id===selection));
}
function showDetail(p){
  const d=byId('detail');
  d.hidden=!p;
  d.replaceChildren();
  if(!p)return;
  d.tabIndex=-1;
  const h=document.createElement('h3');
  h.textContent=p.name;
  const loc=document.createElement('small');
  loc.textContent=p.address;
  const desc=document.createElement('p');
  desc.textContent=p.desc;
  const buttons=document.createElement('div');
  buttons.className='detail-links';
  if(p.route.length){
    const route=document.createElement('button');
    route.type='button';route.className='action';route.textContent='從車站看步行線';
    route.addEventListener('click',()=>{drawRoute(p);if(innerWidth<=620)byId('map').scrollIntoView({block:'nearest'});});
    buttons.append(route);
  }
  const src=document.createElement('a');
  src.href=sources[p.source];src.target='_blank';src.rel='noopener';src.textContent='查看來源';
  buttons.append(src);
  const close=document.createElement('button');
  close.type='button';close.textContent='關閉';
  close.addEventListener('click',()=>{selection=null;clearRoute();render();byId('list').querySelector('[data-id="'+p.id+'"]')?.focus();});
  buttons.append(close);
  const photos=PLACE_PHOTOS[p.id]||[];
  if(photos.length){
    const gallery=document.createElement('button');
    gallery.type='button';
    gallery.textContent=photos.length>1?'看全部照片（'+photos.length+'）':'放大地點照片';
    gallery.addEventListener('click',()=>openPhotos(p,photos));
    buttons.append(gallery);
  }
  d.append(h,loc,desc,buttons);
  if(photos.length)d.append(photoCard(photos[0],true));
}
function photoCard(photo,compact=false){
  const figure=document.createElement('figure');
  figure.className=compact?'photo-card compact':'photo-card';
  const img=document.createElement('img');
  img.src=photo.src;
  img.alt=photo.title;
  img.loading='lazy';
  img.decoding='async';
  img.referrerPolicy='no-referrer';
  const caption=document.createElement('figcaption');
  const name=document.createElement('strong');
  name.textContent=photo.title;
  const source=document.createElement('a');
  source.href=photo.source;
  source.target='_blank';
  source.rel='noopener noreferrer';
  source.textContent=photo.credit;
  caption.append(name,source);
  if(photo.license){
    const license=document.createElement('a');
    license.href=photo.licenseUrl;
    license.target='_blank';
    license.rel='noopener noreferrer';
    license.textContent=photo.license;
    caption.append(license);
  }
  img.addEventListener('error',()=>{
    img.remove();
    const fallback=document.createElement('span');
    fallback.textContent='圖片暫時無法載入，可點來源查看。';
    figure.prepend(fallback);
  },{once:true});
  figure.append(img,caption);
  return figure;
}
function openPhotos(place,photos){
  byId('gallery-title').textContent=place.name+'相簿';
  byId('gallery-photos').replaceChildren(...photos.map(photo=>photoCard(photo)));
  byId('gallery').showModal();
}
byId('search').addEventListener('input',render);
byId('clear-route').addEventListener('click',clearRoute);
byId('home').addEventListener('click',()=>resetMap());
const layerButton=byId('layers'), panel=byId('layer-panel');
layerButton.addEventListener('click',()=>{
  panel.hidden=!panel.hidden;
  layerButton.setAttribute('aria-pressed',String(!panel.hidden));
});
const satelliteButton=byId('satellite');
const basemapStatus=byId('basemap-status');
const layerInputs=[...panel.querySelectorAll('input[type="checkbox"]')];
const imagery=L.tileLayer(
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  {maxZoom:20,maxNativeZoom:19,attribution:'Imagery © <a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9" target="_blank" rel="noopener">Esri</a>, Maxar, Earthstar Geographics, and the GIS User Community'}
);
let satellite=false;
let tilesLoaded=0;
imagery.on('loading',()=>{tilesLoaded=0;});
imagery.on('tileload',()=>{tilesLoaded+=1;});
imagery.on('load',()=>{
  if(satellite&&tilesLoaded===0){
    showBasemap(false);
    basemapStatus.textContent='暫時無法載入衛星影像，已切回街道底圖。';
    basemapStatus.hidden=false;
  }
});

function updateStreetLayers(){
  for(const input of layerInputs){
    const layer=basemap[input.value];
    input.disabled=satellite;
    if(!satellite&&input.checked)layer.addTo(map);
    else layer.remove();
  }
  const roadInput=layerInputs.find(input=>input.value==='road');
  if(!satellite&&roadInput.checked)labels.addTo(map);
  else labels.remove();
}

function showBasemap(useImagery){
  satellite=useImagery;
  satelliteButton.setAttribute('aria-pressed',String(satellite));
  basemapStatus.hidden=true;
  if(satellite){
    panel.hidden=true;
    layerButton.setAttribute('aria-pressed','false');
    imagery.addTo(map);
  }else imagery.remove();
  layerButton.disabled=satellite;
  updateStreetLayers();
}

satelliteButton.addEventListener('click',()=>showBasemap(!satellite));
panel.addEventListener('change',updateStreetLayers);
showBasemap(true);
byId('sources').addEventListener('click',()=>byId('about').showModal());
byId('export').addEventListener('click',()=>{
  const file={type:'FeatureCollection',features:filtered().map(p=>({
    type:'Feature',
    geometry:{type:'Point',coordinates:p.coord},
    properties:{name:p.name,category:categories[p.category].name,address:p.address,description:p.desc,source:sources[p.source]}
  }))};
  const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/geo+json'}));
  const a=document.createElement('a');a.href=url;a.download='fugang-festival-2026.geojson';
  a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
window.addEventListener('resize',()=>map.invalidateSize());
render();
