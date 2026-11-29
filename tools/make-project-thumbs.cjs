const fs = require('fs');
const path = require('path');
const out = path.join('assets', 'projects');
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const text = (x, y, s, size = 20, color = '#eae9e4', weight = 400, extra = '') =>
  `<text x="${x}" y="${y}" fill="${color}" font-family="Arial, sans-serif" font-size="${size}" font-weight="${weight}" ${extra}>${esc(s)}</text>`;
const line = (x1,y1,x2,y2,color, width=2, extra='') => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${color}" stroke-width="${width}" ${extra}/>`;
const rect = (x,y,w,h,fill,r=0,extra='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const circle = (x,y,r,fill,extra='') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
function frame(name, number, bg, accent, subtitle, content, unrevealed = false) {
  if (unrevealed) content = content.replace(/<text\b[^>]*>[^<]*<\/text>/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750" width="1200" height="750">
    <defs><linearGradient id="back" x2="1" y2="1"><stop stop-color="#dfd8cb"/><stop offset="1" stop-color="#b9afa1"/></linearGradient>
    <linearGradient id="metal" x2="0" y2="1"><stop stop-color="#555858"/><stop offset=".45" stop-color="#242729"/><stop offset="1" stop-color="#777a76"/></linearGradient></defs>
    ${rect(0,0,1200,750,'url(#back)')}
    <ellipse cx="600" cy="694" rx="515" ry="28" fill="#35332e" opacity=".25"/>
    ${rect(97,39,1006,618,'#17191b',25,'stroke="#70716f" stroke-width="3"')}
    ${circle(600,53,3,'#6e7878')}
    <svg x="113" y="65" width="974" height="574" viewBox="0 0 1200 750" preserveAspectRatio="xMidYMid slice">
    <defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".055"/></feComponentTransfer></filter>
    <linearGradient id="shade" x2="1" y2="1"><stop stop-color="${bg}"/><stop offset="1" stop-color="#151718"/></linearGradient></defs>
    ${rect(0,0,1200,750,'url(#shade)')}
    ${rect(45,44,1110,662,'none',24,'stroke="#ffffff" stroke-opacity=".15"')}
    ${unrevealed ? '' : text(78,91,'F M / SELECTED WORK',15,'#ffffff',600,'letter-spacing="3"')}
    ${unrevealed ? '' : text(1086,91,number,16,accent,600,'text-anchor="end" letter-spacing="2"')}
    ${line(78,110,1120,110,'#ffffff33',1)}
    ${content}
    ${line(78,588,1120,588,'#ffffff33',1)}
    ${unrevealed ? '' : text(78,643,name,49,'#f6f2e9',500,'letter-spacing="-1"')}
    ${unrevealed ? '' : text(1120,641,subtitle.toUpperCase(),15,accent,600,'text-anchor="end" letter-spacing="2"')}
    ${rect(0,0,1200,750,'#ffffff',0,'filter="url(#grain)" opacity=".35"')}
    </svg>
    <path d="M97 657H1103L1158 689Q1168 697 1153 701H47Q32 697 42 689Z" fill="url(#metal)"/>
    <path d="M506 657H694L676 669H524Z" fill="#838580" opacity=".75"/>
  </svg>`;
}
const thumbs = {
  'vision': frame('V.I.S.I.O.N.', '01 / 05', '#35322e', '#d9b892', 'Restoration system',
    `${text(85,159,'MEMORY, RECONSTRUCTED',16,'#d9b892',600,'letter-spacing="3"')}
     ${rect(86,185,1028,355,'#d5c8b2',12)}
     ${rect(86,185,514,355,'#928373',12)}
     <path d="M86 480 Q280 340 443 450 Q530 380 600 422 V540 H86Z" fill="#5e6357" opacity=".8"/>
     <path d="M600 422 Q800 314 1114 418 V540 H600Z" fill="#697967"/>
     ${circle(719,296,68,'#e6c6a0')}${circle(360,296,68,'#b19d86')}
     ${rect(320,346,80,103,'#786657',35)}${rect(679,346,80,103,'#726558',35)}
     ${line(600,185,600,540,'#f5eee0',3)}
     ${rect(545,350,110,28,'#f5eee0',14)}
     ${text(600,369,'BEFORE / AFTER',11,'#35322e',700,'text-anchor="middle" letter-spacing="1"')}
     ${text(110,514,'DAMAGE MAP',12,'#f4e8d7',600,'letter-spacing="2"')}
     ${text(1090,514,'RESTORED',12,'#f4e8d7',600,'text-anchor="end" letter-spacing="2"')}`),
  'aeris-pod': frame('AERIS-POD', '02 / 05', '#162b31', '#a5ddcb', 'Search / locate / signal',
    `${text(85,159,'FLOOD RESPONSE / CONCEPT VIEW',16,'#a5ddcb',600,'letter-spacing="3"')}
     ${rect(86,185,1028,355,'#163840',12)}
     <path d="M86 425 Q290 386 514 426 T1114 420 V540 H86Z" fill="#255462"/>
     <path d="M86 454 Q300 415 514 455 T1114 449 M86 494 Q300 455 514 495 T1114 489" fill="none" stroke="#6aa5a9" stroke-opacity=".45" stroke-width="3"/>
     ${circle(545,340,156,'none','stroke="#8ccfbd" stroke-opacity=".28" stroke-width="2"')}
     ${circle(545,340,113,'none','stroke="#8ccfbd" stroke-opacity=".45" stroke-width="2"')}
     ${rect(430,353,230,78,'#e3d4b6',39)}${rect(460,309,170,72,'#eae5d8',34)}
     ${rect(518,278,54,43,'#ee8663',8)}${circle(545,278,11,'#f9ba8a')}
     ${circle(891,358,19,'#efb39b')}${line(891,379,891,417,'#efb39b',12,'stroke-linecap="round"')}
     ${rect(798,242,230,72,'#d8e8df',10)}${text(816,270,'SURVIVOR DETECTED',15,'#1a3a3f',700)}
     ${text(816,295,'SIGNAL ACTIVE  •  28 m',12,'#426a6c',600)}
     ${line(875,314,891,340,'#a5ddcb',2,'stroke-dasharray="5 5"')}
     ${text(1090,516,'BUOYANCY / VISION / AIR',12,'#c4e2dc',600,'text-anchor="end" letter-spacing="2"')}`),
  'vigilant-dex': frame('Vigilant DEX', '03 / 05', '#282b2a', '#d9c58d', 'Detection / recognition',
    `${text(85,159,'LIVE VISION / FRAME 0184',16,'#d9c58d',600,'letter-spacing="3"')}
     ${rect(86,185,1028,355,'#494d48',12)}
     ${rect(86,362,1028,178,'#343938')}
     ${line(86,430,1114,430,'#9d9c87',3,'stroke-dasharray="40 35"')}
     <path d="M286 390 L343 318 Q372 291 465 289 H662 Q735 296 778 377 L820 395 V448 H278 V411Z" fill="#151b1d" stroke="#a3ada5" stroke-width="3"/>
     ${rect(365,309,225,64,'#678188',8)}${rect(606,309,112,64,'#678188',8)}
     ${circle(380,444,47,'#171b1c','stroke="#aeb5a8" stroke-width="9"')}${circle(720,444,47,'#171b1c','stroke="#aeb5a8" stroke-width="9"')}
     ${rect(497,394,127,34,'#e2d6a9',3)}${text(560,418,'TN 72 AX 2048',17,'#222522',700,'text-anchor="middle"')}
     ${rect(249,269,602,209,'none',8,'stroke="#d9c58d" stroke-width="3"')}
     ${rect(249,240,218,27,'#d9c58d',4)}${text(262,259,'VEHICLE / 0.97',14,'#252a28',700)}
     ${rect(843,332,226,90,'#202927',8)}${text(861,359,'PLATE READ',12,'#d9c58d',700,'letter-spacing="2"')}
     ${text(861,390,'TN 72 AX 2048',18,'#f2efe5',600)}`),
  'void': frame('VOID', '04 / 05', '#222629', '#b8c8d3', 'Personal AI workspace',
    `${text(85,159,'A SPACE TO THINK CLEARLY',16,'#b8c8d3',600,'letter-spacing="3"')}
     ${rect(86,184,1028,356,'#e7e5dd',12)}
     ${rect(86,184,230,356,'#d8dbd8',12)}
     ${text(112,224,'VOID',26,'#252b2e',700,'letter-spacing="4"')}
     ${line(112,245,290,245,'#a7afad',1)}
     ${text(112,284,'WORKSPACES',11,'#667274',700,'letter-spacing="2"')}
     ${rect(103,303,194,37,'#bfcac9',7)}${text(117,328,'Research / active',15,'#2d3e41',600)}
     ${text(117,370,'Ideas & notes',15,'#5a686b')}${text(117,411,'Browser tabs',15,'#5a686b')}
     ${text(348,224,'Today, in focus.',30,'#263135',500)}
     ${rect(348,254,345,242,'#f7f6f1',10)}
     ${text(370,287,'ACTIVE CONTEXT',12,'#7d8888',700,'letter-spacing="2"')}
     ${text(370,333,'One place for the things',21,'#263135',500)}
     ${text(370,362,'you are building.',21,'#263135',500)}
     ${line(370,395,667,395,'#d1d6d2',1)}
     ${text(370,431,'03 references collected',14,'#738281')}
     ${text(370,458,'02 next actions',14,'#738281')}
     ${rect(713,254,373,242,'#dce4e1',10)}
     ${text(737,287,'AI / WORKING SESSION',12,'#627b79',700,'letter-spacing="2"')}
     ${rect(738,317,278,51,'#f6f7f3',8)}${text(754,348,'Summarize these ideas…',15,'#3e5354')}
     ${rect(765,387,279,72,'#c6d5d1',8)}${text(782,417,'Three threads connect here.',15,'#294444')}
     ${text(782,440,'Keep exploring →',14,'#526c69')}`),
  'aris': frame('A.R.I.S.', '05 / 08', '#20252b', '#dba98c', 'Advance Response Intelligence System',
    `${text(85,159,'THREAT MODEL / LIVE SIMULATION',16,'#dba98c',600,'letter-spacing="3"')}
     ${rect(86,185,1028,355,'#202c34',12)}
     ${line(331,350,491,277,'#73918f',3)}${line(491,277,650,355,'#73918f',3)}
     ${line(491,277,562,438,'#a96663',3)}${line(650,355,818,300,'#a96663',3)}
     ${line(562,438,818,300,'#a96663',3)}
     ${circle(331,350,38,'#b8c8ba')}${circle(491,277,38,'#b8c8ba')}
     ${circle(650,355,48,'#c87970')}${circle(562,438,37,'#c87970')}
     ${circle(818,300,38,'#b8c8ba')}
     ${text(331,356,'API',13,'#26383a',700,'text-anchor="middle"')}
     ${text(491,283,'IAM',13,'#26383a',700,'text-anchor="middle"')}
     ${text(650,361,'RISK',13,'#fff5eb',700,'text-anchor="middle"')}
     ${text(562,444,'DB',13,'#fff5eb',700,'text-anchor="middle"')}
     ${text(818,306,'EDGE',13,'#26383a',700,'text-anchor="middle"')}
     ${rect(835,352,245,144,'#e4ded1',10)}
     ${text(854,381,'MITIGATION / 01',13,'#9c604d',700,'letter-spacing="1"')}
     ${text(854,411,'Isolate exposed path',17,'#283137',600)}
     ${text(854,443,'Review access scope',14,'#556064')}
     ${text(854,468,'Re-run simulation ↗',14,'#556064')}
     ${text(110,511,'LLM-ASSISTED ANALYSIS',12,'#b9cdcb',600,'letter-spacing="2"')}`),
  'ultron': frame('ULTRON', '06 / 08', '#1d252b', '#9fd1d3', 'Desktop intelligence',
    `${text(85,159,'SYSTEM READY / LOCAL ASSISTANT',16,'#9fd1d3',600,'letter-spacing="3"')}
     ${rect(86,185,1028,355,'#14232b',12)}
     ${circle(595,348,142,'none','stroke="#74b7bd" stroke-opacity=".16" stroke-width="2"')}
     ${circle(595,348,101,'none','stroke="#74b7bd" stroke-opacity=".32" stroke-width="2"')}
     ${circle(595,348,62,'none','stroke="#9fd1d3" stroke-width="3"')}
     ${circle(595,348,34,'#9fd1d3')}
     ${text(130,269,'VOICE INPUT',13,'#9fd1d3',700,'letter-spacing="2"')}
     ${text(130,306,'Listening for a command',18,'#e4e6dd')}
     ${line(130,331,391,331,'#49747a',2)}
     ${text(819,269,'SYSTEM CONTEXT',13,'#9fd1d3',700,'letter-spacing="2"')}
     ${text(819,306,'Local model active',17,'#e4e6dd')}
     ${text(819,341,'Desktop connected',17,'#e4e6dd')}
     ${text(819,376,'Actions awaiting review',17,'#e4e6dd')}
     ${rect(434,485,320,34,'#263d45',17)}
     ${text(594,508,'PUSH TO TALK',13,'#c7dfe0',700,'text-anchor="middle" letter-spacing="3"')}`, true),
  'photography': frame('Photography Platform', '07 / 08', '#272625', '#dbc3a2', 'Editorial photo archive',
    `${text(85,159,'AN ARCHIVE OF MOMENTS',16,'#dbc3a2',600,'letter-spacing="3"')}
     ${rect(86,185,1028,355,'#e4dfd5',12)}
     ${rect(110,211,270,302,'#505954',6)}
     <path d="M110 438Q207 280 310 400T380 370V513H110Z" fill="#9aaca1"/>
     ${circle(177,294,39,'#e2c59c')}
     ${rect(397,211,307,302,'#857a69',6)}
     <path d="M397 457Q504 339 586 401T704 375V513H397Z" fill="#d9b89a"/>
     ${circle(577,272,43,'#e5d0a5')}
     ${rect(721,211,365,302,'#667781',6)}
     <path d="M721 447Q797 330 881 398T1086 356V513H721Z" fill="#abb9b0"/>
     ${text(125,496,'PEOPLE',13,'#f6efe3',700,'letter-spacing="2"')}
     ${text(412,496,'PLACES',13,'#f6efe3',700,'letter-spacing="2"')}
     ${text(736,496,'DETAILS',13,'#f6efe3',700,'letter-spacing="2"')}`, true),
  'mono': frame('MONO', '08 / 08', '#21242d', '#c7b9df', 'Private idea tracker',
    `${text(85,159,'IDEAS FIND THEIR OWN ORBIT',16,'#c7b9df',600,'letter-spacing="3"')}
     ${rect(86,185,1028,355,'#171b27',12)}
     ${line(284,326,486,265,'#72748c',2)}${line(486,265,704,360,'#72748c',2)}
     ${line(486,265,568,465,'#72748c',2)}${line(704,360,914,269,'#72748c',2)}
     ${line(568,465,704,360,'#72748c',2)}
     ${circle(284,326,66,'#50566c')}${circle(486,265,83,'#746b84')}
     ${circle(704,360,90,'#b9a8cf')}${circle(568,465,47,'#656078')}
     ${circle(914,269,56,'#49536a')}
     ${text(284,332,'Capture',18,'#f5efe9',600,'text-anchor="middle"')}
     ${text(486,272,'Explore',22,'#f5efe9',600,'text-anchor="middle"')}
     ${text(704,367,'Connect',25,'#282432',600,'text-anchor="middle"')}
     ${text(568,470,'Grow',16,'#f5efe9',600,'text-anchor="middle"')}
     ${text(914,275,'Return',17,'#f5efe9',600,'text-anchor="middle"')}`, true)
};
for (const slug of ['vision','aeris-pod','vigilant-dex','void']) thumbs[slug] = thumbs[slug].replace(/0([1-4]) \/ 05/g, '0$1 / 08');
for (const [slug, svg] of Object.entries(thumbs)) fs.writeFileSync(path.join(out, `${slug}-thumb.svg`), svg);
