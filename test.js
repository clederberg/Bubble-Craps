const C = require('./engine.js'); const assert = require('assert');
let n=0; const eq=(a,b,m)=>{n++; assert.deepStrictEqual(a,b,m);};
function T(mode, bets, point=null){ const t=C.newTable(mode); t.point=point; Object.assign(t.bets,bets); return t; }

// Craps come-out
let t=T('craps',{pass:1000,dp:1000}); let r=C.roll(t,3,4); eq(r.back,1000,'7 pays pass profit, keeps flat'); eq(t.bets,{pass:1000},'dp lost');
t=T('craps',{pass:1000,dp:1000}); r=C.roll(t,6,6); eq(t.bets,{dp:1000}); eq(r.back,0,'12: pass loses, dp push');
t=T('craps',{pass:1000,dp:1000}); r=C.roll(t,1,2); eq(t.bets,{dp:1000}); eq(r.back,1000);
t=T('craps',{pass:1000}); C.roll(t,2,4); eq(t.point,6);
// Pass odds on 6, 5x cap
eq(C.add(t,'passOdds',10000).added,5000);
r=C.roll(t,4,2); eq(r.back,1000+5000+6000,'point made: flat profit + odds back + 6:5'); eq(t.point,null); eq(t.bets,{pass:1000});
// seven out
t=T('craps',{pass:1000,passOdds:2000,dp:1000,dpOdds:2000},4); r=C.roll(t,3,4); eq(r.back,1000+2000+1000,'dp profit, lay odds 2000 wins 1000'); eq(t.bets,{dp:1000});
eq(C.canAdd(T('craps',{},4),'pass')!=='',true); eq(C.canAdd(T('crapless',{}),'dp')!=='',true);
// Place/buy/lay
t=T('craps',{'place:6':600,'place:4':500,'buy:4':2000,'lay:10':4000},6);
r=C.roll(t,2,2); eq(r.back,900+4000-100,'place4 9:5, buy4 2:1 minus $1'); eq(Object.keys(t.bets).length,4);
r=C.roll(t,3,4); eq(r.back,2000-100,'lay10 wins 2000 minus 5%'); eq(t.bets,{'lay:10':4000});
// place off on come-out
t=T('craps',{'place:6':600,'hard:6':500}); r=C.roll(t,3,4); eq(r.back,0); eq(t.bets,{'place:6':600,'hard:6':500});
// hardways
t=T('craps',{'hard:6':500,'hard:8':500},5); r=C.roll(t,3,3); eq(r.back,4500); r=C.roll(t,2,4); eq(t.bets,{'hard:8':500});
// come bets
t=T('craps',{come:1000},5); r=C.roll(t,5,6); eq(r.back,2000); eq(t.bets,{});
t=T('craps',{come:1000},5); C.roll(t,4,4); eq(t.bets,{'comeOn:8':1000});
eq(C.add(t,'comeOdds:8',9000).added,5000,'5x on 8'); r=C.roll(t,4,4); eq(r.back,1000+1000+5000+6000); eq(t.bets,{});
// come odds off on come-out
t=T('craps',{'comeOn:9':1000,'comeOdds:9':2000}); r=C.roll(t,5,2); eq(r.back,2000,'odds returned, flat lost'); eq(t.bets,{});
t=T('craps',{'comeOn:9':1000,'comeOdds:9':2000}); r=C.roll(t,5,4); eq(r.back,2000+2000); eq(t.point,9);
// new come bet does not get paid on same roll as existing come bet on number
t=T('craps',{'comeOn:5':1000,come:1000},8); r=C.roll(t,2,3); eq(r.back,2000); eq(t.bets,{'comeOn:5':1000});
// don't come
t=T('craps',{dc:1000},5); C.roll(t,6,6); eq(t.bets,{dc:1000});
C.roll(t,2,2); eq(t.bets,{'dcOn:4':1000}); C.add(t,'dcOdds:4',100000); eq(t.bets['dcOdds:4'],12000,'lay 4 to win 6x');
r=C.roll(t,3,4); eq(r.back,1000+1000+12000+6000);
// odds caps: regular craps runs flat 5x, crapless keeps the 3-4-5x ladder
for (const [mode,n,x] of [['craps',4,5],['craps',10,5],['craps',5,5],['craps',9,5],['craps',6,5],['craps',8,5],['crapless',2,3],['crapless',3,3],['crapless',11,3],['crapless',12,3],['crapless',5,4],['crapless',8,5]]) {
  const t=T(mode,{pass:1000},n); eq(C.add(t,'passOdds',100000).added,1000*x,mode+' pass odds on '+n);
  const u=T(mode,{['comeOn:'+n]:1000},4); eq(C.add(u,'comeOdds:'+n,100000).added,1000*x,mode+' come odds on '+n);
  eq(C.add(t,'passOdds',100).ok,false);
}
for (const [n,lay] of [[4,12000],[10,12000],[5,9000],[9,9000],[6,7200],[8,7200]]) { const t=T('craps',{dp:1000},n); eq(C.add(t,'dpOdds',100000).added,lay,'dp lay on '+n); }
// table limits: $50,000 on the line, $100,000 per place or buy. Everything
// else is capped only by the bankroll, and odds stay a multiple of the flat.
{ const t=T('craps',{}); let a=C.add(t,'pass',600000); eq([a.added, !!a.capped],[600000,false],'a bet under the line max is not capped');
  eq(C.add(T('craps',{}),'pass',9e8).added,5000000,'pass line caps at $50,000');
  eq(C.add(T('craps',{}),'dp',9e8).added,5000000,"don't pass caps at $50,000");
  eq(!!C.add(T('craps',{}),'pass',9e8).capped,true,'and it says so');
  const u=T('craps',{},6);
  eq(C.add(u,'come',9e8).added,5000000,'come caps at $50,000');
  eq(C.add(u,'dc',9e8).added,5000000,"don't come caps at $50,000");
  eq(C.add(u,'place:6',9e8).added,10000000,'place caps at $100,000');
  eq(C.add(T('craps',{},6),'buy:4',9e8).added,10000000,'buy caps at $100,000');
  eq(C.maxFor(u,'place:8'),10000000,'each number carries its own $100,000');
  eq(C.add(T('craps',{},6),'field',9e8).added,1000000,'field caps at $10,000');
  eq(C.add(T('craps',{},6),'hard:8',9e8).added,1000000,'hardways cap at $10,000');
  eq(C.add(T('craps',{},6),'prop:horn',9e8).added,500000,'props cap at $5,000');
  // a lay is capped by what it wins, so the stake it allows follows the number
  for (const [n,stake] of [[4,20000000],[10,20000000],[5,15000000],[9,15000000],[6,12000000],[8,12000000]])
    eq(C.add(T('craps',{},6),'lay:'+n,9e8).added,stake,'lay '+n+' may risk '+stake/100+' to win $100,000');
  // odds are a multiple of the flat bet, which is a rule rather than a limit,
  // so a maxed line bet can still back up 5x behind it
  const v=T('craps',{pass:5000000},6);
  eq(C.add(v,'passOdds',9e9).added,5000000*5,'a $50,000 pass line backs up $250,000 on the 6'); }
{ const t=T('craps',{}); eq(C.add(t,'ats:all',9e8).added,500000,"make 'em all carries the $5,000 prop limit"); }
{ const t=T('crapless',{},4);
  // the extra crapless numbers are long odds against, so the stake that wins
  // $50,000 is correspondingly large
  eq(C.add(t,'lay:2',9e8).added,60000000,'crapless lay 2 may risk $600,000 to win $100,000');
  eq(C.add(t,'lay:11',9e8).added,30000000,'crapless lay 11 may risk $300,000 to win $100,000');
  eq(C.add(t,'place:12',9e8).added,10000000,'crapless place 12 carries the same $100,000 cap'); }
