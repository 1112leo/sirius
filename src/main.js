import './style.css';
import {normalize,difference,observer,horizontal,sunAltitude,events,declination} from './astro.js';
const $=id=>document.getElementById(id);
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}},remove(k){try{localStorage.removeItem(k)}catch{}}};
let postureIssue='', headingIssue='', lastValidHeading=null;
const MAX_HEADING_ERROR=10;
let locationRequest=0, sensorStarting=false, sensorProbe=false;
const locationHelp='위치 권한 다시 요청을 누르세요. 팝업이 뜨지 않으면 브라우저의 사이트 권한 설정에서 위치를 허용한 뒤 다시 시도하세요. iPhone Safari: 주소창의 페이지 메뉴 → 웹사이트 설정 → 위치 → 허용 또는 묻기.';
const compassHelp='방향 센서 권한 다시 요청을 누르세요. 팝업이 뜨지 않으면 브라우저의 사이트 권한 설정에서 모션·방향 센서 권한을 확인하세요. 해당 설정이 없다면 사이트를 닫았다가 다시 열고 시도하세요.';
function compassRetry(message=compassHelp){stopCompass(message);$('compass-start').textContent='방향 센서 권한 다시 요청';}
let loc=null,obs=null,frozen=null,target=null,heading=null,raw=null,accuracy=null,source='',decl=null,sensorActive=false, sensorTimer=null, graphKey='', lastSensor=0;
const fmt=new Intl.DateTimeFormat('ko-KR',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const clockFmt=new Intl.DateTimeFormat('ko-KR',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const directions=['북','북북동','북동','동북동','동','동남동','남동','남남동','남','남남서','남서','서남서','서','서북서','북서','북북서'];
const now=()=>frozen??new Date();
const degree=n=>Number.isFinite(n)?`${n.toFixed(2)}°`:'—';
function valid(l){return l&&Number.isFinite(l.lat)&&Number.isFinite(l.lon)&&Number.isFinite(l.height)&&Math.abs(l.lat)<=90&&Math.abs(l.lon)<=180&&l.height>=-500&&l.height<=9000;}
function setLocation(l){if(!valid(l))return;loc=l;obs=observer(l);$('lat').value=l.lat.toFixed(6);$('lon').value=l.lon.toFixed(6);$('height').value=l.height; $('location-label').textContent=`${Math.abs(l.lat).toFixed(4)}° ${l.lat>=0?'N':'S'} · ${Math.abs(l.lon).toFixed(4)}° ${l.lon>=0?'E':'W'}`;if($('remember').checked)store.set('sirius-location',JSON.stringify(l)); graphKey='';update();}
$('settings-toggle').onclick=()=>{const open=$('settings').hidden;$('settings').hidden=!open;$('settings-toggle').setAttribute('aria-expanded',String(open));};
$('location-form').onsubmit=e=>{e.preventDefault();locationRequest++;$('locate').disabled=false;const l={lat:Number($('lat').value),lon:Number($('lon').value),height:Number($('height').value||0)};setLocation(l);$('locate').textContent='현재 위치';$('notice').textContent='직접 입력한 위치입니다.';};
$('remember').onchange=()=>{if($('remember').checked&&loc)store.set('sirius-location',JSON.stringify(loc));else store.remove('sirius-location');};
$('clear-location').onclick=()=>{store.remove('sirius-location');$('remember').checked=false;$('notice').textContent='저장된 위치를 삭제했습니다. 현재 세션의 위치는 유지됩니다.';};
$('refraction').onchange=()=>{graphKey='';update();};
function locate(auto=false){
  if(!navigator.geolocation){$('notice').textContent='위치 API를 사용할 수 없습니다. 설정에서 직접 입력하세요.';return;}
  const request=++locationRequest;
  $('locate').disabled=true;
  $('notice').textContent=loc?'기존 위치 사용 중 · 현재 위치 확인 중…':'위치 확인 중…';
  navigator.geolocation.getCurrentPosition(p=>{
    if(request!==locationRequest)return;
    $('locate').disabled=false;
    const l={lat:p.coords.latitude,lon:p.coords.longitude,height:p.coords.altitude==null?0:Math.round(p.coords.altitude)};
    if(!valid(l)){ $('notice').textContent='위치 데이터가 유효하지 않습니다. 직접 입력하세요.';return; }
    setLocation(l);
    $('locate').textContent='현재 위치';
    $('notice').textContent=`위치 정확도 약 ${Math.round(p.coords.accuracy)}m · ${p.coords.altitude==null?'해발고도 0m 가정':'GPS 고도 사용(해발고도 근사)'}`;
  },e=>{
    if(request!==locationRequest)return;
    $('locate').disabled=false;
    $('locate').textContent=e.code===1?'위치 권한 다시 요청':'현재 위치 다시 확인';
    $('notice').textContent=(loc?'기존 위치 사용 중 · ':'')+(e.code===1?locationHelp:'현재 위치 확인 실패. 다시 시도하거나 직접 입력하세요.');
  },{enableHighAccuracy:false,timeout:12000,maximumAge:auto?60000:0});
}
$('locate').onclick=()=>locate();

function inputTime(d){const pad=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;}
$('time-input').onchange=()=>{const d=new Date($('time-input').value);if(Number.isFinite(+d)){frozen=d;graphKey='';update();}};
$('live').onclick=()=>{frozen=null;graphKey='';update();};
function drawCompass(){const paused=sensorActive&&Boolean(postureIssue||headingIssue);const h=heading??(paused?lastValidHeading:null)??0;const ticks=Array.from({length:72},(_,i)=>{const a=i*5;return `<line x1="150" y1="${a%30===0?32:37}" x2="150" y2="26" transform="rotate(${a} 150 150)" class="tick" opacity="${a%30===0?.8:.4}"/>`;}).join('');const labels=[[0,'N'],[90,'E'],[180,'S'],[270,'W']].map(([a,t])=>{const r=(a-h)*Math.PI/180;return `<text x="${150+96*Math.sin(r)}" y="${155-96*Math.cos(r)}" text-anchor="middle" class="${a===0?'red':'fg'}" font-size="15">${t}</text>`}).join('');const marker=target&&!paused?`<g transform="rotate(${target.az-h} 150 150)"><path d="M150 65 L153 73 L161 76 L153 79 L150 87 L147 79 L139 76 L147 73Z" class="accent"/><line x1="150" y1="90" x2="150" y2="106" class="accent-line" stroke-width="1.5"/></g>`:'';$('compass').innerHTML=`<svg viewBox="0 0 300 300" role="img" aria-label="${paused?(postureIssue||headingIssue):'방향 '+(heading==null?'진북 기준':degree(h))}"><circle cx="150" cy="150" r="124" fill="none" class="line"/><g transform="rotate(${-h} 150 150)">${ticks}</g>${labels}${marker}<path d="M145 12 L155 12 L150 22Z" class="fg"/><text x="150" y="153" text-anchor="middle" class="fg" font-size="36" font-weight="350">${paused?'—':heading==null?'N':Math.round(h)%360+'°'}</text><text x="150" y="176" text-anchor="middle" font-size="11">${paused?'방향 측정 일시 중지':heading==null?'진북 기준':'현재 방향'}</text></svg>`;if(paused){$('guidance').textContent=postureIssue||headingIssue;$('sensor-status').textContent=postureIssue?'자세를 바로잡으면 자동으로 다시 측정합니다.':'금속·자석·철제 난간에서 떨어져 휴대폰을 천천히 움직여 보세요.';}else if(heading!=null&&target){const d=difference(target.az,heading);$('guidance').textContent=Math.abs(d)<3?(accuracy!=null&&accuracy<=3?'방향 일치 추정':'시리우스 예상 방향 근처'):`${d>0?'오른쪽':'왼쪽'}으로 ${Math.abs(d).toFixed(1)}°`;if(target.geometric<0)$('guidance').textContent+=' · 지평선 아래';}else $('guidance').textContent=target?'진북이 위쪽인 천체 방위도':'관측 위치를 먼저 설정하세요.';}
function correctHeading(){heading=null;if(postureIssue||raw==null)return;headingIssue='';if(accuracy!=null&&accuracy>MAX_HEADING_ERROR){headingIssue=`나침반 오차가 큽니다 (±${accuracy.toFixed(0)}°)`;return;}if($('magnetic').checked){if(decl==null){$('sensor-status').textContent='자기편각 계산 불가. 진북 안내를 중지합니다.';return;}heading=normalize(raw+decl);}else heading=normalize(raw);lastValidHeading=heading;$('sensor-status').textContent=`${source} · ${$('magnetic').checked?'자기편각 '+degree(decl)+' 적용':'진북 기준으로 가정'}${accuracy!=null?' · 센서 예상 오차 ±'+accuracy.toFixed(0)+'°':' · 센서 오차 확인 불가'}`;}
function onOrientation(e){if(!sensorActive||performance.now()-lastSensor<33)return;const usable=(Number.isFinite(e.webkitCompassHeading)&&e.webkitCompassHeading>=0)||((e.absolute||e.type==='deviceorientationabsolute')&&Number.isFinite(e.alpha));if(!usable)return;if(sensorProbe){sensorProbe=false;$('compass-start').textContent='나침반 끄기';}lastSensor=performance.now();clearTimeout(sensorTimer);sensorTimer=setTimeout(()=>{raw=null;heading=null;postureIssue='';headingIssue='';lastValidHeading=null;$('sensor-status').textContent='센서 신호가 중단되었습니다.';drawCompass();},3000);const angle=screen.orientation?.angle??window.orientation??0;const hasTilt=Number.isFinite(e.beta)&&Number.isFinite(e.gamma);if(angle!==0||!hasTilt||Math.abs(e.beta)>30||Math.abs(e.gamma)>30){raw=null;heading=null;postureIssue=angle!==0?'휴대폰을 세로 방향으로 돌려 주세요':!hasTilt?'기기 기울기를 확인할 수 없습니다':'휴대폰을 수평으로 유지해 주세요';drawCompass();return;}postureIssue='';headingIssue='';if(Number.isFinite(e.webkitCompassHeading)&&e.webkitCompassHeading>=0){raw=e.webkitCompassHeading;source='iOS 나침반';accuracy=Number.isFinite(e.webkitCompassAccuracy)&&e.webkitCompassAccuracy>=0?e.webkitCompassAccuracy:null;if(e.webkitCompassAccuracy<0){raw=null;heading=null;headingIssue='나침반 보정이 필요합니다';drawCompass();return;}}else if((e.absolute||e.type==='deviceorientationabsolute')&&Number.isFinite(e.alpha)){raw=normalize(-e.alpha);source='절대 방향 센서';accuracy=null;}else{raw=null;heading=null;$('sensor-status').textContent='방향 센서 신호를 확인할 수 없습니다.';drawCompass();return;}correctHeading();drawCompass();}
$('magnetic').onchange=()=>{correctHeading();drawCompass();};
function stopCompass(message){
  sensorActive=false;sensorProbe=false;postureIssue='';headingIssue='';lastValidHeading=null;clearTimeout(sensorTimer);
  window.removeEventListener('deviceorientation',onOrientation);
  window.removeEventListener('deviceorientationabsolute',onOrientation);
  raw=null;heading=null;
  $('compass-start').textContent='나침반 켜기';
  $('sensor-status').textContent=message;
  drawCompass();
}
async function startCompass(auto=false){
  if(sensorActive||sensorStarting)return;
  if(!window.DeviceOrientationEvent){$('sensor-status').textContent='이 기기는 방향 센서를 지원하지 않습니다.';return;}
  sensorStarting=true;
  $('compass-start').disabled=true;
  try{
    if(typeof DeviceOrientationEvent.requestPermission==='function'){
      try{
        const permission=await DeviceOrientationEvent.requestPermission(true);
        if(permission!=='granted'){
          compassRetry();
          return;
        }
      }catch(e){
        if(!auto)throw e;
        // Some browsers require a gesture even after a previous grant.
        // Probe existing sensor access without trying to bypass permission.
      }
    }
    postureIssue='';headingIssue='';lastValidHeading=null;lastSensor=0;sensorActive=true;sensorProbe=auto;
    window.addEventListener('deviceorientation',onOrientation);
    window.addEventListener('deviceorientationabsolute',onOrientation);
    $('compass-start').textContent=auto?'나침반 켜기':'나침반 끄기';
    $('sensor-status').textContent='센서 신호 대기 중…';
    sensorTimer=setTimeout(()=>compassRetry(auto?'나침반을 사용하려면 방향 센서 권한을 요청하세요. '+compassHelp:'절대 방향 센서 신호를 받지 못했습니다. '+compassHelp),3000);
  }catch{
    compassRetry();
  }finally{
    sensorStarting=false;
    $('compass-start').disabled=false;
  }
}
$('compass-start').onclick=()=>{
  if(sensorActive&&!sensorProbe){
    store.set('sirius-compass-auto','off');
    stopCompass('나침반이 꺼져 있습니다.');
  }else{
    if(sensorProbe)stopCompass('방향 센서 권한 확인 중…');
    store.remove('sirius-compass-auto');
    startCompass();
  }
};

function graph(date){const start=+date-6*3600000;const values=Array.from({length:145},(_,i)=>horizontal(new Date(start+i*600000),obs,false).alt);const W=560,H=180,left=33,right=9,top=12,bottom=27,x=i=>left+i/144*(W-left-right),y=a=>top+(90-a)/180*(H-top-bottom);let markup=[-90,-45,0,45,90].map(a=>`<line x1="${left}" x2="${W-right}" y1="${y(a)}" y2="${y(a)}" class="${a===0?'tick':'line'}" stroke-dasharray="${a===0?'3 3':'none'}"/><text x="${left-6}" y="${y(a)+4}" text-anchor="end" font-size="10">${a}°</text>`).join('');for(let i=0;i<=144;i+=36){const dt=new Date(start+i*600000);markup+=`<text x="${x(i)}" y="${H-6}" text-anchor="${i===0?'start':i===144?'end':'middle'}" font-size="10">${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}</text>`;}markup+=`<path d="${values.map((v,i)=>`${i?'L':'M'}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join(' ')}" fill="none" class="accent-line" stroke-width="1.7"/><line x1="${x(36)}" x2="${x(36)}" y1="${top}" y2="${H-bottom}" class="tick" stroke-dasharray="2 4"/><circle cx="${x(36)}" cy="${y(values[36])}" r="4" class="accent"/>`;$('graph').innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="24시간 기하학적 고도 변화">${markup}</svg>`;const e=events(date,obs);$('rise').textContent=e.rise?fmt.format(e.rise):'48시간 내 없음';$('set').textContent=e.set?fmt.format(e.set):'48시간 내 없음';$('culm').textContent=e.culm?fmt.format(e.culm):'—';$('max-alt').textContent=e.max==null?'':`최대 ${degree(e.max)}`;}
function update(){const d=now();$('clock').textContent=clockFmt.format(d);$('mode').textContent=frozen?'지정 시각':'실시간';if(!frozen&&document.activeElement!==$('time-input'))$('time-input').value=inputTime(d);if(!obs){drawCompass();return;}try{target=horizontal(d,obs,$('refraction').checked);$('az').textContent=degree(target.az);$('alt').textContent=degree(target.alt);$('direction').textContent=directions[Math.round(target.az/22.5)%16];$('visibility').textContent=target.geometric>0?'기하학적 지평선 위':'기하학적 지평선 아래';const sun=sunAltitude(d,obs);$('sun-status').textContent=`${sun>=0?'주간 · 관측 어려움':sun>=-18?'박명 · 하늘 밝기 영향':'천문학적 밤'} · 태양 고도 ${degree(sun)}`;const key=[Math.floor(+d/60000),loc.lat,loc.lon,loc.height].join('/');if(key!==graphKey){decl=declination(loc,new Date());correctHeading();graph(d);graphKey=key;}drawCompass();}catch(e){$('notice').textContent='계산 오류: '+String(e.message??e);}}
try{const saved=JSON.parse(store.get('sirius-location')??'null');if(valid(saved)){$('remember').checked=true;setLocation(saved);$('notice').textContent='이 기기에 저장된 위치입니다.';}}catch{}update();locate(true);if(store.get('sirius-compass-auto')!=='off')startCompass(true);setInterval(update,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});if(import.meta.env.PROD&&'serviceWorker'in navigator)navigator.serviceWorker.register(new URL('./sw.js',document.baseURI)).catch(()=>{});
