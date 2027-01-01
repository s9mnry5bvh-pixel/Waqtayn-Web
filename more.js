// Tabs, Qibla, reminders, adhan and widget data. Prayer times come from window.app in index.html.
{
const $=i=>document.getElementById(i),A=window.app,N=window.appShell||{},Q=window.Qibla,P=['Fajr','Dhuhr','Asr','Maghrib','Isha'],MIN=6e4;
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const say=(id,t)=>{$(id).textContent=t;$(id).hidden=!t};

/* ---- tabs ---- */
let view='times';
const show=v=>{if(view==='qibla'&&v!=='qibla')stopAll();view=v;for(const s of document.querySelectorAll('.view'))s.hidden=s.id!=='v-'+v;for(const b of $('tabs').children)b.toggleAttribute('aria-current',b.dataset.v===v);scrollTo(0,0);if(v==='times')A.redraw();if(v==='qibla')qibla()};
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b)show(b.dataset.v)});

/* ---- Qibla ---- */
let head=null,near=false;
const dirs=['north','north-east','east','south-east','south','south-west','west','north-west'];
const here=()=>({lat:A.S.L.lat,lon:A.S.L.lon});
const qibla=()=>{const L=here(),b=Q.bearing(L,Q.K),km=Q.distance(L,Q.K),h=head??0,S=A.S.L;near=km<5;
 $('qp').textContent=`From ${S.n.replace(/^Near /,'near ')}`+(S.gps?'':'. For the best direction, use your own location on the Times tab.');
 let t='';for(let i=0;i<72;i++)t+=`<path d="M0 -140V${i%6?-133:-126}" transform="rotate(${i*5})" stroke="var(--${i%18?'line':'mute'})" stroke-width="${i%6?1.5:2.5}"/>`;
 const n=[['N',0],['E',90],['S',180],['W',270]].map(([x,a])=>`<text x="0" y="-104" text-anchor="middle" font-size="19" font-weight="${a?500:700}" fill="${a?'var(--mute)':'var(--hot)'}" transform="rotate(${a})">${x}</text>`).join('');
 const off=Q.diff(b,h),ok=head!=null&&Math.abs(off)<4;
 $('dial').innerHTML=`<circle r="150" fill="var(--soft)"/><g transform="rotate(${-h})">${t}${n}<g transform="rotate(${b})"><path d="M0 -72V60" stroke="light-dark(#00646e,#7fe0d8)" stroke-width="7" stroke-linecap="round"/><path d="M-15 -62L0 -86L15 -62" fill="none" stroke="light-dark(#00646e,#7fe0d8)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(0 -146)"><rect x="-19" y="-19" width="38" height="38" rx="3" fill="#111"/><rect x="-19" y="-10" width="38" height="6" fill="#d7ab45"/><rect x="-11" y="4" width="8" height="15" fill="#d7ab45"/></g></g></g>${head!=null?'<path d="M-12 -188H12L0 -171Z" fill="var(--hot)"/>':''}<circle r="8" fill="var(--ink)"/>`;
 $('dialw').classList.toggle('ok',ok);
 $('aim').textContent=near?'You are very close to the Kaaba':head==null?`${Math.round(b)}° from north`:ok?'You are facing the Qibla':`Turn ${off>0?'right':'left'} ${Math.round(Math.abs(off))}°`;
 $('qs').textContent=near?'Follow the signs in the mosque instead of the compass.':`${dirs[Math.round(b/45)%8][0].toUpperCase()+dirs[Math.round(b/45)%8].slice(1)}, ${Math.round(km).toLocaleString('en')} km to the Kaaba`;
 return ok};