// field & props
t=T('craps',{field:1000,'prop:twelve':100,'prop:horn':400,'prop:ce':200,'prop:anyCraps':100}); r=C.roll(t,6,6);
eq(r.back,3000+3000+2700+600+700,'field 3x, twelve 30, horn 27u, ce 3x, craps 7x');
t=T('craps',{field:1000,'prop:any7':100}); r=C.roll(t,3,4); eq(r.back,400); eq(t.bets,{'prop:any7':100});
t=T('craps',{'prop:ce':100,'prop:horn':400}); r=C.roll(t,5,6); eq(r.back,700+1200);
// crapless
t=T('crapless',{pass:1000}); C.roll(t,1,1); eq(t.point,2); eq(C.add(t,'passOdds',5000).added,3000); r=C.roll(t,1,1); eq(r.back,1000+3000+18000);
t=T('crapless',{pass:1000}); r=C.roll(t,5,6); eq(t.point,11); eq(r.back,0);
t=T('crapless',{come:1000},4); C.roll(t,6,6); eq(t.bets,{'comeOn:12':1000});
t=T('crapless',{'place:3':400,'place:12':200,'buy:2':1000},6); r=C.roll(t,1,2); eq(r.back,1100); r=C.roll(t,1,1); eq(r.back,6000-50);
r=C.roll(t,6,6); eq(r.back,1100);
// ATS
t=T('craps',{'ats:small':100,'ats:all':100}); for (const [a,b] of [[1,1],[1,2],[2,2],[2,3],[3,3]]) r=C.roll(t,a,b);
eq(r.back,100+3400); eq(C.canAdd(t,'ats:tall')!=='',true); eq(C.canRemove(t,'ats:all')!=='',true);
r=C.roll(t,3,4); eq(t.bets,{}); eq(t.atsHits,[]); eq(C.canAdd(t,'ats:tall'),'');
// moving bets between numbers
{ const t=T('craps',{'place:9':600},4); let r=C.moveBet(t,'place:9','place:4'); eq([r.ok,r.moved],[true,600]); eq(t.bets,{'place:4':600});
  eq(C.moveBet(t,'place:9','place:5').ok,false,'nothing on 9 to move');
  // with no table max a move always goes in full, however big the target already is
  t.bets['place:5']=2500000; r=C.moveBet(t,'place:4','place:5');
  eq([r.ok,r.moved,r.left],[true,600,0],'the whole bet moves');
  eq(C.amt(t,'place:5'),2500600,'and lands on top of what was there'); }
{ const t=T('crapless',{'buy:12':1000},5); eq(C.moveBet(t,'buy:12','buy:2').moved,1000); eq(C.moveBet(t,'buy:2','buy:7').ok,false); }
// removal
t=T('craps',{pass:1000,passOdds:2000,'place:6':600},6); eq(C.remove(t,'pass').ok,false); eq(C.removeAll(t),2600); eq(t.bets,{pass:1000});
t=T('craps',{pass:1000,passOdds:0}); eq(C.remove(t,'pass').removed,1000);
// random sim: money conservation (bank + on table changes only by net)
function rnd(){return 1+Math.floor(Math.random()*6);}
for (const mode of ['craps','crapless']) { const t=C.newTable(mode); let bank=1e9;
  const keys=['pass','passOdds','dp','dpOdds','come','dc','field','hard:4','hard:10','prop:horn','prop:ce','prop:any7','ats:all','ats:small',
   ...C.MODES[mode].points.flatMap(n=>['place:'+n,'buy:'+n,'lay:'+n,'comeOdds:'+n,'dcOdds:'+n])];
  for (let i=0;i<200000;i++){ for (let j=0;j<3;j++){ const k=keys[Math.floor(Math.random()*keys.length)]; const a=C.add(t,k,100*(1+Math.floor(Math.random()*20))); if(a.ok) bank-=a.added; }
    if (Math.random()<.05){ bank+=C.removeAll(t);} 
    const before=bank+C.onTable(t); const r=C.roll(t,rnd(),rnd()); bank+=r.back;
    assert.strictEqual(bank+C.onTable(t)-before, r.net, 'conservation '+mode+' '+JSON.stringify(r));
    for (const k in t.bets) assert.ok(t.bets[k]>0 && Number.isInteger(t.bets[k]), k);
  }
}
/* ---- working and off ---- */
{
  const T = () => { const t = C.newTable('craps'); C.add(t, 'place:6', 1200); return t; };
  // the default: off on the come-out, so a six neither pays nor a seven takes it
  let t = T();
  eq(C.isWorking(t, 'place:6'), false, 'place bets sit off on the come-out by default');
  eq(C.roll(t, 3, 3).net, 0, 'a six on the come-out pays nothing when the bet is off');
  eq(C.amt(T(), 'place:6'), 1200, 'and the bet is still there');
  t = T();
  eq(C.roll(t, 3, 4).net, 0, 'a seven on the come-out costs nothing when the bet is off');
  eq(C.amt(t, 'place:6'), 1200, 'the bet survives the seven');

  // turned on for the come-out, it plays for real both ways
  t = T(); t.working = true;
  eq(C.isWorking(t, 'place:6'), true, 'the table can be set to working');
  eq(C.roll(t, 3, 3).net, 1400, 'a working six on the come-out pays 7 to 6');
  t = T(); t.working = true;
  eq(C.roll(t, 3, 4).net, -1200, 'and a working bet loses to the seven');

  // calling one bet off by hand, with a point on
  t = T(); t.point = 8;
  eq(C.isWorking(t, 'place:6'), true, 'bets work once a point is set');
  eq(C.toggleOff(t, 'place:6'), true, 'a place bet can be called off');
  eq(C.isWorking(t, 'place:6'), false, 'and then it is off');
  eq(C.roll(t, 3, 4).net, 0, 'an off bet is not lost to the seven');
  t = T(); t.point = 8; C.toggleOff(t, 'place:6');
  eq(C.roll(t, 3, 3).net, 0, 'nor does it get paid');
  C.toggleOff(t, 'place:6');
  eq(C.isWorking(t, 'place:6'), true, 'tapping again turns it back on');

  // lays keep working on the come-out, the way they do on a real table
  const l = C.newTable('craps');
  C.add(l, 'lay:4', 2000);
  eq(C.isWorking(l, 'lay:4'), true, 'lay bets work on the come-out');
  eq(C.roll(l, 3, 4).net > 0, true, 'so a come-out seven pays the lay');

  // line bets are never off
  const pl = C.newTable('craps');
  C.add(pl, 'pass', 500);
  eq(C.isWorking(pl, 'pass'), true, 'the pass line is always working');
  eq(C.canToggle(pl, 'pass'), false, 'and cannot be called off');

  // come odds come back rather than being lost when they are off
  const co = C.newTable('craps');
  co.point = 5; C.add(co, 'come', 500);
  C.roll(co, 3, 3);                      // the come bet travels to the six
  C.add(co, 'comeOdds:6', 600);
  co.point = null;                       // back to a come-out
  eq(C.isWorking(co, 'comeOdds:6'), false, 'come odds are off on the come-out');
  const r = C.roll(co, 3, 4);
  eq(r.ev.some(e => e.k === 'comeOdds:6' && e.r === 'push'), true, 'off odds are returned, not lost');

  // taking a bet down clears its off flag
  const rm = T(); rm.point = 8; C.toggleOff(rm, 'place:6');
  C.remove(rm, 'place:6');
  eq(!rm.off['place:6'], true, 'removing a bet forgets that it was off');
}

