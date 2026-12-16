const {test} = require('node:test')
const assert = require('node:assert/strict')
const {createEngine, guests} = require('./engine')

const target = db => db.read(0,9,14)
const second = db => db.read(0,9,15)
const customers = Object.keys(guests)

for (const count of [2,3,5,8]) {
  for (const rollback of [false,true]) {
    test(count + ' shared snapshots, first write ' + (rollback ? 'fails' : 'commits'), () => {
      for (const first of customers.slice(0,count)) {
        const db = createEngine()
        const results = db.compete(target(db), first, count, rollback)
        const winner = rollback ? results[1].owner : first
        assert.equal(results.length, count)
        assert.equal(results[0].owner, first)
        assert.ok(results.every(a => a.draft.version === 0))
        assert.equal(results.filter(a => a.result.ok).length, 1)
        assert.equal(results.filter(a => a.result.reason === 'rollback').length, Number(rollback))
        assert.equal(target(db).version, 1)
        assert.equal(target(db).booking.owner, winner)
        for (const guest of customers) {
          assert.equal(Boolean(db.current(guest)), guest === winner)
        }
        assert.equal(db.audit().length, count)
        assert.equal(new Set(db.audit().map(a => a.requestId)).size, count)
      }
    })
  }
}

test('rollback restores both slots, the customer index, the queue and the unexpired hold', () => {
  const db = createEngine()
  assert.ok(db.reserve(target(db)).ok)
  assert.ok(db.request(target(db), 'robin', true))
  assert.ok(db.request(second(db), 'guest'))
  const old = target(db), held = second(db)
  db.drain()
  const requestId = 'attempt-A'
  const failed = db.reserve(held, 'guest', old, {requestId, failBeforeCommit:true})
  assert.equal(failed.reason, 'rollback')
  assert.deepEqual(target(db),old)
  assert.deepEqual(second(db),held)
  assert.deepEqual(db.pending('robin'),old)
  assert.deepEqual(db.pending('guest'),held)
  assert.deepEqual(db.current('guest'),old)
  assert.deepEqual(db.drain(),[])
  assert.deepEqual(db.audit().map(a => a.event),['confirmed','joined','held','rollback'])
  const success = db.reserve(held, 'guest', old, {requestId})
  assert.ok(success.ok)
  assert.equal(db.pending('guest'),null)
  assert.equal(db.pending('robin').hold.owner,'robin')
  assert.equal(db.current('guest').key,held.key)
  assert.deepEqual(db.drain().map(a => a.event),['offered'])
})

test('resending an accepted request after cancellation returns the old receipt without rebooking', () => {
  const db = createEngine()
  const draft = target(db), options = {requestId:'A'}
  const result = db.reserve(draft, 'guest', null, options)
  assert.ok(db.cancel(result.slot).ok)
  result.slot.booking.name = 'Edited copy'
  const replay = db.reserve(draft,'guest',null,options)
  assert.ok(replay.ok && replay.replayed)
  assert.equal(replay.slot.booking.name,guests.guest)
  assert.equal(target(db).booking,null)
  assert.equal(target(db).version,2)
  assert.deepEqual(db.audit().map(a => a.event), ['confirmed','cancelled','replayed'])
})

test('keys are scoped to the guest and cannot be reused for a different payload', () => {
  const db = createEngine(), options = {requestId:'R001'}
  assert.ok(db.reserve(target(db),'guest',null,options).ok)
  const mismatch = db.reserve(second(db),'guest',null,options)
  assert.equal(mismatch.reason,'key')
  assert.equal(second(db).booking,null)
  assert.ok(db.reserve(second(db),'robin',null,options).ok)
  assert.equal(db.audit()[1].event,'mismatch')
  const moved = db.reserve(db.read(1,2,9),'guest',db.current('guest'))
  assert.ok(moved.ok)
  assert.notEqual(moved.requestId,options.requestId)
})

test('a rejected request is replayable without writing into a newly reopened slot', () => {
  const db = createEngine()
  const [winner,other] = db.compete(target(db),'guest')
  assert.ok(db.cancel(winner.result.slot).ok)
  const replay = db.reserve(other.draft,other.owner,other.old,{requestId:other.result.requestId})
  assert.ok(replay.replayed)
  assert.equal(replay.reason,'changed')
  assert.equal(target(db).booking,null)
})

test('invalid races never change the calendar or append a successful audit event', () => {
  const db = createEngine()
  for (const count of [1,2.4,9,NaN]) assert.equal(db.compete(target(db),'guest',count),null)
  assert.equal(db.compete(target(db),'kai',2),null)
  assert.deepEqual(db.audit(),[])
  assert.equal(target(db).version,0)
})

test('readers cannot mutate the audit history and reset discards receipts', () => {
  const db = createEngine(), options = {requestId:'A'}
  const draft = target(db)
  db.reserve(draft,'guest',null,options)
  const copy = db.audit()
  copy[0].slot.day = -1
  assert.equal(db.audit()[0].slot.day,9)
  db.reset()
  assert.deepEqual(db.audit(),[])
  const result = db.reserve(target(db),'guest',null,options)
  assert.ok(result.ok)
  assert.equal(result.replayed,undefined)
  assert.equal(db.audit().length,1)
})
