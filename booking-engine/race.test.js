const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createEngine}=require('./engine');
for (const first of ['guest','robin']){
  const loser=first==='guest'?'robin':'guest';
  for(const state of ['both empty','both held','winner held','loser held']){
    test(first+' wins when '+state,()=>{
      const db=createEngine();
      const a=db.read(0,9,14),b=db.read(0,9,15),t=db.read(1,2,9);
      if(state==='both held'||state==='winner held') assert.ok(db.reserve(a,first).ok);
      if(state==='both held'||state==='loser held') assert.ok(db.reserve(b,loser).ok);
      const hold=db.current(loser);
      const [win,fail]=db.compete(t,first);
      assert.equal(win.owner,first);
      assert.equal(win.draft.version,fail.draft.version);
      assert.equal(win.result.slot.version,t.version+1);
      assert.equal(win.result.slot.booking.owner,first);
      assert.equal(db.current(first).key,t.key);
      assert.equal(db.read(0,9,14).booking,null);
      assert.equal(fail.owner,loser);
      assert.equal(fail.result.reason,'changed');
      assert.deepEqual(db.current(loser),hold);
      if(hold)assert.equal(db.read(0,9,15).booking.owner,loser);
      assert.ok(!db.compete(t,loser));
      assert.ok(db.cancel(win.result.slot).ok);
      assert.equal(db.current(first),null);
      assert.deepEqual(db.current(loser),hold);
      assert.equal(db.compete(t,loser),null);
      const fresh=db.read(1,2,9);
      assert.equal(db.compete(fresh,loser)[0].owner,loser);
      assert.equal(db.current(loser).key,t.key);
      assert.equal(db.read(0,9,15).booking,null);
      db.reset();
      assert.equal(db.current(loser),null);
      assert.equal(db.current(first),null);
      assert.equal(db.compete(fresh,first),null);
    });
  }
}
test('one guest may not replace the other guest reservation',()=>{
 const db=createEngine();
 const a=db.reserve(db.read(0,9,14)).slot,b=db.reserve(db.read(0,9,15),'robin').slot;
 const t=db.read(1,2,9);
 assert.equal(db.reserve(t,'robin',a).ok,false);
 assert.equal(db.reserve(t,'guest',b).ok,false);
 assert.equal(db.compete(t,'staff'),null);
 assert.deepEqual(db.current(),a);
 assert.deepEqual(db.current('robin'),b);
 assert.equal(db.read(1,2,9).booking,null);
});