/* ---- each bet carries its own working setting ---- */
{
  // work just the hard four on the come-out, leave everything else alone
  const t = C.newTable('craps');
  C.add(t, 'hard:4', 500); C.add(t, 'place:6', 1200); C.add(t, 'place:8', 1200);
  eq(C.setState(t, 'hard:4', 'working'), true, 'a single bet can be set working');
  eq(C.isWorking(t, 'hard:4'), true, 'the hard four works on the come-out');
  eq(C.isWorking(t, 'place:6'), false, 'while the place bets stay off');
  eq(C.isWorking(t, 'place:8'), false, 'all of them');
  eq(C.roll(t, 2, 2).net, 3500, 'a come-out hard four pays 7 to 1 on its own');

  const u = C.newTable('craps');
  C.add(u, 'hard:4', 500); C.add(u, 'place:6', 1200);
  C.setState(u, 'hard:4', 'working');
  eq(C.roll(u, 3, 4).net, -500, 'the seven takes only the working bet');
  eq(C.amt(u, 'place:6'), 1200, 'the off place bet survives it');

  // the three states cycle in order
  const c = C.newTable('craps');
  C.add(c, 'place:5', 1000);
  eq(C.betState(c, 'place:5'), 'auto', 'bets start on the house default');
  eq(C.cycleState(c, 'place:5'), 'working', 'first tap sets it working');
  eq(C.cycleState(c, 'place:5'), 'off', 'second tap turns it off');
  eq(C.cycleState(c, 'place:5'), 'auto', 'third tap puts it back to default');

  // a bet set off stays off even once a point is on
  const o = C.newTable('craps');
  C.add(o, 'place:9', 1000);
  C.setState(o, 'place:9', 'off');
  o.point = 6;
  eq(C.isWorking(o, 'place:9'), false, 'an off bet stays off with a point on');
  eq(C.roll(o, 3, 4).net, 0, 'and the seven cannot take it');

  // a bet set working stays working through a point, which is the default anyway
  const w = C.newTable('craps');
  C.add(w, 'place:9', 1000);
  C.setState(w, 'place:9', 'working');
  w.point = 6;
  eq(C.isWorking(w, 'place:9'), true, 'a working bet is live with a point on too');

  // the table-wide switch only moves bets left on auto
  const g = C.newTable('craps');
  C.add(g, 'place:6', 1200); C.add(g, 'place:8', 1200);
  C.setState(g, 'place:8', 'off');
  g.working = true;
  eq(C.isWorking(g, 'place:6'), true, 'the come-out switch turns on the auto bet');
  eq(C.isWorking(g, 'place:8'), false, 'but leaves a bet you set off alone');

  // settings do not outlive the bet
  const r = C.newTable('craps');
  C.add(r, 'place:4', 1000);
  C.setState(r, 'place:4', 'working');
  C.remove(r, 'place:4');
  eq(C.betState(r, 'place:4'), 'auto', 'taking a bet down forgets its setting');
}

