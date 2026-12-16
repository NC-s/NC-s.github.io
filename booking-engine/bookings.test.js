const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createEngine,opening,closing,branches,days}=require('./engine');
const initial=db=>db.read(0,9,14);
function snapshot(db) {
  const list=[];
  for(let b=0;b<branches.length;b++)for(let d=0;d<days;d++)for(let h=opening;h<closing;h++){
    const s=db.read(b,d,h);
    list.push([s.key, s.booking?.owner, s.booking?.name]);
  }
  return list;
}
test('the guest can book, move across studios and cancel',()=>{
  const db=createEngine(),first=initial(db);
  const r=db.reserve(first);
  assert.ok(r.ok);
  assert.equal(db.current().key,first.key);
  assert.equal(initial(db).booking.name,'Alex Chan');
  const second=db.read(1,2,9);
  assert.equal(second.booking,null);
  const next=db.reserve(second,'guest',r.slot);
  assert.ok(next.ok);
  assert.equal(initial(db).booking,null);
  assert.equal(db.current().key,second.key);
  assert.ok(db.cancel(next.slot).ok);
  assert.equal(db.current(),null);
  assert.equal(db.read(1,2,9).booking,null);
});
for(const first of ['guest','staff'])test('simultaneous drafts, '+first+' commits first',()=>{
  const db=createEngine(),a=initial(db),b=initial(db);
  assert.ok(db.reserve(a,first).ok);
  assert.equal(db.reserve(b,first==='guest'?'staff':'guest').ok,false);
  assert.equal(initial(db).booking.owner,first);
  assert.equal(db.reserve(initial(db),'staff').ok,false);
});
test('a failed move preserves the current booking',()=>{
  const db=createEngine(), old=db.reserve(initial(db)).slot;
  const target=db.read(0,9,15);
  assert.ok(db.reserve(target,'staff').ok);
  assert.ok(!db.reserve(target,'guest',old).ok);
  assert.deepEqual(db.current(),old);
  assert.equal(initial(db).booking.owner,'guest');
});
test('the demo guest cannot hold two reservations',()=>{
  const db=createEngine();
  db.reserve(initial(db));
  assert.ok(!db.reserve(db.read(0,9,15)).ok);
  assert.equal(db.read(0,9,15).booking,null);
});
test('a draft is stale after a slot is booked and released, even when it is empty again',()=>{
  const db=createEngine(), s=initial(db);
  const old=db.reserve(s,'staff').slot;
  db.cancel(old);
  assert.ok(!db.reserve(s).ok);
  assert.ok(db.reserve(initial(db)).ok);
  assert.ok(!db.cancel(old).ok);
  assert.equal(initial(db).booking.owner,'guest');
});
test('reset restores the same sample dataset and invalidates outstanding drafts',()=>{
  const db=createEngine(), s=initial(db), data=snapshot(db);
  db.reserve(s);db.reset();
  assert.deepEqual(snapshot(db),data);
  assert.equal(db.current(),null);
  assert.ok(!db.reserve(s,'staff').ok);
});
test('invalid locations, dates and times are rejected without changing the schedule',()=>{
  const db=createEngine(), data=snapshot(db);
  for(const args of [[-1,0,10],[3,1,13],[0,-3,12],[0,21,12],[0,0,8],[0,0,18],[0,0,12.5]]){
    assert.throws(()=>db.read(...args),RangeError);
  }
  const manipulated={...initial(db),hour:15};
  assert.ok(!db.reserve(manipulated).ok);
  assert.deepEqual(snapshot(db),data);
});
