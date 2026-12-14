const test=require('node:test'),assert=require('node:assert/strict'),{History,Recovery}=require('../js/work-history');
test('undo redo and branching',()=>{const h=new History();h.record('a');h.record('b');h.record('c');assert.equal(h.undo(),'b');assert.equal(h.redo(),'c');h.undo();h.record('d');assert.equal(h.canRedo,false);assert.equal(h.undo(),'b')});
test('duplicate snapshots ignored',()=>{const h=new History();h.record('a');assert.equal(h.record('a'),false);assert.equal(h.canUndo,false)});
test('entry and byte limits',()=>{const h=new History({maxEntries:3,maxBytes:8});for(const s of ['aa','bb','cc'])h.record(s);assert.deepEqual(h.entries,['bb','cc']);assert.equal(h.size,8);assert.equal(h.undo(),'bb');assert.equal(h.undo(),null)});
test('oversize state clears invalid undo chain',()=>{const h=new History({maxBytes:4});h.record('a');assert.equal(h.record('long'),false);assert.equal(h.current,null);assert.equal(h.canUndo,false)});
test('reset discards redo state',()=>{const h=new History();h.record('a');h.record('b');h.undo();h.reset();assert.equal(h.canRedo,false);assert.equal(h.size,0)});
test('storage rejects oversize and missing IndexedDB',async()=>{const r=new Recovery({indexedDB:null,maxBytes:4});await assert.rejects(r.save('x','long'),/limite/);await assert.rejects(r.list(),/indisponível/)});