let was=false,frame=0;
const sensor=(h,acc)=>{head=h;if(frame)return;frame=requestAnimationFrame(()=>{frame=0;if(view!=='qibla'||!$('ar').hidden)return;const ok=qibla();if(ok&&!was)navigator.vibrate?.(40);was=ok;if(acc!=null)say('qm',acc<0||acc>25?'The compass needs adjusting. Move the phone in a figure of eight.':'')})};
const compass=async()=>{say('qm','');Q.setPlace(here());try{const ok=await Q.startCompass(sensor);$('cgo').hidden=ok;if(!ok)say('qm','This device has no compass the app can read. Use the direction from north above.');return ok}catch(e){say('qm',e?.denied?'Motion access is off, so the compass can’t work. Close and reopen the app to be asked again.':'The compass couldn’t start. Please try again.');return false}};
const stopAll=()=>{endAR();Q.stopCompass();head=null;$('cgo').hidden=false;say('qm','')};
const endAR=()=>{Q.closeAR();$('ar').hidden=true;document.body.style.overflow=''};
let aimed=false,last='';
const aim=({off,down})=>{const ok=Math.abs(off)<4,t=ok?'You are facing the Kaaba':`Turn ${off>0?'right':'left'} ${Math.round(Math.abs(off))}°`,arrow=!ok&&Math.abs(off)>14?(off>0?'r':'l'):'';
 if(ok&&!aimed)navigator.vibrate?.(40);aimed=ok;const k=t+arrow+down;if(k===last)return;last=k;
 $('arb').textContent=down?'Raise your phone to look ahead':t;$('arr').hidden=!arrow||down;$('arr').className=arrow};
let pinch=0,from=1;const gap=e=>Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
$('ar').addEventListener('touchstart',e=>{if(e.touches.length===2){pinch=gap(e);from=A.S.arz||1}},{passive:true});
$('ar').addEventListener('touchmove',e=>{e.preventDefault();if(e.touches.length===2&&pinch)A.S.arz=Q.setSize(from*gap(e)/pinch)},{passive:false});
$('ar').addEventListener('touchend',()=>{if(pinch){pinch=0;A.save()}});
const openAR=async()=>{Q.setSize(A.S.arz||1);if(near)return say('qm','You are very close to the Kaaba, so a compass can’t place it accurately. Follow the signs in the mosque.');
 if(!await compass())return;$('ar').hidden=false;document.body.style.overflow='hidden';last='';
 const km=Math.round(Q.distance(here(),Q.K)).toLocaleString('en');$('ars').textContent=`The real Kaaba is ${km} km away.`;
 try{const r=await Q.openAR({box:$('ar'),place:here(),onAim:aim});$('ars').textContent=`The real Kaaba is ${km} km away. Pinch to resize the ${r.photo?'photo':'model'}.`;if(!r.camera)$('ars').textContent='Camera access is off, so this shows the direction without your surroundings. You can allow it in your phone’s settings.'}
 catch{endAR();say('qm','The AR view couldn’t start on this device. The compass still works.')}};
$('cgo').onclick=compass;$('argo').onclick=()=>A.S.camOk?openAR():$('cam').showModal();
$('camn').onclick=()=>$('cam').close();$('camy').onclick=()=>{A.S.camOk=true;A.save();$('cam').close();openAR()};
$('arx').onclick=()=>{endAR();qibla()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!$('ar').hidden)endAR()});

/* ---- adhan ---- */
const RECS=[['khalaf1','Ahmed Khalaf','Slow, 2 min 24 s'],['khalaf2','Ahmed Khalaf','Steady, 2 min 12 s'],['azeez','Aaqib Azeez','Short, 1 min 26 s'],['synagda','Adam-synagda','Melodic, 2 min 34 s']],FAJR=['khalaf_fajr','Ahmed Khalaf, Fajr adhan'];
A.S.rec??='khalaf1';A.S.al??=Object.fromEntries(P.map(p=>[p,'adhan']));A.S.end??=20;A.S.rem??=false;A.S.al.Tahajjud??='off';A.S.al.Jumuah??='off';
const au=new Audio();au.preload='none';let playing='',offer='';
const stop=()=>{offer='';$('stop').textContent='Stop';au.pause();au.removeAttribute('src');playing='';$('play').hidden=true;recs()};
const play=id=>{if(playing===id)return stop();playing=id;au.src=`adhan/${id}.mp3`;$('play').firstElementChild.textContent='Adhan: '+(id===FAJR[0]?FAJR[1]:RECS.find(r=>r[0]===id)?.[1]||'');$('play').hidden=false;recs();au.play().catch(()=>{if(playing===id){stop();say('am','The recording couldn’t play. Check your connection and try again.')}})};
au.onended=stop;$('stop').onclick=()=>{const o=offer;if(!o)return stop();stop();play(o)};
// Phones only start sound after a tap, so an opened alert offers the adhan with one button.
const offerAdhan=id=>{stop();offer=id;$('play').firstElementChild.textContent='Hear the adhan?';$('stop').textContent='Play';$('play').hidden=false};
const recs=()=>{$('recs').innerHTML=RECS.map(([i,n,d])=>`<div class="rec"><label><input type="radio" name="rec" value="${i}"${A.S.rec===i?' checked':''}><span>${esc(n)}<small>${d}</small></span></label><button data-p="${i}">${playing===i?'Stop':'Listen'}</button></div>`).join('')+`<div class="rec"><label style="cursor:default"><span><b>Always used at Fajr</b><small>${FAJR[1]}, with “prayer is better than sleep”</small></span></label><button data-p="${FAJR[0]}">${playing===FAJR[0]?'Stop':'Listen'}</button></div>`};
$('recs').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b)play(b.dataset.p)});
$('recs').addEventListener('change',e=>{if(e.target.name==='rec'){A.S.rec=e.target.value;A.save();plan()}});
$('an').textContent=N.native?(N.ios?'iPhone limits alert sounds to 30 seconds, so the opening plays. Tap the alert to hear the full adhan. Silent mode and Focus mute it.':'The full adhan plays as an alert. Silent mode and Do Not Disturb mute it, and swiping the alert away stops it.'):N.canRemind?'Alerts use your phone’s normal sound. Tap one when a prayer starts to hear the adhan you chose.':'Tap Listen to hear each recording.';