/* ---- keeping come bets up ---- */
{
  const setup = keep => { const t = C.newTable('craps'); t.point = 5;
    t.bets = { 'comeOn:8': 1000, 'comeOdds:8': 5000 }; t.keepCome = keep; return t; };

  // off: the flat and the odds both come back
  let t = setup(false), r = C.roll(t, 4, 4);
  eq(r.back, 1000 + 1000 + 6000 + 5000, 'come win returns flat, odds and both profits');
  eq(t.bets, {}, 'and nothing is left on the number');

  // on: the flat rides again and so do the odds, so only the profits come back
  t = setup(true); r = C.roll(t, 4, 4);
  eq(r.back, 1000 + 6000, 'keeping it up returns both profits and neither stake');
  eq(r.kept, 1000, 'the flat is the part kept up');
  eq(t.comeOddsHeld, 5000, 'the odds stake is held for the next number');
  eq(t.bets, { come: 1000 }, 'the flat waits in the come box');

  // it must not travel again on the roll it won on
  t = setup(true); C.roll(t, 4, 4);
  eq(C.amt(t, 'comeOn:8'), 0, 'the kept bet does not jump straight back onto the 8');
  r = C.roll(t, 3, 3);
  eq(C.amt(t, 'comeOn:6'), 1000, 'it travels on the next roll like any come bet');

  // a kept bet behaves like a normal come bet from there, including a seven out
  t = setup(true); C.roll(t, 4, 4); C.roll(t, 3, 3);
  r = C.roll(t, 3, 4);
  eq(C.amt(t, 'comeOn:6'), 0, 'and it can be lost to the seven');

  // keeping up does not change what a losing come bet does
  t = setup(true); r = C.roll(t, 3, 4);
  eq(r.kept, 0, 'nothing is kept up when the come bet loses');
}



