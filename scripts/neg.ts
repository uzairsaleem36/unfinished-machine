import { LEVELS, buildBoard, applySolution } from '../src/game/levels';
function run(b:any, secs:number){ b.setRunning(true); let t=0; while(t<secs){ b.update(1/30); t+=1/30; if(b.won) return t; } return -1; }
function test(id:number, mut:(L:any)=>void){ const L=JSON.parse(JSON.stringify(LEVELS[id-1])); mut(L); const {board}=buildBoard(L,new Set()); applySolution(board,L); const t=run(board,40); console.log(id, t<0?'fails (good)':'STILL WINS', board.diagnose()); }
test(8,L=>{L.solution[1].r=0});
test(9,L=>{L.solution[1]={k:'gen_a',x:0,y:1,uid:'gA',on:false}});
test(9,L=>{L.solution.pop()});
test(17,L=>{L.solution[0]={k:'pipe',x:2,y:2,r:0}});
test(22,L=>{L.solution=L.solution.slice(0,6)});
test(7,L=>{L.solution[0].k='motor'});
test(12,L=>{L.solution=L.solution.filter((s:any)=>s.k!=='split')});
test(16,L=>{L.solution=L.solution.filter((s:any)=>s.k!=='warpB')});
test(18,L=>{L.solution[2]={k:'inv',x:3,y:3}});
test(20,L=>{L.solution=L.solution.filter((s:any)=>!(s.k==='trans'&&s.x===2))});
test(5,L=>{L.solution=L.solution.filter((s:any)=>s.k!=='trans').concat([{k:'pipe',x:2,y:1,r:0}])});