/* ---- reminders ---- */
const WEB=!N.native,LAST={title:'Open Waqtayn to keep reminders going',body:'This was the last one set. Opening the app sets the next ones.',sound:null};
const upcoming=()=>{const out=[],now=Date.now()+5e3,td=A.td(),place=A.S.L.n.replace(/^Near /,'').split(',')[0],al=A.S.al;
 for(let i=-1;i<(WEB?45:15);i++){const ds=A.addD(td,i),d=A.day(ds,A.S.L,A.S),five=A.rows(d);
  for(const r of five){const m=al[r.n]||'off';if(m==='off')continue;
   if(r.s>now)out.push({at:r.s,title:`${r.n} has started`,body:`Ends ${A.T(r.e)} in ${place}`,sound:m==='adhan'?(r.n==='Fajr'?FAJR[0]:A.S.rec):null});
   const w=r.e-A.S.end*MIN;if(A.S.end&&w>now&&w>r.s+5*MIN)out.push({at:w,title:`${r.n} ends in ${A.S.end} minutes`,body:`It ends at ${A.T(r.e)}`,sound:null})}
  if(al.Tahajjud==='alert'){const n=A.night(d);if(n.s>now)out.push({at:n.s,title:'Last third of the night',body:`Tahajjud time, until Fajr at ${A.T(n.e)}`,sound:null})}
  if(al.Jumuah==='alert'&&A.friday(ds)){const j=A.jumuah(ds,five),w=j.s&&j.s-30*MIN;if(w>now)out.push({at:w,title:'Jumu’ah in 30 minutes',body:`The sermon starts at ${A.T(j.s)}`,sound:null})}}
 out.sort((a,b)=>a.at-b.at);const cap=WEB?900:N.ios?60:150;if(out.length>cap)out.length=cap;
 // Only so many can be set ahead, so say when they run out.
 if(out.length)out.push({at:out.at(-1).at+MIN,...LAST});return out};
let timer=0,sig='';
const plan=()=>{if(!N.canRemind)return;clearTimeout(timer);timer=setTimeout(async()=>{
 if(N.native)widgets();if(!A.S.rem)return;const l=upcoming(),k=JSON.stringify(l);if(k===sig)return;
 try{const{exact}=await N.setReminders(l);sig=k;const last=l.at(-1);say('am',(exact?'':'Your phone may deliver these a little late. Allow “Alarms & reminders” for Waqtayn in its settings for on-time alerts. ')+(last?`Set until ${new Intl.DateTimeFormat('en-GB',{timeZone:A.S.L.tz,weekday:'long',day:'numeric',month:'long'}).format(last.at)}. Open the app before then to keep them going.`:'All prayers are off, so nothing is set.'))}
 catch(e){sig='';if(e?.denied){A.S.rem=false;A.save();alerts()}say('am',e?.denied?'Notifications are off for Waqtayn. Allow them in your phone’s settings, then turn reminders on again.':'Reminders couldn’t be updated. Check your connection, then open the app again.')}},400)};