/* ---- hand length ----------------------------------------------------------
   A hand runs from a come-out to a seven-out, counting every roll including
   the seven. The milestone odds are checked here against an exact Markov walk
   over {come-out, 4, 5, 6, 8, 9, 10} rather than a simulation, so a typo in
   the table fails the suite instead of looking plausible. */
{
  const P = s => [0,0,1,2,3,4,5,6,5,4,3,2,1][s] / 36;
  const PTS = [4,5,6,8,9,10];
  // state 0 is the come-out; 1..6 are the points above
  /* The vector is renormalized every step and the surviving mass accumulated
     in logs. Carrying the raw product instead loses a digit per step or so,
     and by 200 rolls (a hand survives with probability ~2e-13) it disagrees
     with the exact table in the fourth figure, which would force a tolerance
     so wide it stopped checking anything. */
  let v = [1,0,0,0,0,0,0], logAlive = [0];
  for (let k = 1; k <= 400; k++) {
    const w = [0,0,0,0,0,0,0];
    w[0] += v[0] * (P(7)+P(11)+P(2)+P(3)+P(12));          // come-out survives
    PTS.forEach((p,i) => { w[i+1] += v[0] * P(p); });      // point established
    PTS.forEach((p,i) => {
      w[0] += v[i+1] * P(p);                               // point made, back to come-out
      w[i+1] += v[i+1] * (1 - P(p) - P(7));                // nothing doing
    });                                                    // P(7) leaks out: seven out
    const mass = w.reduce((a,b)=>a+b,0);
    logAlive.push(logAlive[k-1] + Math.log(mass));
    v = w.map(x => x / mass);
  }
  const alive = logAlive.map(Math.exp);
  const mean = alive.reduce((a,b)=>a+b,0);
  eq(Math.abs(mean - 8.5255) < 0.001, true, 'mean hand is 8.53 rolls');

  // alive[n-1] is P(hand reaches n rolls)
  C.MILESTONES.filter(m => m <= 200).forEach(m => {
    const exact = Math.exp(-logAlive[m-1]);
    /* The table stores the short marks to a decimal and the rest as rounded
       integers. Keying the tolerance off the roll count rather than the stored
       value matters: a slack wide enough to cover integer rounding at 10 rolls
       would also let 5 rolls come back as "1 in 1", which it once did. */
    const want = m < 10 ? Number(exact.toFixed(1)) : Math.round(exact);
    const ok = m < 10 ? C.handOdds(m) === want
      : Math.abs(C.handOdds(m) - want) <= Math.max(1, exact * 1e-6);
    eq(ok, true, m + ' rolls is 1 in ' + want.toLocaleString() + ', table says ' + C.handOdds(m).toLocaleString());
  });
  eq(C.handOdds(5), 1.5, '5 rolls is 1 in 1.5, which is why it gets no odds on screen');
  eq(C.handOdds(7), 2, '7 rolls is 1 in 2');
  eq(C.handOdds(10), 3, '10 rolls is 1 in 3, so the reaction there stays small');
  eq(C.handOdds(20), 14, '20 rolls is 1 in 14');
  eq(C.handOdds(50), 1161, '50 rolls is 1 in 1,161');
  eq(C.handOdds(100) > 1.8e6 && C.handOdds(100) < 2e6, true, '100 rolls is about 1 in 1.9 million');
  // past the table it extrapolates off the tail ratio, which must stay monotonic
  eq(C.handOdds(250) > C.handOdds(200), true, 'the extrapolation keeps climbing');
  eq(C.handOdds(201) > C.handOdds(200), true, 'and it climbs one roll at a time');

  // the counter itself
  let h = C.newTable('craps');
  eq(h.hand, 0, 'a new table has no hand going');
  let rr = C.roll(h, 3, 4); eq([rr.hand, rr.handOver], [1, false], 'a come-out seven is one roll, hand alive');
  rr = C.roll(h, 2, 2); eq([rr.hand, h.point], [2, 4], 'point established on roll two');
  rr = C.roll(h, 2, 2); eq([rr.hand, rr.pointMade, h.point], [3, true, null], 'point made, hand still going');
  rr = C.roll(h, 3, 4); eq([rr.hand, rr.handOver], [4, false], 'a seven back on the come-out is a winner, not a seven out');
  rr = C.roll(h, 2, 3); eq([rr.hand, h.point], [5, 5], 'new point on roll five');
  rr = C.roll(h, 3, 4); eq([rr.hand, rr.handOver], [6, true], 'now the seven ends it, on roll six');
  rr = C.roll(h, 2, 2); eq(rr.hand, 1, 'and the next roll starts a fresh hand');
}


/* ---- place or buy ---------------------------------------------------------
   The move prompt recommends one or the other on each number. The engine works
   that out from the paytable; this checks it against the house edge computed
   independently here, so a paytable change moves the advice with it. */
{
  const WAYS = { 2:1, 3:2, 4:3, 5:4, 6:5, 8:5, 9:4, 10:3, 11:2, 12:1 };
  const edge = (n, as) => {
    const p = WAYS[n] / (WAYS[n] + 6), pay = as === 'place' ? C.PLACE[n] : C.TRUE[n];
    const win = pay[0] / pay[1] - (as === 'buy' ? 0.05 : 0);   // vig only on a win
    return -(p * win - (1 - p));
  };
  [2,3,4,5,6,8,9,10,11,12].forEach(n => {
    const cheaper = edge(n, 'buy') < edge(n, 'place') ? 'buy' : 'place';
    eq(C.bestType(n), cheaper,
      n + ': ' + cheaper + ' is cheaper (place ' + (edge(n,'place')*100).toFixed(2)
      + '% vs buy ' + (edge(n,'buy')*100).toFixed(2) + '%)');
  });
  // the rule that falls out of it, stated plainly so a regression is obvious
  eq([4,5,9,10].every(n => C.bestType(n) === 'buy'), true, 'buy the 4, 5, 9 and 10');
  eq([6,8].every(n => C.bestType(n) === 'place'), true, 'place the 6 and 8');
  eq(C.bestType(7), 'place', 'a number with no place bet falls back safely');
}


