import { LEVELS, buildBoard, applySolution } from '../src/game/levels';
function run(b:any, secs:number){ b.setRunning(true); let t=0; while(t<secs){ b.update(1/30); t+=1/30; if(b.won) return t; } return -1; }
let bad=0;
for(const L of LEVELS){
  const {board:b0}=buildBoard(L,new Set());
  const t0=run(b0,20);
  const {board,tray}=buildBoard(L,new Set());
  applySolution(board,L);
  // tray check
  const used:Record<string,number>={};
  for(const s of L.solution){ const ex=(s.uid&&board.byUid(s.uid)); const at=board.at(s.x,s.y); if(ex) continue; if(at&&at.locked&&at.k===s.k) continue; used[s.k]=(used[s.k]||0)+1; }
  let trayOk=true; for(const k in used) if((tray[k]||0)<used[k]) trayOk=false;
  const t=run(board,60);
  const g=board.goals().map((p:any)=>p.t+':'+p.rt.status+':'+Math.round(p.rt.amt)).join(' ');
  if(t<0||t0>=0||!trayOk){bad++;}
  console.log(L.id,L.name.padEnd(22),'initialWin',t0>=0,'solved@',t<0?'FAIL':t.toFixed(1),'tray',trayOk,t<0?g+' | '+board.diagnose():'');
}
console.log('bad',bad);
