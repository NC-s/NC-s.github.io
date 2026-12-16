// This single-writer simulator runs the same booking rules in the browser and in Node.
// Multiple guests take snapshots together. The writer processes those snapshots in order.
(function (root) {
  'use strict'
  const branches = [
    { name: 'Sheung Wan', studio: 'The Loft', price: 480 },
    { name: 'Wan Chai', studio: 'The Atrium', price: 560 },
    { name: 'Tai Hang', studio: 'The Hideaway', price: 420 }
  ]
  const names = ['Mika W.', 'Jules F.', 'Rowan Y.', 'Suki K.', 'Marco C.', 'Zoë T.', 'Elliot S.', 'Nora L.', 'Luca M.', 'Jess H.', 'Amaya P.', 'Arthur L.', 'Toby O.', 'Katie Z.', 'Hazel T.', 'Eden K.']
  const kinds = ['Portrait', 'Product', 'Editorial', 'Lookbook']
  const guests = Object.freeze({
    guest: 'Alex Chan', robin: 'Robin Lee', kai: 'Kai Lo', tess: 'Tess Sun',
    niko: 'Niko Li', mina: 'Mina Lam', sam: 'Sam Yip', drew: 'Drew Lau'
  })
  const guestIds = Object.keys(guests)
  const days = 21
  const opening = 9, closing = 18
  const key = (branch, day, hour) => [branch, day, hour].join('/')
  const invalid = (b, d, h) => ![b,d,h].every(Number.isInteger) ||
    b < 0 || b >= branches.length || d < 0 || d >= days || h < opening || h >= closing
  const position = ({key, branch, day, hour}) => ({key, branch, day, hour})
  const fingerprint = s => s ? [s.key, s.epoch, s.version, s.branch, s.day, s.hour] : null

  function createEngine() {
    const records = new Map(), revisions = new Map(), customers = new Map()
    const holds = new Map(), queues = new Map(), tasks = new Map()
    const receipts = new Map(), updates = [], audit = []
    let epoch = 0, serial = 0

    const bump = slot => revisions.set(slot.key, (revisions.get(slot.key) || 0) + 1)
    function write(slot, data) {
      if (data) records.set(slot.key, {...position(slot), ...data})
      else records.delete(slot.key)
      bump(slot)
    }
    function read(branch, day, hour) {
      if (invalid(branch, day, hour)) throw new RangeError('Invalid studio time')
      const id = key(branch, day, hour)
      return {
        key: id, branch, day, hour, epoch, version: revisions.get(id) || 0,
        hold: holds.has(id) ? {...holds.get(id)} : null,
        waiting: [...(queues.get(id) || [])],
        booking: records.has(id) ? {...records.get(id)} : null
      }
    }
    function reset() {
      epoch++
      serial = 0
      for (const map of [records, revisions, customers, holds, queues, tasks, receipts]) map.clear()
      updates.length = audit.length = 0
      const times = [[9,12,16],[10,11,14,17],[9,13,16],[10,12,15],[11,14,16,17],[9,10,13,15],[11,12,16]]
      for (let b = 0; b < branches.length; b++) {
        for (let d = 0; d < days; d++) {
          const chosen = times[(d + 3*b + Math.floor(d/7)*2 + 5) % 7]
          for (const h of chosen) {
            if (b === 0 && d === 9 && h === 14) continue
            const kind = (d*5 + h + b) % 4
            write(read(b,d,h), {
              owner:'staff', name:names[(13*d + h + b) % names.length],
              kind:kinds[kind], colour:kind
            })
          }
        }
      }
    }
    function valid(s) {
      return s && !invalid(s.branch,s.day,s.hour) && s.key === key(s.branch,s.day,s.hour) &&
        s.epoch === epoch && s.version === (revisions.get(s.key) || 0)
    }
    const fresh = s => s ? read(s.branch,s.day,s.hour) : null
    const current = (id = 'guest') => fresh(customers.get(id))
    const pending = id => fresh(tasks.get(id))
    function log(event, owner, s, requestId = null, source = null) {
      if (!s || invalid(s.branch,s.day,s.hour)) return
      audit.push({
        sequence: audit.length + 1, at: Date.now(), event, owner, requestId,
        slot: position(s), source: source ? position(source) : null,
        expected: s.version, actual: revisions.get(s.key) || 0
      })
    }
    function notify(event, id, s) {
      updates.push({event, id, slot: position(s)})
      log(event, id, s)
    }
    function grant(s, id, event, now = Date.now()) {
      holds.set(s.key, {owner:id, until:now + 60000})
      tasks.set(id, position(s))
      bump(s)
      notify(event, id, s)
    }
    function promote(s, now) {
      const q = queues.get(s.key)
      if (!q?.length) return
      if (q.length === 1) queues.delete(s.key)
      else queues.set(s.key, q.slice(1))
      grant(fresh(s), q[0], 'offered', now)
    }
    function withdraw(id, event = 'left', now) {
      const s = pending(id)
      if (!s) return false
      tasks.delete(id)
      if (s.hold?.owner === id) {
        holds.delete(s.key)
        bump(s)
        notify(event === 'expired' ? event : 'released', id, s)
        promote(s, now)
      } else {
        const rest = s.waiting.filter(person => person !== id)
        if (!rest.length) queues.delete(s.key)
        else queues.set(s.key,rest)
        notify('left', id, s)
      }
      return true
    }
    function expire(now = Date.now()) {
      let changed = false
      for (const {owner, until} of [...holds.values()]) {
        if (now >= until) changed = withdraw(owner, 'expired', now) || changed
      }
      return changed
    }
    function request(s, id, queue = false) {
      expire()
      if (!valid(s) || !guestIds.includes(id) || tasks.has(id)) return false
      const occupant = records.get(s.key) || holds.get(s.key)
      if (queue) {
        if (!occupant || occupant.owner === id) return false
        queues.set(s.key, [...(queues.get(s.key) || []), id])
        tasks.set(id, position(s))
        notify('joined', id, s)
      } else {
        if (occupant) return false
        grant(s, id, 'held')
      }
      return true
    }
    function move(from, to) {
      expire()
      if (!valid(from) || !valid(to) || !records.has(from.key) || records.has(to.key) || holds.has(to.key)) {
        log('blocked', 'staff', to, null, from)
        return false
      }
      const {owner,name,kind,colour} = records.get(from.key)
      write(from, null)
      write(to, {owner,name,kind,colour})
      if (owner !== 'staff') customers.set(owner, position(to))
      log('moved', 'staff', to, null, from)
      promote(from)
      return true
    }

    // Values in these maps are replaced rather than mutated. A shallow savepoint
    // therefore covers the booking, both indexes, the FIFO queue and pending holds.
    function atomic(change) {
      const maps = [records, revisions, customers, holds, queues, tasks]
      const before = maps.map(map => new Map(map))
      const notices = updates.length, events = audit.length
      try {
        return change()
      } catch (error) {
        maps.forEach((map, i) => {
          map.clear()
          before[i].forEach((value, key) => map.set(key, value))
        })
        updates.length = notices
        audit.length = events
        throw error
      }
    }

    const simulateFailure = Symbol('before commit')
    function reserve(s, owner = 'guest', old = null, options = {}) {
      if (!guestIds.includes(owner) && owner !== 'staff') return {ok:false, reason:'owner'}
      let requestId = options.requestId
      if (requestId === undefined) {
        do {
          requestId = 'R' + String(++serial).padStart(3,'0')
        } while (receipts.has(JSON.stringify([owner, requestId])))
      }
      if (typeof requestId !== 'string' || !requestId) return {ok:false, reason:'key'}
      const id = JSON.stringify([owner, requestId])
      const payload = JSON.stringify([fingerprint(s), fingerprint(old)])
      const receipt = receipts.get(id)
      // Replay the original response even when the live calendar has since changed.
      if (receipt) {
        if (receipt.payload !== payload) {
          log('mismatch', owner, s, requestId, old)
          return {ok:false, reason:'key', requestId}
        }
        log('replayed', owner, s, requestId, old)
        return {...structuredClone(receipt.result), replayed:true}
      }

      expire()
      const held = customers.get(owner)
      function finish(result, event) {
        const response = {...result, requestId}
        receipts.set(id, {payload, result:structuredClone(response)})
        log(event, owner, s, requestId, old)
        return response
      }
      if (!valid(s) || records.has(s.key) || (holds.has(s.key) && holds.get(s.key).owner !== owner)) {
        return finish({ok:false, reason:'changed'}, 'blocked')
      }
      if ((held?.key || null) !== (old?.key || null) || (old && (!valid(old) || owner === 'staff'))) {
        return finish({ok:false, reason:'original'}, 'blocked')
      }
      try {
        atomic(() => {
          if (holds.delete(s.key)) tasks.delete(owner)
          if (old) write(old, null)
          write(s, owner === 'staff'
            ? {owner, name:'Walk-in', kind:'Walk-in', colour:1}
            : {owner, name:guests[owner], kind:'Guest', colour:owner === 'guest' ? 4 : 5})
          if (owner !== 'staff') customers.set(owner, position(s))
          if (old) promote(old)
          if (options.failBeforeCommit) throw simulateFailure
        })
      } catch (error) {
        if (error !== simulateFailure) throw error
        // No final receipt on a transient failure. The same request may retry.
        log('rollback', owner, s, requestId, old)
        return {ok:false, reason:'rollback', requestId}
      }
      return finish({ok:true, slot:fresh(s)}, old ? 'moved' : 'confirmed')
    }
    function cancel(s) {
      if (!valid(s) || !records.has(s.key)) return {ok:false, reason:'changed'}
      const id = records.get(s.key).owner
      customers.delete(id)
      write(s, null)
      log('cancelled', id, s)
      promote(s)
      return {ok:true}
    }
    function compete(target, first, count = 2, failFirst = false) {
      expire()
      if (!Number.isInteger(count) || count < 2 || count > guestIds.length) return null
      const ids = guestIds.slice(0, count)
      if (!ids.includes(first) || !valid(target) || records.has(target.key) || holds.has(target.key)) return null
      const order = [first, ...ids.filter(id => id !== first)]
      // All reads precede the first write. No real sockets or server are involved.
      const attempts = order.map(owner => ({owner, old:current(owner), draft:fresh(target)}))
      attempts.forEach((a, index) => {
        const before = fresh(target).version
        a.result = reserve(a.draft, a.owner, a.old, {failBeforeCommit:failFirst && index === 0})
        a.before = before
        a.after = fresh(target).version
      })
      return attempts
    }
    reset()
    return {
      read, reserve, cancel, current, reset, compete, request, withdraw, pending, expire, move,
      drain: () => updates.splice(0),
      audit: () => structuredClone(audit)
    }
  }
  const api = {branches, guests, days, opening, closing, createEngine}
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.Sunroom = api
})(typeof globalThis !== 'undefined' ? globalThis : this)