/* ---- come bets that ride, and their odds -------------------------------- */
{
  const setup = (bets, mode) => { const t = C.newTable(mode || 'craps'); t.keepCome = true;
    t.point = 5; Object.assign(t.bets, bets); return t; };

  // the odds ride with the flat instead of coming down
  let t = setup({ 'comeOn:6': 1000, 'comeOdds:6': 5000 });
  let r = C.roll(t, 3, 3);                       // the 6 repeats
  eq(C.amt(t, 'comeOn:6'), 0, 'the flat leaves the number');
  eq(C.amt(t, 'comeOdds:6'), 0, 'and so do the odds');
  eq(t.comeOddsHeld, 5000, 'the odds stake is held for the next number');
  eq(r.back, 1000 + 6000, 'both profits are paid: flat 1:1 and odds 6:5');
  eq(t.bets.come, 1000, 'the flat waits in the come box');

  r = C.roll(t, 4, 5);                           // travels to the 9
  eq(C.amt(t, 'comeOn:9'), 1000, 'the flat travels');
  eq(C.amt(t, 'comeOdds:9'), 5000, 'and the odds go straight back up with it');
  eq(t.comeOddsHeld, 0, 'nothing is left held');
  eq([r.oddsBack.n, r.oddsBack.amount], [9, 5000], 'the roll says where the odds landed');

  // they ride again on the new number, and are lost with it to a seven
  r = C.roll(t, 3, 4);
  eq([C.amt(t, 'comeOn:9'), C.amt(t, 'comeOdds:9')], [0, 0], 'both go to a seven out');

  // a win in the come box stays up rather than coming back
  t = setup({ come: 1000 });
  r = C.roll(t, 5, 6);                           // eleven
  eq(C.amt(t, 'come'), 1000, 'an eleven leaves the come bet up');
  eq(r.back, 1000, 'and pays the profit only');
  t = setup({ come: 1000 });
  r = C.roll(t, 3, 4);                           // seven
  eq(C.amt(t, 'come'), 1000, 'a seven in the box leaves it up too');
  eq(r.back, 1000, 'profit only again');
  // with the setting off it behaves as it always did
  t = setup({ come: 1000 }); t.keepCome = false;
  r = C.roll(t, 5, 6);
  eq(C.amt(t, 'come'), 0, 'off: an eleven returns the come bet');
  eq(r.back, 2000, 'stake and profit both come back');

  // crapless: the odds ladder is shorter on some numbers, so part comes back
  t = setup({ 'comeOn:6': 1000, 'comeOdds:6': 5000 }, 'crapless');
  C.roll(t, 3, 3);
  eq(t.comeOddsHeld, 5000, 'crapless holds them the same way');
  r = C.roll(t, 1, 1);                           // travels to the 2, where only 3x is allowed
  eq(C.amt(t, 'comeOdds:2'), 3000, 'only what the 2 allows goes up');
  eq(r.back, 2000, 'the rest comes back');
  eq(r.oddsBack.refund, 2000, 'and the roll says so');

  /* A come-out roll must not strip the odds off a bet that is set to ride.
     They win nothing, since they were off, but they go back up with the flat. */
  t = setup({ 'comeOn:6': 1000, 'comeOdds:6': 5000 });
  t.point = null;
  eq(C.betState(t, 'comeOdds:6'), 'auto', 'come odds sit off on the come-out by default');
  r = C.roll(t, 3, 3);
  eq(r.back, 1000, 'the flat profit is paid and the off odds win nothing');
  eq(t.comeOddsHeld, 5000, 'the odds stake rides instead of coming down');
  r = C.roll(t, 4, 5);
  eq([C.amt(t, 'comeOn:9'), C.amt(t, 'comeOdds:9')], [1000, 5000], 'both go back up on the new number');

  // with the setting off they come back the way they always did
  t = setup({ 'comeOn:6': 1000, 'comeOdds:6': 5000 }); t.point = null; t.keepCome = false;
  r = C.roll(t, 3, 3);
  eq(r.back, 1000 + 1000 + 5000, 'flat, its profit and the off odds all come back');
  eq(t.comeOddsHeld, 0, 'nothing is held');

  /* The working setting belongs to the bet, so it travels with the odds and
     is not left behind for the next bet to land on that number to inherit. */
  t = setup({ 'comeOn:6': 1000, 'comeOdds:6': 5000 });
  C.setState(t, 'comeOdds:6', 'off');
  C.roll(t, 3, 3); C.roll(t, 4, 5);
  eq(C.betState(t, 'comeOdds:9'), 'off', 'odds turned off ride as off');
  eq(t.off['comeOdds:6'], undefined, 'and the old number is left clean');
  t = setup({ 'comeOn:6': 1000, 'comeOdds:6': 5000 });
  C.setState(t, 'comeOdds:6', 'working');
  C.roll(t, 3, 3); C.roll(t, 4, 5);
  eq(C.betState(t, 'comeOdds:9'), 'working', 'odds set working ride as working');

  // held odds with nothing left to attach to come back
  t = setup({ 'comeOn:6': 1000, 'comeOdds:6': 5000 });
  C.roll(t, 3, 3);
  t.keepCome = false; delete t.bets.come;        // the player takes the come bet down
  r = C.roll(t, 2, 2);
  eq(t.comeOddsHeld, 0, 'orphaned odds are not left held');
  eq(r.back, 5000, 'they come back instead');
}