const WHY={off:'Reminders aren’t available on the website yet.',install:'Add Waqtayn to your Home Screen, then open it from its icon to turn on reminders.',old:'This browser can’t show reminders. On iPhone, they need iOS 16.4 or later.'};
const alerts=()=>{const on=N.canRemind&&A.S.rem,pick=(k,n,o,sub='')=>`<div class="set"><label for="al${k}"><b>${n}</b>${sub&&`<small>${sub}</small>`}</label><select id="al${k}" data-a="${k}">${o.map(([v,t])=>`<option value="${v}"${A.S.al[k]===v?' selected':''}>${t}</option>`).join('')}</select></div>`,two=[['alert','Alert'],['off','Off']];
 $('aon').hidden=on||!N.canRemind;$('aset').hidden=!on;$('ap').textContent=!N.canRemind?WHY[N.web]||'':on?'On, for '+A.S.L.n.replace(/^Near /,''):WEB?'Get an alert when a prayer starts, and a nudge before it ends.':'Get an alert or the adhan when a prayer starts, and a nudge before it ends.';
 $('apr').innerHTML=P.map(p=>pick(p,p,WEB?[['adhan','Alert + adhan'],['alert','Alert only'],['off','Off']]:[['adhan','Adhan'],['alert','Alert only'],['off','Off']])).join('')+pick('Tahajjud','Tahajjud',two,'When the last third of the night begins')+pick('Jumuah','Jumu’ah',two,'Fridays, 30 minutes before the sermon');$('aend').value=A.S.end};
$('ago').onclick=async()=>{say('am','');try{await N.allowReminders();A.S.rem=true;A.save();sig='';alerts();plan()}catch(e){say('am',e?.denied?'Notifications are off for Waqtayn. Allow them in your phone’s settings, then try again.':'Reminders couldn’t be turned on. Please try again.')}};
$('aoff').onclick=()=>{A.S.rem=false;A.save();sig='';clearTimeout(timer);N.setReminders([]).then(()=>say('am','Reminders are off.'),()=>say('am','Reminders couldn’t be turned off. Please try again.'));alerts()};
$('atest').onclick=async()=>{clearTimeout(timer);say('am','Setting up the test…');const l=upcoming();try{await N.setReminders([{at:Date.now()+1e4,title:'Test reminder',body:'This is how a prayer alert looks and sounds.',sound:Object.values(A.S.al).includes('adhan')?A.S.rec:null},...l.filter(x=>x.at>Date.now()+15e3)]);sig='';say('am','A test is coming in 10 seconds. Lock your phone to see it there.')}catch{say('am','The test couldn’t be sent. Check your connection and that notifications are allowed.')}};
$('apr').addEventListener('change',e=>{const p=e.target.dataset.a;if(p){A.S.al[p]=e.target.value;A.save();plan()}});
$('aend').addEventListener('change',e=>{A.S.end=+e.target.value;A.save();plan()});
const opened=x=>{show('times');if(!x.adhan||!(x.adhan===FAJR[0]||RECS.some(r=>r[0]===x.adhan)))return;if(N.ios){playing='';play(x.adhan)}else if(WEB&&Date.now()-x.at<30*MIN)offerAdhan(x.adhan)};

/* ---- widgets ---- */
let wsig='';
const widgets=()=>{const td=A.td(),items=[];for(let i=-1;i<45;i++)for(const r of A.rows(A.day(A.addD(td,i),A.S.L,A.S)))items.push({n:r.n,s:r.s,e:r.e});
 const d={v:1,place:A.S.L.n.replace(/^Near /,'').split(',')[0],tz:A.S.L.tz,h24:A.S.ck==='24',items},k=JSON.stringify(d);if(k===wsig)return;N.setWidgets(d).then(()=>{wsig=k},()=>{})};
$('wid').hidden=!N.native;(N.ios?$('wa'):$('wi')).remove();

const changed=()=>{alerts();plan();if(view==='qibla'){Q.setPlace(here());qibla()}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)plan()});
window.more={changed,show};recs();show('times');changed();N.onReminderOpened?.(opened);
}
