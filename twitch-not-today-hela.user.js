// ==UserScript==
// @name         Twitch Not Today, Hela!
// @namespace    bartopanzer.twitch-not-today-hela
// @version      0.3.0
// @license      MIT
// @homepageURL   https://github.com/bartopanzer/twitch-not-today-hela
// @supportURL    https://github.com/bartopanzer/twitch-not-today-hela/issues
// @description  Not even Hela can ban you. Read-only Twitch chat viewer with ban detection, 7TV emotes and an anonymous player.
// @match        https://www.twitch.tv/*
// @match        https://twitch.tv/*
// @match        https://m.twitch.tv/*
// @run-at       document-idle
// @grant        none
// @noframes
// ==/UserScript==

(() => {
'use strict';
if(window.__ASP01_BETA) return;
window.__ASP01_BETA=true;
const VER='0.3.0', CK='asp-config', KEY='asp-mode', PKEY='asp-anon-player', API='https://7tv.io/v3', MAX=300, MAX_USERS=3000;
let mode='ban';
try { const saved=localStorage.getItem(KEY); if(['ban','on','off'].includes(saved)) mode=saved; } catch(_){}
const S={channel:null,ws:null,timer:null,epoch:0,room:null,retries:0,emotes:new Map(),badges:new Map(),messages:[],users:new Map(),seq:0,active:false};
let infoOpen=false;let anon=true,hasCfg=false;try{anon=localStorage.getItem(PKEY)!=='0';hasCfg=localStorage.getItem(PKEY)!==null;const c=JSON.parse(localStorage.getItem(CK)||'null');if(c){hasCfg=true;if(['ban','on','off'].includes(c.mode))mode=c.mode;if(typeof c.anon==='boolean')anon=c.anon;}}catch(_){}
const ANON_OK=(()=>{try{return 'credentialless' in HTMLIFrameElement.prototype;}catch(_){return false;}})();
if(!ANON_OK&&!hasCfg)anon=false;
const FEEDBACK_URL='https://greasyfork.org/it/users/754645-bartopanzer';// replace with the Greasy Fork script page once published
const GITHUB_URL='https://github.com/bartopanzer/twitch-not-today-hela/issues';
const LANG=(navigator.language||'en').slice(0,2).toLowerCase();
const EN={support:'Support me by rating the script',report:'To report a problem, press Copy and send it with your report.',stActive:'Status: reader active',stNotice:'Status: ban/block detected',stOrig:'Status: original chat',info:'Info',copy:'Copy',copied:'Copied',failed:'Copy failed',reset:'Reset settings'};
const I18N={it:{support:'Supportami votando lo script',report:'Per segnalare un problema premi Copy e invialo con la segnalazione.',stActive:'Stato: lettore attivo',stNotice:'Stato: ban/blocco rilevato',stOrig:'Stato: chat originale',copied:'Copiato',failed:'Copia non riuscita',reset:'Ripristina impostazioni'},es:{support:'Apóyame valorando el script',report:'Para informar de un problema pulsa Copy y envíalo con tu informe.',stActive:'Estado: lector activo',stNotice:'Estado: ban/bloqueo detectado',stOrig:'Estado: chat original',copied:'Copiado',failed:'Error al copiar',reset:'Restablecer ajustes'},fr:{support:'Soutenez-moi en notant le script',report:'Pour signaler un problème, appuyez sur Copy et envoyez-le avec votre signalement.',stActive:'État : lecteur actif',stNotice:'État : ban/blocage détecté',stOrig:'État : chat d\u2019origine',copied:'Copié',failed:'Échec de la copie',reset:'Réinitialiser'},de:{support:'Unterstütze mich mit einer Bewertung des Skripts',report:'Um ein Problem zu melden, drücke Copy und sende es mit deiner Meldung.',stActive:'Status: Reader aktiv',stNotice:'Status: Ban/Sperre erkannt',stOrig:'Status: Original-Chat',copied:'Kopiert',failed:'Kopieren fehlgeschlagen',reset:'Einstellungen zurücksetzen'},pt:{support:'Apoia-me avaliando o script',report:'Para reportar um problema, prime Copy e envia-o com o teu relatório.',stActive:'Estado: leitor ativo',stNotice:'Estado: ban/bloqueio detetado',stOrig:'Estado: chat original',copied:'Copiado',failed:'Falha ao copiar',reset:'Repor definições'}};
const t=k=>(I18N[LANG]&&I18N[LANG][k])||EN[k]||k;
function saveCfg(){try{localStorage.setItem(CK,JSON.stringify({mode,anon}));}catch(_){}}
const missing=new Set(),warned=new Set();
function q(name,list,root=document){for(const sel of list){const n=root.querySelector(sel);if(n){missing.delete(name);return n;}}missing.add(name);if(!warned.has(name)){warned.add(name);console.warn('[ASP] selector not found: '+name);}return null;}
let banSource='none',noInputSince=0;
let native=null,host=null,oldPosition='',pending=false,buffer='',lastURL=location.href,detected=false,blocked=false,usersOpen=false,usersTimer=0;
const E=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const style=E('style');
style.textContent=`
#asp-button{all:unset;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;width:30px;height:28px;border-radius:5px;margin:0 3px;box-sizing:border-box;position:relative;left:-5px;top:5px}
#asp-button.float{left:auto;position:fixed;top:64px;right:24px;z-index:2147483646;width:44px;height:42px;border-radius:10px;background:#18181bf0;border:1px solid #79dbff80;box-shadow:0 4px 18px #000a}
#asp-head #asp-button{margin:0;left:0;top:0}
#asp-button:hover{background:#ffffff24}#asp-button:focus-visible{outline:2px solid #8cdbff}#asp-button svg{width:23px;height:23px}
#asp-button .metal{fill:#8f9aa8;stroke:#d3dce6}#asp-button .grip{fill:#c98a42}#asp-button .bolt{opacity:0}
#asp-button.active{box-shadow:inset 0 0 0 1px #79dbff;background:#62d4ff16}#asp-button.float.active{background:#18181bf0;box-shadow:0 0 0 1px #79dbff,0 4px 18px #000a}#asp-button.active .metal{fill:#7d8896;stroke:#e6eef6}#asp-button.active .grip{fill:#d99a4e}#asp-button.active .bolt{opacity:1;fill:#fff34c;stroke:#62e1ff;stroke-width:1.8;paint-order:stroke fill;filter:drop-shadow(0 0 2px #72eaff)}
.asp-hide{display:none!important}#asp-panel{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;min-height:0;background:#18181b;color:#efeff1;font:14px/1.5 Inter,Arial,sans-serif}#asp-panel.tail{bottom:150px}
#asp-head{position:relative;display:flex;justify-content:center;align-items:center;gap:8px;min-height:44px;border-top:1px solid #ffffff20;background:#202024;flex-shrink:0;color:#b5eaff;font-size:12px;font-weight:800;letter-spacing:.7px}#asp-head>svg{width:26px;height:30px}
#asp-users-btn{all:unset;cursor:pointer;position:absolute;right:8px;top:50%;transform:translateY(-50%);padding:3px 8px;border:1px solid #ffffff35;border-radius:12px;font-size:12px;color:#efeff1;letter-spacing:0}#asp-users-btn:hover,#asp-users-btn.on{background:#71d7ff22;border-color:#79dbff}#asp-users-btn:focus-visible{outline:2px solid #8cdbff}
#asp-list,#asp-users{overflow-y:auto;flex:1;min-height:0;scrollbar-width:thin;overscroll-behavior:contain}#asp-users{display:none}#asp-panel.users #asp-list{display:none}#asp-panel.users #asp-users{display:block}
#asp-users .u{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 10px}#asp-users .u:nth-child(even){background:#25252b}#asp-users .u small{color:#aaaab6;white-space:nowrap}#asp-users .empty{padding:12px;color:#aaaab6;font-size:12px}#asp-users .note{padding:6px 10px;color:#aaaab6;font-size:11px;border-bottom:1px solid #ffffff12}
#asp-panel .msg{padding:5px 10px;overflow-wrap:anywhere;background:#18181b}#asp-panel .alt{background:#25252b}#asp-panel .name{all:unset;cursor:pointer;font-weight:700}#asp-panel .name:hover{text-decoration:underline}#asp-panel a{color:#83d7ff;text-decoration:underline}#asp-panel .sys{padding:5px 10px;color:#aaaab6;font-size:12px}#asp-panel .deleted{font-style:italic;color:#aaaab6}
#asp-panel .emote{height:28px;max-width:140px;object-fit:contain;vertical-align:middle;cursor:zoom-in}#asp-panel .stack{display:inline-grid;align-items:center;justify-items:center;vertical-align:middle;min-height:28px}#asp-panel .stack img{grid-area:1/1}#asp-panel .badge{width:18px;height:18px;object-fit:contain;vertical-align:-3px;margin-right:4px}#asp-panel .badge-label{font-size:9px;border:1px solid #ffffff35;border-radius:3px;padding:0 3px;margin-right:4px}
.asp-popup{position:fixed;z-index:2147483647;background:#18181bf8;color:#efeff1;border:1px solid #586675;border-radius:8px;box-shadow:0 8px 30px #0009;padding:12px;font:13px/1.5 Arial,sans-serif;box-sizing:border-box}.asp-popup[hidden]{display:none!important}#asp-menu{width:235px}#asp-menu button{display:block;width:100%;text-align:left;padding:9px;border:0;border-radius:4px;background:transparent;color:inherit;cursor:pointer}#asp-menu button:hover{background:#ffffff15}#asp-menu .chosen{color:#a7e8ff;background:#71d7ff14}#asp-menu small{display:block;color:#abb3bf;margin-top:8px}#asp-preview{width:200px;text-align:center;pointer-events:none}#asp-preview img{width:100%;height:110px;object-fit:contain}#asp-card{width:300px;max-height:65vh;overflow:auto}#asp-card a{color:#8bd8ff}#asp-card h3{margin:0 0 8px}#asp-card p{overflow-wrap:anywhere;margin:6px 0}#asp-card small{color:#aeb4bf}
#asp-anon{position:absolute;inset:0;z-index:5;width:100%;height:100%;border:0;background:#000}
#asp-menu.asgard{width:280px;background-color:#12100f;background-size:cover;background-position:center;border:1px solid #b8923f;color:#efe6d2;padding:10px}
#asp-menu .hd{display:flex;align-items:center;gap:8px;padding-bottom:8px;margin-bottom:8px;border-bottom:1px solid #b8923f66;font-weight:700;letter-spacing:.5px;color:#e0b94f}
#asp-menu .row{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;box-sizing:border-box;margin:0 0 4px;padding:6px 8px;background:#000000aa;border-radius:5px;color:#efe6d2;font-size:13px;text-align:left}#asp-menu .row:hover{background:#000000dd}#asp-menu .row.sel{color:#e0b94f}#asp-menu .row.dis{opacity:.45;cursor:not-allowed}
#asp-menu .lbl{display:flex;align-items:center;gap:6px}
#asp-menu .sw{width:34px;height:18px;border-radius:9px;background:#3a3630;position:relative;flex-shrink:0}#asp-menu .sw i{position:absolute;left:2px;top:2px;width:14px;height:14px;border-radius:50%;background:#8a8472;transition:left .15s}#asp-menu .sw.on{background:#e0b94f}#asp-menu .sw.on i{left:18px;background:#12100f}
#asp-menu .note{margin:10px 0 6px;font-size:12px;text-align:center;color:#efe6d2;text-shadow:0 0 4px #000}#asp-menu .tiny{margin:0 0 6px;font-size:11px;color:#d8d0bc;text-shadow:0 0 4px #000}
#asp-menu .links{display:flex;gap:6px;margin-bottom:8px}#asp-menu .links a{flex:1;text-align:center;padding:5px;border:1px solid #b8923f;border-radius:5px;color:#e0b94f;text-decoration:none;font-size:12px;background:#000000aa}#asp-menu .links a:hover{background:#000000dd}
#asp-menu details{border-top:1px solid #b8923f66;padding-top:4px;font-size:12px;text-shadow:0 0 4px #000}#asp-menu summary{cursor:pointer}#asp-menu pre{white-space:pre-wrap;font:10px/1.4 monospace;margin:4px 0;color:#d8d0bc}
#asp-menu .mini{display:inline-block;width:auto;border:1px solid #b8923f88;border-radius:5px;padding:2px 8px;margin-right:6px;font-size:11px;background:#000000aa;color:#efe6d2}
#asp-menu .pic{display:block;width:150px;height:56px;margin:6px auto 2px;border-radius:6px;border:1px solid #b8923f;overflow:hidden}
@keyframes asp-bolt{0%,100%{opacity:.15}10%{opacity:1}20%{opacity:.3}30%{opacity:.9}55%{opacity:.1}}
@media (prefers-reduced-motion:no-preference){#asp-menu .pic .b1{animation:asp-bolt 1.8s linear infinite}#asp-menu .pic .b2{animation:asp-bolt 1.8s linear .6s infinite}#asp-menu .pic .b3{animation:asp-bolt 1.8s linear 1.1s infinite}}
@keyframes asp-flash{0%{filter:drop-shadow(0 0 0 #fff)}8%{filter:drop-shadow(0 0 10px #fff) drop-shadow(0 0 20px #6fdcff)}100%{filter:drop-shadow(0 0 2px #6fdcff) drop-shadow(0 0 5px #3aa8ff)}}
@keyframes asp-pulse{0%,100%{filter:drop-shadow(0 0 2px #6fdcff) drop-shadow(0 0 5px #3aa8ff)}50%{filter:drop-shadow(0 0 4px #aef0ff) drop-shadow(0 0 11px #4fc3ff)}}
@media (prefers-reduced-motion:no-preference){#asp-menu .glow{animation:asp-flash .6s ease-out 1,asp-pulse 2.2s ease-in-out .6s infinite}}
#asp-menu .glow{filter:drop-shadow(0 0 3px #6fdcff)}
`;
document.head.append(style);
const panel=E('section');panel.id='asp-panel';panel.setAttribute('aria-label','Read-only public chat');
const head=E('div');head.id='asp-head';
head.innerHTML='<svg viewBox="0 0 32 36" aria-hidden="true"><path d="M7 16L3 35h24l-5-19" fill="#b8353e"/><circle cx="16" cy="9" r="6" fill="#efc59a"/><path d="M9 8V4l7-3 7 3v4" fill="#bfcbd8"/><path d="M10 16h12v16H10z" fill="#64778d"/><path d="M22 19l6-7" stroke="#efc59a" stroke-width="4"/><path d="M27 8v12" stroke="#88582d" stroke-width="3"/><rect x="22" y="5" width="10" height="6" rx="1" fill="#8c98a5"/></svg><span>⚡ NOT TODAY, HELA</span>';
const usersBtn=E('button','','👥 0');usersBtn.id='asp-users-btn';usersBtn.type='button';usersBtn.title='Chatters seen in this session';usersBtn.setAttribute('aria-pressed','false');
head.append(usersBtn);
const list=E('div');list.id='asp-list';list.setAttribute('role','log');list.setAttribute('aria-live','off');
const usersView=E('div');usersView.id='asp-users';
panel.append(list,usersView,head);
const button=E('button');button.id='asp-button';button.type='button';button.setAttribute('aria-haspopup','menu');
button.innerHTML='<svg viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(35 20 20)"><rect class="grip" x="17" y="15" width="6" height="22" rx="2"/><path d="M18 21h4M18 26h4M18 31h4" stroke="#7a4a1e" stroke-width="1.8"/><path class="metal" d="M7 3h26l3 3v10l-3 3H7l-3-3V6z"/><path d="M9 6h22" stroke="#fff" opacity=".4"/></g><path class="bolt" d="M33 1l-8 12h6l-6 12L38 9h-7z"/></svg>';
const menu=E('div','asp-popup');menu.id='asp-menu';menu.hidden=true;menu.setAttribute('role','menu');
const card=E('div','asp-popup');card.id='asp-card';card.hidden=true;card.setAttribute('role','dialog');card.setAttribute('aria-label','Local user card');
const preview=E('div','asp-popup');preview.id='asp-preview';preview.hidden=true;
document.body.append(menu,card,preview);
function place(node,x,y){node.hidden=false;const r=node.getBoundingClientRect();node.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+'px';node.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+'px';}
const YGG='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 470" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="#6b4426" stroke-linecap="round" opacity=".55"><path d="M150 470C150 400 146 340 150 280C154 220 148 170 150 120" stroke-width="16"/><path d="M150 300C110 280 80 250 50 200" stroke-width="7"/><path d="M150 300C190 280 222 250 252 200" stroke-width="7"/><path d="M150 220C120 200 100 170 85 130" stroke-width="5"/><path d="M150 220C180 200 200 170 215 130" stroke-width="5"/><path d="M150 150C140 120 130 95 120 70" stroke-width="4"/><path d="M150 150C160 120 170 95 180 70" stroke-width="4"/><path d="M150 440C110 445 70 455 30 470" stroke-width="7"/><path d="M150 440C190 445 230 455 270 470" stroke-width="7"/></g><g fill="#b3282d" opacity=".5"><circle cx="50" cy="195" r="16"/><circle cx="32" cy="215" r="12"/><circle cx="252" cy="195" r="16"/><circle cx="270" cy="215" r="12"/><circle cx="85" cy="125" r="17"/><circle cx="62" cy="145" r="12"/><circle cx="215" cy="125" r="17"/><circle cx="238" cy="145" r="12"/><circle cx="120" cy="65" r="17"/><circle cx="180" cy="65" r="17"/><circle cx="150" cy="95" r="18"/><circle cx="150" cy="55" r="14"/></g></svg>';
const ICON_THOR='<svg viewBox="0 0 40 40" width="28" height="28" aria-hidden="true"><path d="M13 16C9 12 7 7 8 3c4 2 7 6 8 12z" fill="#cfd6df" stroke="#8f9aa8" stroke-width=".8"/><path d="M27 16c4-4 6-9 5-13-4 2-7 6-8 12z" fill="#cfd6df" stroke="#8f9aa8" stroke-width=".8"/><path d="M12 18c0-6 3.5-9 8-9s8 3 8 9v4H12z" fill="#aab4c2" stroke="#e9eef4" stroke-width="1"/><path d="M20 9v13" stroke="#6b7684" stroke-width="1.5"/><path d="M13 21h14v7c0 3-3 6-7 6s-7-3-7-6z" fill="#e0b94f"/><path d="M22 22l-3 5h3l-2 6" fill="none" stroke="#6fdcff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>';
const ICON_BOLT='<svg viewBox="0 0 16 20" width="14" height="16" aria-hidden="true"><path d="M10 1L3 11h4l-2 8 8-11H9z" fill="#aef0ff" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/></svg>';
const ICON_AXE='<svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><path d="M5 28L20 13" stroke="#b5763a" stroke-width="3.4" stroke-linecap="round"/><path d="M13 9L21 3l8 3 2 8-5 8-3-6 3-4-4-2-5 3z" fill="#aab6c4" stroke="#e6eef6" stroke-width="1" stroke-linejoin="round"/><path d="M22 5l-3 6 5-1-3 7" fill="none" stroke="#7fe3ff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
const ICON_ANON='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="8" r="5" fill="#0b0b0f" stroke="#efe6d2" stroke-width=".8"/><path d="M3 23c0-6 4-9 9-9s9 3 9 9z" fill="#0b0b0f" stroke="#efe6d2" stroke-width=".8"/><path d="M10.2 6.5c0-2.2 3.6-2.2 3.6 0 0 1.5-1.8 1.5-1.8 3" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/><circle cx="12" cy="11.5" r="0.7" fill="#fff"/></svg>';
const BANNER=(hammer)=>'<svg viewBox="0 0 150 56" width="150" height="56" aria-hidden="true"><rect width="150" height="56" rx="6" fill="#0c0d14"/><g class="b1" fill="none" stroke="#aef0ff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M30 0l-9 20h10l-8 18 14-22H27l7-16"/></g><g class="b2" fill="none" stroke="#6fdcff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M122 0l-8 17h9l-7 16 12-19h-9l6-14"/></g><g class="b3" fill="none" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"><path d="M75 4l-4 14h7l-3 12"/></g>'+(hammer?'<g transform="translate(58 22)"><rect x="2" y="2" width="30" height="14" rx="2" fill="#8f9aa8" stroke="#d3dce6"/><rect x="14" y="16" width="6" height="16" rx="1.5" fill="#c98a42"/></g>':'<g transform="translate(52 20)"><path d="M3 30L28 6" stroke="#b5763a" stroke-width="4" stroke-linecap="round"/><path d="M22 4L34 0l12 4 3 12-8 11-4-9 4-6-6-3-8 4z" fill="#aab6c4" stroke="#e6eef6" stroke-width="1"/></g>')+'</svg>';
menu.classList.add('asgard');menu.style.backgroundImage='url("data:image/svg+xml,'+encodeURIComponent(YGG)+'")';
let menuSig='',menuPre=null;
function svgNode(html){const d=E('span');d.innerHTML=html;d.style.display='inline-flex';return d;}
function refreshMenu(force){
const sig=[mode,anon,S.active,detected,blocked,infoOpen].join('|');
if(!force&&sig===menuSig){if(menuPre)menuPre.textContent=diag();return;}
menuSig=sig;menuContent();anchorMenu();}
function setMode(m){mode=m;saveCfg();sync();}
function menuContent(){menu.replaceChildren();menuPre=null;
const hd=E('div','hd');hd.append(svgNode(ICON_THOR),E('span','','NOT TODAY, HELA!'));menu.append(hd);
const row=(cls,role,checked,onclick)=>{const b=E('button','row '+cls);b.type='button';b.setAttribute('role',role);b.setAttribute('aria-checked',String(checked));b.onclick=onclick;return b;};
const sw=on=>{const w=E('span','sw'+(on?' on':''));w.append(E('i'));return w;};
// Only Ban Mode (switch)
const banOn=mode==='ban';
const rb=row(banOn?'sel':'','switch',banOn,()=>setMode(banOn?'off':'ban'));
const lb=E('span','lbl');const bi=svgNode(ICON_BOLT);if(banOn)bi.classList.add('glow');lb.append(bi,document.createTextNode('Only Ban Mode'));rb.append(lb,sw(banOn));menu.append(rb);
// Full Active (select)
const fullOn=mode==='on';
const rf=row(fullOn?'sel':'','menuitemradio',fullOn,()=>setMode('on'));
const lf=E('span','lbl');const ai=svgNode(ICON_AXE);if(fullOn)ai.classList.add('glow');lf.append(document.createTextNode((fullOn?'● ':'○ ')+'Full Active'),ai);rf.append(lf);menu.append(rf);
// Off (select)
const offOn=mode==='off';
const ro=row(offOn?'sel':'','menuitemradio',offOn,()=>setMode('off'));ro.append(E('span','lbl',(offOn?'● ':'○ ')+'Off'));menu.append(ro);
// Anonymous Player (switch, only effective in Only Ban Mode / Full Active)
const anonEff=anon&&mode!=='off';
const rp=row((anonEff?'sel':'')+(mode==='off'?' dis':''),'switch',anonEff,()=>{if(mode==='off')return;anon=!anon;saveCfg();sync();});
if(mode==='off')rp.setAttribute('aria-disabled','true');
const lp=E('span','lbl');lp.append(svgNode(ICON_ANON),document.createTextNode('Anonymous Player'+(ANON_OK?'':' (experimental)')));rp.append(lp,sw(anonEff));menu.append(rp);
// Own animated lightning banner: Full Active, or Only Ban Mode when ban/block was detected automatically
const pic=fullOn?BANNER(false):(banOn&&(detected||blocked))?BANNER(true):null;
if(pic){const im=E('div','pic');im.innerHTML=pic;menu.append(im);}
menu.append(E('div','note',t('support')));
const links=E('div','links');for(const [name,url] of [['Greasy Fork',FEEDBACK_URL],['GitHub',GITHUB_URL]]){const a=E('a','',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a);}
menu.append(links,E('div','tiny',t('report')));
const det=E('details');det.open=infoOpen;det.addEventListener('toggle',()=>{infoOpen=det.open;menuSig=[mode,anon,S.active,detected,blocked,infoOpen].join('|');anchorMenu();});
det.append(E('summary','',t('info')));menuPre=E('pre','',diag());det.append(menuPre);
const cp=E('button','mini',t('copy'));cp.type='button';cp.onclick=()=>{try{navigator.clipboard.writeText(diag());cp.textContent=t('copied');}catch(_){cp.textContent=t('failed');}};
const rs=E('button','mini',t('reset'));rs.type='button';rs.onclick=()=>{mode='ban';anon=true;try{localStorage.removeItem(CK);localStorage.removeItem(KEY);localStorage.removeItem(PKEY);}catch(_){}sync();};
det.append(cp,rs);menu.append(det);}
function diag(){return ['Version: '+VER,'Mode: '+mode,'Anonymous player: '+(anon?'on':'off')+' ('+(ANON_OK?'credentialless':'sandbox, experimental')+')','Channel: '+(channel()||'-'),'Reader active: '+S.active,'Ban detected: '+(detected?'yes ('+banSource+')':'no'),'Block notice: '+(blocked?'yes':'no'),'Chat connected: '+(S.ws&&S.ws.readyState===1?'yes':'no'),'Messages: '+S.messages.length,'Missing selectors: '+([...missing].join(', ')||'none'),'Browser: '+navigator.userAgent.replace(/^Mozilla\/5.0 /,'').slice(0,90)].join('\n');}
function anchorMenu(){if(menu.hidden)return;const r=button.getBoundingClientRect(),h=menu.getBoundingClientRect().height;place(menu,r.right-280,r.top-h-8);}
button.onclick=e=>{e.preventDefault();e.stopPropagation();if(!menu.hidden){menu.hidden=true;return;}infoOpen=false;menu.hidden=false;refreshMenu(true);};
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!button.contains(e.target))menu.hidden=true;if(!card.contains(e.target)&&!e.target.closest?.('#asp-panel .name'))card.hidden=true;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.hidden=true;card.hidden=true;preview.hidden=true;}});
function channel(){const p=location.pathname.split('/').filter(Boolean);return p.length===1&&/^[a-z0-9_]{2,25}$/i.test(p[0])&&!new Set(['directory','settings','subscriptions','downloads','search','friends','wallet','drops','inventory','turbo','jobs','store','dashboard','payments','videos']).has(p[0].toLowerCase())?p[0].toLowerCase():null;}
// Heuristic detection on Twitch interface text only, never on received chat messages.
// Keep these patterns multilingual, regardless of the script's interface language.
const banPatterns=[
/you (?:are|have been|were) (?:permanently )?banned (?:from|in)/i,
/(?:request (?:an? )?unban|unban request|unban appeal)/i,
/your (?:account|chatting privileges).{0,65}(?:suspended|suspension)/i,
/(?:sei stat[oa]|sei) bannat[oa]|richiest[ae] di (?:riammissione|sban)|richiedi (?:lo sban|la riammissione)|ricorso.{0,35}(?:ban|rifiutat|respint)|sospensione (?:della|dalla) chat/i,
/(?:vous (?:êtes|avez été) banni|demande de débannissement|demander.{0,15}débannissement|compte.{0,30}suspendu)/i,
/(?:du wurdest.{0,20}gebannt|du bist.{0,20}gesperrt|entbannungsantrag|entsperrungsantrag|chat.sperre)/i,
/(?:has sido (?:baneado|vetado|expulsado)|estás (?:baneado|vetado)|solicitud de (?:desbaneo|readmisión)|solicitar.{0,20}(?:desbaneo|readmisión))/i,
/(?:você foi banid|pedido de desbanimento|solicitar desbanimento|conta.{0,25}suspensa)/i,
/(?:вы заблокированы|вас заблокировали|заявк.{0,15}разблокиров)/i,
/(?:チャットから追放|BAN解除申請|禁止解除をリクエスト|차단 해제 요청|채팅에서 차단|解除封禁申请|申請解除封禁)/i
];
// Player-area notices: blocked by the streamer, or banned from watching the channel.
const blockPatterns=[
/you are blocked from viewing this stream/i,
/can.?t (?:watch|view) this (?:stream|streaming).{0,60}blocked/i,
/banned.{0,80}can.?t watch.{0,60}(?:until a moderator|this channel)/i,
/can.?t watch (?:streams?|streaming) (?:from|of|on) this channel/i,
/non puoi guardare.{0,80}(?:bloccat|streaming di questo canale)/i,
/bloccato dall.utente/i,
/sei stato bannato.{0,200}non puoi guardare/i,
/non puoi guardare gli streaming di questo canale/i,
/vous ne pouvez pas regarder.{0,100}(?:bloqu|banni)/i,
/(?:du kannst|sie können).{0,60}nicht.{0,100}(?:blockiert|gesperrt|gebannt)/i,
/no puedes (?:ver|mirar).{0,100}(?:bloque|baneado|vetado)/i,
/(?:você não pode|voce nao pode) assistir.{0,100}(?:bloquead|banid)/i,
/вы не можете (?:смотреть|просматривать).{0,100}(?:заблок|блокир)/i,
/(?:視聴|見る).{0,50}できません.{0,50}(?:ブロック|BAN|禁止)|(?:ブロック|BAN|禁止).{0,50}(?:視聴|見る).{0,30}できません/i,
/(?:시청|볼).{0,20}수 없.{0,60}(?:차단|밴)|(?:차단|밴).{0,60}(?:시청|볼).{0,20}수 없/i,
/(?:无法|不能|無法).{0,10}(?:观看|觀看).{0,60}(?:屏蔽|拉黑|封禁|封鎖|封锁)|(?:屏蔽|拉黑|封禁|封鎖|封锁).{0,60}(?:无法|不能|無法).{0,10}(?:观看|觀看)/i
];
const timeoutPattern=/\btimeout\b|temporarily timed out|temporaneamente esclus|zeitüberschreitung|exclu temporairement/i;
function detectBan(){const root=document.querySelector('.chat-shell')||document.querySelector('.chat-room');if(!root)return false;
const selectors=['[data-a-target="chat-input"]','[data-a-target*="banned"]','[data-test-selector*="banned"]','[data-a-target*="unban"]','[data-test-selector*="unban"]','.chat-input','[role="alert"]'];
for(const selector of selectors){for(const node of root.querySelectorAll(selector)){if(panel.contains(node)||node.closest('.chat-line__message,.chat-scrollable-area__message-container,#asp-panel'))continue;
const t=(node.textContent+' '+(node.getAttribute('placeholder')||'')+' '+(node.getAttribute('aria-label')||'')).replace(/\s+/g,' ').slice(0,4000);
if(t&&!timeoutPattern.test(t)&&banPatterns.some(re=>re.test(t))){banSource='text';return true;}}}
const loggedIn=!!document.querySelector('[data-a-target="user-menu-toggle"]'),box=root.querySelector('.chat-input'),inp=root.querySelector('[data-a-target="chat-input"]');
const editable=!!(inp&&inp.getAttribute('contenteditable')!=='false'&&!inp.disabled&&!inp.readOnly);
if(loggedIn&&box&&!editable&&!panel.contains(box)){if(!noInputSince)noInputSince=Date.now();if(Date.now()-noInputSince>5000){banSource='structure';return true;}}else noInputSince=0;
banSource='none';return false;}
function detectBlocked(){const root=document.querySelector('main')||document.body;
for(const n of root.querySelectorAll('div,span,p,h1,h2,h3,h4')){if(n.firstElementChild)continue;
if(n.closest('.chat-shell,.chat-room,#asp-panel,.asp-popup,.chat-line__message'))continue;
const t=(n.textContent||'').replace(/\s+/g,' ').trim();if(t.length<15||t.length>600)continue;
if(blockPatterns.some(re=>re.test(t)))return true;}
return false;}
function target(){for(const sel of ['.chat-shell [data-a-target="chat-scroller"]','.chat-room [data-a-target="chat-scroller"]','.chat-shell .chat-scrollable-area__message-container','.chat-room .chat-scrollable-area__message-container']){const n=document.querySelector(sel);if(n&&!panel.contains(n))return n;}return null;}
function restore(){native?.classList.remove('asp-hide');panel.remove();panel.classList.remove('tail');preview.hidden=true;if(host)host.style.position=oldPosition;native=null;host=null;}
function mount(){const n=target();
if(!n){const fallback=document.querySelector('.chat-room__content')||document.querySelector('.chat-shell');if(!fallback)return false;
if(host!==fallback||panel.parentElement!==fallback){restore();host=fallback;oldPosition=fallback.style.position;if(getComputedStyle(fallback).position==='static')fallback.style.position='relative';fallback.append(panel);}
panel.classList.add('tail');return true;}
if(!n.parentElement)return false;panel.classList.remove('tail');
if(native!==n||host!==n.parentElement){restore();native=n;host=n.parentElement;oldPosition=host.style.position;if(getComputedStyle(host).position==='static')host.style.position='relative';host.append(panel);}native.classList.add('asp-hide');return true;}
function parse(line){let r=line;const o={tags:{},prefix:'',command:'',text:''};if(r[0]==='@'){const i=r.indexOf(' ');for(const pair of r.slice(1,i).split(';')){const k=pair.indexOf('=');o.tags[k<0?pair:pair.slice(0,k)]=(k<0?'':pair.slice(k+1)).replace(/\\([snr:\\])/g,(_,c)=>({s:' ',n:'\n',r:'\r',':':';','\\':'\\'})[c]);}r=r.slice(i+1);}if(r[0]===':'){const i=r.indexOf(' ');o.prefix=r.slice(1,i);r=r.slice(i+1);}const j=r.indexOf(' :');if(j>=0){o.text=r.slice(j+2);r=r.slice(0,j);}o.command=r.split(' ')[0];return o;}
function sticky(){return list.scrollHeight-list.scrollTop-list.clientHeight<80;}
function append(n){const bottom=sticky();list.append(n);while(list.children.length>MAX)list.firstElementChild.remove();if(bottom)list.scrollTop=list.scrollHeight;}
function notice(t){append(E('div','sys',t));}
function img(url,name,provider,large){const n=E('img','emote');n.src=url;n.alt=name;n.dataset.provider=provider;n.dataset.preview=large||url;n.decoding='async';n.onerror=()=>n.replaceWith(document.createTextNode(name));return n;}
function linkify(dest,t){const re=/(?:https?:\/\/|www\.)[^\s<>"\x00-\x1f]+/gi;let at=0;for(const m of t.matchAll(re)){dest.append(document.createTextNode(t.slice(at,m.index)));let shown=m[0],suffix='';while(/[.,!?;:]$/.test(shown)){suffix=shown.slice(-1)+suffix;shown=shown.slice(0,-1);}try{const u=new URL(/^www\./i.test(shown)?'https://'+shown:shown);if(!['http:','https:'].includes(u.protocol))throw Error();const a=E('a','',shown);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';dest.append(a);}catch(_){dest.append(document.createTextNode(shown));}dest.append(document.createTextNode(suffix));at=m.index+m[0].length;}dest.append(document.createTextNode(t.slice(at)));}
function seven(dest,text){let stack=null;for(const t of text.split(/(\s+)/)){if(!t)continue;if(/^\s+$/.test(t)){dest.append(document.createTextNode(t));continue;}const em=S.emotes.get(t);if(!em){linkify(dest,t);stack=null;continue;}const n=img(em.url,t,'7TV',em.preview);if(em.zero&&stack)stack.append(n);else{stack=E('span','stack');stack.append(n);dest.append(stack);}}}
function body(m){m.body.replaceChildren();m.body.classList.toggle('deleted',m.deleted);if(m.deleted){m.body.textContent='[message deleted by moderation]';return;}const chars=Array.from(m.text),ranges=[];for(const g of (m.tags.emotes||'').split('/')){const [id,p]=g.split(':');if(!p)continue;for(const v of p.split(',')){const [a,b]=v.split('-').map(Number);if(Number.isInteger(a)&&Number.isInteger(b))ranges.push({id,a,b});}}ranges.sort((a,b)=>a.a-b.a);let i=0;for(const x of ranges){if(x.a<i||x.b>=chars.length)continue;seven(m.body,chars.slice(i,x.a).join(''));const base='https://static-cdn.jtvnw.net/emoticons/v2/'+encodeURIComponent(x.id)+'/default/dark/';m.body.append(img(base+'2.0',chars.slice(x.a,x.b+1).join(''),'Twitch',base+'3.0'));i=x.b+1;}seven(m.body,chars.slice(i).join(''));}
function badgeFallback(key){return E('span','badge-label',({moderator:'MOD',broadcaster:'LIVE',subscriber:'SUB',vip:'VIP',premium:'PRIME',founder:'FOUND'})[key]||key.toUpperCase());}
function badges(m){m.badges.replaceChildren();for(const value of (m.tags.badges||'').split(',')){if(!value)continue;const [key]=value.split('/'),b=S.badges.get(value);if(!b){const f=badgeFallback(key);f.title=value;m.badges.append(f);continue;}const n=E('img','badge');n.src=b.url;n.alt='';n.title=b.title||value;n.onerror=()=>n.replaceWith(badgeFallback(key));m.badges.append(n);}}
function userCard(m,event){card.replaceChildren();const h=E('h3','',m.tags['display-name']||m.login),a=E('a','','Open Twitch profile');a.href='https://www.twitch.tv/'+encodeURIComponent(m.login);a.target='_blank';a.rel='noopener noreferrer';card.append(h,a,E('p','', 'Badges: '+((m.tags.badges||'').replaceAll(',',', ')||'none received')),E('small','','Messages received during this session, not a complete chat history.'));const entries=S.messages.filter(x=>x.login===m.login).slice(-20);for(const x of entries)card.append(E('p','',x.deleted?'[message deleted]':x.text));place(card,event.clientX-300,event.clientY+12);}
function trackUser(m){let u=S.users.get(m.login);if(!u){if(S.users.size>=MAX_USERS){const oldest=[...S.users.entries()].sort((a,b)=>a[1].last-b[1].last)[0];if(oldest)S.users.delete(oldest[0]);}u={login:m.login,count:0,last:0,tags:m.tags};S.users.set(m.login,u);}u.count++;u.last=Date.now();u.tags=m.tags;usersBtn.textContent='👥 '+S.users.size;if(usersOpen)scheduleUsers();}
function scheduleUsers(){if(usersTimer)return;usersTimer=setTimeout(()=>{usersTimer=0;renderUsers();},800);}
function renderUsers(){usersView.replaceChildren();usersView.append(E('div','note','Chatters who wrote during this session. This is not Twitch\u2019s full viewer list.'));
const users=[...S.users.values()].sort((a,b)=>b.last-a.last);
if(!users.length){usersView.append(E('div','empty','No chatters seen yet.'));return;}
for(const u of users){const row=E('div','u'),name=E('button','name',u.tags['display-name']||u.login);name.type='button';name.style.color=/^#[a-f0-9]{6}$/i.test(u.tags.color||'')?u.tags.color:'#b88cff';name.onclick=e=>userCard({login:u.login,tags:u.tags},e);row.append(name,E('small','',u.count+(u.count===1?' msg':' msgs')));usersView.append(row);}}
function setUsersOpen(open){usersOpen=open;panel.classList.toggle('users',open);usersBtn.classList.toggle('on',open);usersBtn.setAttribute('aria-pressed',String(open));card.hidden=true;if(open)renderUsers();else list.scrollTop=list.scrollHeight;}
usersBtn.onclick=e=>{e.preventDefault();e.stopPropagation();setUsersOpen(!usersOpen);};
function message(o){let text=o.text;const action=text.startsWith('\x01ACTION ');if(action)text=text.slice(8).replace(/\x01$/,'');const m={id:o.tags.id,login:o.prefix.split('!')[0].toLowerCase(),tags:o.tags,text,deleted:false,row:E('div','msg'+(S.seq++%2?' alt':'')),body:E('span'),badges:E('span')};const name=E('button','name',o.tags['display-name']||m.login);name.type='button';name.style.color=/^#[a-f0-9]{6}$/i.test(o.tags.color||'')?o.tags.color:'#b88cff';name.onclick=e=>userCard(m,e);badges(m);body(m);if(action)m.body.style.fontStyle='italic';m.row.append(m.badges,name,document.createTextNode(action?' ':': '),m.body);S.messages.push(m);if(S.messages.length>MAX)S.messages.shift();trackUser(m);append(m.row);}
function removeMessages(predicate){for(const m of S.messages)if(predicate(m)){m.deleted=true;body(m);}}
list.addEventListener('pointerover',e=>{const n=e.target.closest?.('.emote');if(!n)return;preview.replaceChildren();const pic=E('img');pic.src=n.dataset.preview||n.src;pic.alt=n.alt;preview.append(pic,E('div','',n.alt),E('small','',n.dataset.provider));place(preview,e.clientX+15,e.clientY+15);});
list.addEventListener('pointermove',e=>{if(!preview.hidden)place(preview,e.clientX+15,e.clientY+15);});list.addEventListener('pointerout',e=>{if(e.target.closest?.('.emote'))preview.hidden=true;});list.addEventListener('scroll',()=>preview.hidden=true,{passive:true});window.addEventListener('blur',()=>preview.hidden=true);
async function json(url){const r=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('HTTP '+r.status);return r.json();}
function setEmotes(map,set){for(const entry of set?.emotes||[]){const d=entry.data;if(!entry.name||!d?.host?.url)continue;const files=d.host.files||[],small=files.find(x=>x.name==='2x.webp')||files.find(x=>x.name.endsWith('.webp')),large=files.find(x=>x.name==='4x.webp')||small;if(!small)continue;let base=d.host.url;if(base.startsWith('//'))base='https:'+base;if(!base.startsWith('https://'))continue;base=base.replace(/\/$/,'')+'/';map.set(entry.name,{url:base+small.name,preview:base+large.name,zero:!!((d.flags||0)&256)});}}
async function load7(room,epoch){const map=new Map();try{setEmotes(map,await json(API+'/emote-sets/global'));}catch(e){console.warn('[ASP] Global 7TV emotes',e);}try{const u=await json(API+'/users/twitch/'+encodeURIComponent(room));const c=u.connections?.find(x=>String(x.platform).toUpperCase()==='TWITCH'&&String(x.id)===String(room));let set=u.emote_set||c?.emote_set;const id=c?.emote_set_id||set?.id||u.emote_set_id;if(!set?.emotes&&id)set=await json(API+'/emote-sets/'+encodeURIComponent(id));setEmotes(map,set);}catch(e){console.warn('[ASP] Channel 7TV emotes',e);}if(epoch!==S.epoch||!S.active)return;if(map.size||!S.emotes.size)S.emotes=map;const bottom=sticky();for(const m of S.messages)if(m.row.isConnected)body(m);if(bottom)list.scrollTop=list.scrollHeight;}
function setBadges(map,payload){const root=payload?.data??payload?.badge_sets??payload;const add=(id,v,b)=>{const url=b.image_url_2x||b.image_url_1x||b.image_url_4x||b.image;if(typeof url==='string'&&url.startsWith('https://'))map.set(id+'/'+v,{url,title:b.title||b.description});};const sets=Array.isArray(root)?root.map(s=>[s.set_id||s.id,s]):Object.entries(root||{});for(const [id,set]of sets){if(!id||!set?.versions)continue;if(Array.isArray(set.versions)){for(const b of set.versions)add(id,b.id??b.version,b);}else for(const [v,b]of Object.entries(set.versions))add(id,v,b);}}
async function loadBadges(room,epoch){const map=new Map();for(const url of ['https://api.ivr.fi/v2/twitch/badges/global','https://api.ivr.fi/v2/twitch/badges/channel?id='+encodeURIComponent(room)]){try{setBadges(map,await json(url));}catch(e){console.warn('[ASP] Badges: optional service unavailable',e);}}if(epoch!==S.epoch||!S.active)return;if(map.size)S.badges=map;for(const m of S.messages)if(m.row.isConnected)badges(m);}
function stop(){clearTimeout(S.timer);S.timer=null;const w=S.ws;S.ws=null;if(w){w.onopen=null;w.onmessage=null;w.onclose=null;w.onerror=null;w.close();}buffer='';}
function connect(ch,retry=false){stop();if(!retry){S.channel=ch;S.room=null;S.epoch++;S.retries=0;S.messages=[];S.users=new Map();usersBtn.textContent='👥 0';S.emotes=new Map();S.badges=new Map();S.seq=0;list.replaceChildren();if(usersOpen)renderUsers();}const epoch=S.epoch,w=new WebSocket('wss://irc-ws.chat.twitch.tv:443');S.ws=w;w.onopen=()=>{if(S.ws!==w)return;w.send('CAP REQ :twitch.tv/tags twitch.tv/commands\r\n');w.send('NICK justinfan'+Math.floor(100000+Math.random()*900000)+'\r\n');w.send('JOIN #'+ch+'\r\n');};w.onmessage=e=>{if(S.ws!==w)return;buffer+=String(e.data);const lines=buffer.split('\r\n');buffer=lines.pop();for(const line of lines){if(!line)continue;const o=parse(line);switch(o.command){case 'PING':w.send('PONG :'+(o.text||'tmi.twitch.tv')+'\r\n');break;case 'ROOMSTATE':S.retries=0;if(o.tags['room-id']&&o.tags['room-id']!==S.room){S.room=o.tags['room-id'];load7(S.room,epoch);loadBadges(S.room,epoch);}break;case 'PRIVMSG':message(o);break;case 'CLEARMSG':if(o.tags['target-msg-id'])removeMessages(m=>m.id===o.tags['target-msg-id']);break;case 'CLEARCHAT':{const who=o.text.toLowerCase();removeMessages(m=>!who||m.login===who);notice(!who?'Chat cleared by moderation.':o.tags['ban-duration']?who+': timed out for '+o.tags['ban-duration']+' seconds.':who+': banned from this channel.');break;}case 'NOTICE':notice(o.text||'Twitch notice.');break;case 'RECONNECT':w.close();break;}}};w.onerror=()=>w.close();w.onclose=()=>{if(S.ws!==w||!S.active)return;S.ws=null;const delay=Math.min(30000,1500*2**Math.min(S.retries++,5));notice('Connection lost: reconnecting automatically…');S.timer=setTimeout(()=>{S.timer=null;if(S.active&&channel()===ch&&panel.isConnected)connect(ch,true);},delay);};}
// Button placement: player controls when available; when blocked/banned, left of Thor in the reader header.
function placeButton(ch,player){
const gear=ch&&q('chat gear',['[data-a-target="chat-settings"]','[data-test-selector="chat-settings"]','button[aria-label*="settings" i]:not([data-a-target="player-settings-button"])','button[aria-label*="impostazioni" i]:not([data-a-target="player-settings-button"])']);
if(gear&&gear.parentElement&&!panel.contains(gear)){button.classList.remove('float');if(button.nextElementSibling!==gear||button.parentElement!==gear.parentElement)gear.parentElement.insertBefore(button,gear);return;}
const controls=player&&(player.querySelector('.player-controls__right-control-group')||player.querySelector('[data-a-target="player-settings-button"]')?.parentElement);
if(ch&&controls){button.classList.remove('float');if(button.parentElement!==controls)controls.prepend(button);return;}
if(ch&&(blocked||detected)){
if(panel.isConnected){button.classList.remove('float');if(button.parentElement!==head||head.firstElementChild!==button)head.prepend(button);return;}
button.classList.add('float');if(button.parentElement!==document.body)document.body.append(button);return;}
button.classList.add('float');if(button.parentElement!==document.body)document.body.append(button);}
function sync(){const ch=channel(),player=q('player',['[data-a-target="video-player"]','.video-player__container','.video-player']);
detected=!!(ch&&detectBan());blocked=!!(ch&&detectBlocked());
const wanted=!!(ch&&(mode==='on'||mode==='ban'&&(detected||blocked)));
if(!wanted){S.active=false;stop();if(S.channel!==null)S.epoch++;S.channel=null;restore();}
else if(mount()){S.active=true;if(S.channel!==ch)connect(ch);else if(!S.ws&&!S.timer)connect(ch,true);}
else{S.active=false;stop();if(S.channel!==null)S.epoch++;S.channel=null;restore();}
placeButton(ch,player);syncAnon(ch,player);
button.classList.toggle('active',S.active);button.setAttribute('aria-pressed',String(S.active));button.title='Twitch Not Today, Hela! \u00b7 '+(mode==='ban'?'Ban-only mode':mode==='on'?'On':'Off')+' \u00b7 '+(S.active?'reader active':'original chat');if(!menu.hidden)refreshMenu(false);}
let anonFrame=null,anonHost=null,anonCh=null;
function removeAnon(){if(anonFrame){anonFrame.remove();anonFrame=null;}if(anonHost){anonHost.querySelectorAll('video').forEach(v=>{v.muted=false;});anonHost=null;}anonCh=null;}
function syncAnon(ch,player){
if(!anon||!ch||!player||!(mode==='on'||mode==='ban'&&(detected||blocked))){removeAnon();return;}
if(anonFrame&&anonCh===ch&&anonFrame.isConnected&&player.contains(anonFrame)){player.querySelectorAll('video').forEach(v=>{if(!v.paused)v.pause();v.muted=true;});return;}
removeAnon();
if(getComputedStyle(player).position==='static')player.style.position='relative';
const f=E('iframe');f.id='asp-anon';
if(ANON_OK){f.setAttribute('credentialless','');try{f.credentialless=true;}catch(_){}}else f.setAttribute('sandbox','allow-scripts allow-presentation allow-popups allow-popups-to-escape-sandbox');
f.allowFullscreen=true;f.allow='autoplay; fullscreen; picture-in-picture';
f.referrerPolicy='origin';
f.src='https://player.twitch.tv/?channel='+encodeURIComponent(ch)+'&parent='+encodeURIComponent(location.hostname)+'&muted=false&autoplay=true';
player.append(f);anonFrame=f;anonHost=player;anonCh=ch;}
function schedule(){if(pending)return;pending=true;setTimeout(()=>{pending=false;sync();},180);}
new MutationObserver(records=>{if(records.some(r=>!panel.contains(r.target)&&!button.contains(r.target)&&!menu.contains(r.target)&&!card.contains(r.target)&&!preview.contains(r.target)))schedule();}).observe(document.body,{childList:true,subtree:true,characterData:true});
setInterval(()=>{if(lastURL!==location.href){lastURL=location.href;card.hidden=true;menu.hidden=true;}sync();},1500);
setInterval(()=>{if(S.active&&S.room){load7(S.room,S.epoch);loadBadges(S.room,S.epoch);}},600000);
sync();
})();