/* ---- put bets ------------------------------------------------------------
   A put bet is the wager a come bet becomes once it has travelled, made
   straight onto the number. It wins even money if the number comes before a
   seven, it takes full odds, and unlike a come bet it was never a contract,
   so it can come back down. */
{
  const setup = () => { const t = C.newTable('craps'); t.point = 6; return t; };

  eq(C.canAdd(C.newTable('craps'), 'comeOn:8'), 'Put bets need a point (use the Pass Line)',
    'no put bets on the come-out');
  let t = setup();
  eq(C.canAdd(t, 'comeOn:8'), '', 'with a point they go straight on the number');
  eq(C.canAdd(t, 'comeOn:7'), 'Not available', 'and only on the numbers');

  // it pays like a come bet on that number, odds and all
  t = setup();
  C.add(t, 'comeOn:8', 1000);
  eq(t.put['8'], 1000, 'the table notes what was put on by hand');
  eq(C.add(t, 'comeOdds:8', 5000).ok, true, 'it takes the full five times odds');
  eq(C.add(t, 'comeOdds:8', 100).ok, false, 'and no more than that');
  let r = C.roll(t, 4, 4);
  eq(r.back, 1000 + 6000, 'the 8 pays the flat 1:1 and the odds 6:5, profit only');
  eq(t.bets, { 'comeOn:8': 1000, 'comeOdds:8': 5000 },
    'and the bet stays on the number it was put on, the way a place bet does');
  eq(t.put['8'], 1000, 'and it is still yours to take down');

  /* It stays whatever the Come setting says, because it is not a come bet.
     A come bet is a bet on the box that happens to be parked on a number; a
     put was made on that number on purpose. */
  [true, false].forEach(function (keep) {
    const tt = setup(); tt.keepCome = keep;
    C.add(tt, 'comeOn:8', 1000); C.add(tt, 'comeOdds:8', 5000);
    const rr = C.roll(tt, 4, 4);
    eq(rr.back, 7000, 'a put pays its profit with Stay up ' + (keep ? 'on' : 'off'));
    eq(tt.bets, { 'comeOn:8': 1000, 'comeOdds:8': 5000 }, 'and stays either way');
  });

  /* Both on the same number at once: the put half stays, the come half does
     whatever the setting says, and the odds split the way the flat does. */
  t = setup(); t.keepCome = true; t.bets = { come: 1000 };
  C.roll(t, 4, 4);                                  // the come bet travels to the 8
  C.add(t, 'comeOn:8', 1000);                       // and a put goes on beside it
  C.add(t, 'comeOdds:8', 10000);                    // $100 behind the $20 flat
  r = C.roll(t, 4, 4);                              // the 8 again
  eq(r.back, 2000 + 12000, 'the whole flat pays 1:1 and the whole odds 6:5');
  eq(C.amt(t, 'comeOn:8'), 1000, 'the put half stays on the number');
  eq(C.amt(t, 'comeOdds:8'), 5000, 'with its half of the odds');
  eq(t.bets.come, 1000, 'the come half rides in the box');
  eq(t.comeOddsHeld, 5000, 'and its half of the odds is held for the next number');
  eq(t.put['8'], 1000, 'the put is still the part you can take down');

  t = setup(); t.keepCome = false; t.bets = { come: 1000 };
  C.roll(t, 4, 4);
  C.add(t, 'comeOn:8', 1000); C.add(t, 'comeOdds:8', 10000);
  r = C.roll(t, 4, 4);
  eq(r.back, 2000 + 12000 + 1000 + 5000, 'with Stay up off the come half comes back too');
  eq(t.bets, { 'comeOn:8': 1000, 'comeOdds:8': 5000 }, 'and only the put is left');

  t = setup(); C.add(t, 'comeOn:8', 1000); C.add(t, 'comeOdds:8', 5000);
  r = C.roll(t, 3, 4);
  eq(r.back, 0, 'a seven takes the flat and the odds');
  eq(t.bets, {}, 'leaving the number bare');
  eq(t.put['8'], undefined, 'and nothing there to take down');

  // a put can come down. a come bet that travelled cannot.
  t = setup(); t.bets = { come: 1000 };
  C.roll(t, 4, 4);                                  // the come bet travels to the 8
  eq(C.canRemove(t, 'comeOn:8'), 'Come bets stay until they resolve',
    'a travelled come bet is a contract bet');
  C.add(t, 'comeOn:8', 2000);                       // a put on top of it
  eq(C.amt(t, 'comeOn:8'), 3000, 'both sit on the number together');
  eq(C.canRemove(t, 'comeOn:8'), '', 'and now there is something to take down');
  r = C.remove(t, 'comeOn:8', 9999);
  eq(r.removed, 2000, 'only the put part comes down');
  eq(C.amt(t, 'comeOn:8'), 1000, 'the come bet stays');
  eq(C.canRemove(t, 'comeOn:8'), 'Come bets stay until they resolve', 'and is a contract bet again');

  // taking the whole put down takes its odds with it
  t = setup(); C.add(t, 'comeOn:8', 1000); C.add(t, 'comeOdds:8', 5000);
  r = C.remove(t, 'comeOn:8');
  eq(r.removed + (r.extra || 0), 6000, 'the flat and the odds both come back');
  eq(t.bets, {}, 'nothing left on the number');

  // clearing the table leaves a contract come bet behind
  t = setup(); t.bets = { come: 1000 };
  C.roll(t, 4, 4);
  C.add(t, 'comeOn:8', 2000); C.add(t, 'comeOdds:8', 10000);
  const back = C.removeAll(t);
  eq(back, 12000, 'the put and the odds come back');
  eq(t.bets, { 'comeOn:8': 1000 }, 'the contract come bet stays put');

  // money is never created: a put is funded, paid and settled like any bet
  const die = () => 1 + Math.floor(Math.random() * 6);
  for (let g = 0; g < 1500; g++) {
    const tt = C.newTable('craps'); tt.point = 6; tt.keepCome = Math.random() < 0.5;
    let bank = 10000000;
    const n = C.MODES.craps.points[Math.floor(Math.random() * 6)];
    const a = C.add(tt, 'comeOn:' + n, 1000); bank -= a.added;
    const o = C.add(tt, 'comeOdds:' + n, 1000 * Math.ceil(Math.random() * 5)); bank -= o.added;
    if (Math.random() < 0.4) { const cb = C.add(tt, 'come', 1000); bank -= cb.added; }
    /* run it until the seven, so a put that keeps getting hit is walked too */
    for (let i = 0; i < 25; i++) {
      if (Math.random() < 0.25) {
        const extra = C.add(tt, 'comeOn:' + n, 1000);
        if (extra.ok) bank -= extra.added;
      }
      const total = bank + C.onTable(tt);
      const rr = C.roll(tt, die(), die());
      bank += rr.back;
      eq(bank + C.onTable(tt) - total, rr.net, 'a put bet conserves the money on the table');
      /* what the table says is yours to take down is really there */
      Object.keys(tt.put || {}).forEach(function (k) {
        eq(tt.put[k] <= C.amt(tt, 'comeOn:' + k), true,
          'the removable part is never more than what is on the number');
      });
    }
  }
}

