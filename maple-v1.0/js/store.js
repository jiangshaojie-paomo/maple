/* 数据层：localStorage 封装，便于后期替换为 IndexedDB */
const Store = (function () {
  const KEY = 'MAPLE_ANIM_V2';
  let db = load();

  function load() {
    try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch (e) {}
    return { animals: [], updatedAt: Date.now() };
  }
  function persist() { db.updatedAt = Date.now(); localStorage.setItem(KEY, JSON.stringify(db)); }
  function uid() { return 'A' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  return {
    all() { return db.animals.slice(); },
    get(id) { return db.animals.find(a => a.id === id); },
    add(data) {
      const a = Object.assign(
        { id: uid(), createdAt: Date.now(), status: 'pending', modelTime: null, records: {} },
        data
      );
      db.animals.push(a); persist(); return a;
    },
    update(id, patch) { const a = this.get(id); if (a) { Object.assign(a, patch); persist(); } return a; },
    setRecord(id, key, rec) {
      const a = this.get(id); if (!a) return;
      a.records = a.records || {};
      a.records[key] = Object.assign({ done: true, time: Date.now() }, rec);
      persist(); return a;
    },
    remove(id) { db.animals = db.animals.filter(a => a.id !== id); persist(); },
    removeMany(ids) { const s = new Set(ids); db.animals = db.animals.filter(a => !s.has(a.id)); persist(); },
    export() { return JSON.stringify(db, null, 2); },
    import(json) {
      const d = JSON.parse(json);
      if (!d || !Array.isArray(d.animals)) throw new Error('格式不正确');
      db = d; persist();
    },
    clear() { db = { animals: [], updatedAt: Date.now() }; persist(); }
  };
})();