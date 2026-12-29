// Plays bot matches through the WebAssembly core and prints one line of results.
import fs from "fs"; import {pathToFileURL} from "url";
globalThis.fetch=async()=>new Response(fs.readFileSync("web/web.wasm"),{headers:{"content-type":"application/wasm"}});
const c=await import(pathToFileURL(process.cwd()+"/web/core.js"));const web=await c.loadCore({webs:2}),D=c.openDuel(web);
// Usage, from the project folder: node tools/balance.mjs SKILL0 STYLE0 SKILL1 STYLE1 FIRST_SEED MATCHES
// Each turn also runs for 8 seconds, as if someone were thinking, so strays come and go.
// Skill 0 to 2 is easy to hard. Style 0 is normal, 1 never throws, 2 never mends, 3 never wraps.
const [k0,s0,k1,s1,from,n]=process.argv.slice(2).map(Number);const res=[];const vol=[];let refused=0,moves=0,slow=0;
for(let g=from;g<from+n;g++){D.start(g*31+3);let s,ahead=2;let turn=-1;while((s=D.state()).phase!==2){if(s.phase===0&&turn!==s.round*2+s.active){turn=s.round*2+s.active;D.step(960,[s0===3?3:k0,s1===3?3:k1]);continue}if(s.phase===1){const b=D.state();D.step(1200,[s0===3?3:k0,s1===3?3:k1]);vol.push(D.state().tick-b.tick);const q=D.state();if(q.phase===0&&q.round===4)ahead=q.condition[0]>q.condition[1]?0:q.condition[1]>q.condition[0]?1:2;continue}
 const t=performance.now();const code=s.active?D.bot(k1,s1%3):D.bot(k0,s0%3);slow=Math.max(slow,performance.now()-t);moves++;if(code){refused++;D.end(s.active)}}res.push({...s,ahead})}
const w=k=>res.filter(r=>r.winner===k).length,av=f=>(res.reduce((a,r)=>a+f(r),0)/n).toFixed(1);const h={};res.forEach(r=>h[r.round]=(h[r.round]??0)+1);const led=res.filter(r=>r.ahead<2);
console.log(JSON.stringify({p0:[k0,s0],p1:[k1,s1],wins:[w(0),w(1)],draws:w(2),collapses:res.filter(r=>r.collapsed).length,rounds:av(r=>r.round),byRound:h,leaderLost:`${led.filter(r=>r.winner!==r.ahead).length}/${led.length}`,silk:[av(r=>r.silk[0]),av(r=>r.silk[1])],volleySecs:(vol.reduce((a,b)=>a+b,0)/vol.length/120).toFixed(1),earned:[av(r=>r.earned[0]),av(r=>r.earned[1])],refused,movesPer:(moves/n).toFixed(0),slowestMs:slow.toFixed(1)}))