/* ---- come odds, audited against an independent oracle ------------------- */
{
  /* The unit tests above check the come-odds path by hand. This walks it
     randomly with the bets set to ride, and checks two things on every roll:
     that no money is created or destroyed, and that what the engine paid
     matches a payout re-derived from the table as it stood before the roll. */
  const TR = { 2:[6,1], 12:[6,1], 3:[3,1], 11:[3,1], 4:[2,1], 10:[2,1], 5:[3,2], 9:[3,2], 6:[6,5], 8:[6,5] };
  const times = (c, r) => Math.floor(c * r[0] / r[1]);
  const die = () => 1 + Math.floor(Math.random() * 6);
  let rolls = 0, audited = 0;
  for (const mode of ['craps', 'crapless']) {
    const pts = C.MODES[mode].points, dont = C.MODES[mode].dont;
    const t = C.newTable(mode); t.keepCome = true;
    let bank = 1e9;
    for (let i = 0; i < 60000; i++) {
      for (let j = 0; j < 2; j++) {
        const k = Math.random() < 0.5 ? 'come'
          : Math.random() < 0.7 ? 'comeOdds:' + pts[Math.floor(Math.random() * pts.length)]
          : ['pass', 'passOdds', 'dc', 'field'][Math.floor(Math.random() * 4)];
        const a = C.add(t, k, 100 * (1 + Math.floor(Math.random() * 30)));
        if (a.ok) bank -= a.added;
      }
      if (Math.random() < 0.02) bank += C.removeAll(t);
      if (Math.random() < 0.02) t.keepCome = !t.keepCome;
      if (Math.random() < 0.05 && t.bets.come) delete t.bets.come;   // taken down by hand

      const was = { bets: Object.assign({}, t.bets), point: t.point, held: t.comeOddsHeld || 0, keep: t.keepCome };
      const total = bank + C.onTable(t);
      const d1 = die(), d2 = die(), s = d1 + d2;
      const r = C.roll(t, d1, d2);
      bank += r.back;
      assert.strictEqual(bank + C.onTable(t) - total, r.net, 'come odds conservation ' + JSON.stringify({ was, s, r }));
      rolls++;

      let want = 0;
      for (const num of pts) {
        const flat = was.bets['comeOn:' + num] || 0, odds = was.bets['comeOdds:' + num] || 0;
        if (!flat) continue;
        const oddsLive = was.point !== null;          // come odds sit off on the come-out
        if (s === num) {
          want += flat + (was.keep ? 0 : flat);
          /* Odds that were off win nothing. They come back when the flat
             comes back, and ride with it when the flat rides. */
          if (odds) want += oddsLive ? times(odds, TR[num]) + (was.keep ? 0 : odds)
            : (was.keep ? 0 : odds);
        } else if (s === 7 && odds && !oddsLive) want += odds;
      }
      const box = was.bets.come || 0;
      const boxWins = dont ? (s === 7 || s === 11) : s === 7;
      const boxLoses = dont && (s === 2 || s === 3 || s === 12);
      if (box && boxWins) want += box + (was.keep ? 0 : box);
      if (was.held) {
        if (!box) want += was.held;                                  // nothing left to ride with
        else if (boxWins) want += was.keep ? 0 : was.held;
        else if (boxLoses) want += was.held;
        else want += Math.max(0, was.held - box * (C.MODES[mode].odds[s] || 0));
      }
      if (!Object.keys(was.bets).some(k => !/^come/.test(k))) {
        assert.strictEqual(r.back, want, 'come payout ' + JSON.stringify({ was, s, ev: r.ev, back: r.back, want }));
        audited++;
      }
      n += 2;
    }
  }
  assert.ok(audited > rolls / 4, 'the oracle should see a good share of the rolls');
}

console.log('all passed', n, 'asserts + 520k sim rolls');
