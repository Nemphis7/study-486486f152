/* iPad app: import the Library pack once and keep it on this device (IndexedDB).
   The service worker (sw.js) serves the stored files under lib/, so Library pages,
   module links, glossary flashcards and files open inside the app, offline.
   Nothing is uploaded anywhere: the pack is read from the iPad's own Files app. */
(function () {
  'use strict';
  var DB = 'cfa-library', VER = 1;
  function openDB() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open(DB, VER);
      r.onupgradeneeded = function () { var d = r.result; if (!d.objectStoreNames.contains('files')) d.createObjectStore('files'); if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta'); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  function tx(db, store, mode, fn) {
    return new Promise(function (res, rej) { var t = db.transaction(store, mode); var out = fn(t.objectStore(store)); t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); }; t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error || new Error('aborted')); }; });
  }
  function getMeta(k) { return openDB().then(function (db) { return tx(db, 'meta', 'readonly', function (s) { return s.get(k); }); }); }
  var TYPES = { html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', pdf: 'application/pdf', md: 'text/plain; charset=utf-8', txt: 'text/plain; charset=utf-8', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', zip: 'application/zip', csv: 'text/csv', json: 'application/json', ipynb: 'application/json', py: 'text/plain; charset=utf-8' };
  function typeOf(p) { var e = (p.split('.').pop() || '').toLowerCase(); return TYPES[e] || 'application/octet-stream'; }
  function fmtMB(n) { return (n / 1048576).toFixed(0) + ' MB'; }

  /* Reads the zip as a stream and writes files in batches, so a 100+ MB pack does not have to sit in memory at once. */
  function importPack(file, onProgress) {
    return openDB().then(function (db) {
      return tx(db, 'files', 'readwrite', function (s) { s.clear(); }).then(function () { return tx(db, 'meta', 'readwrite', function (s) { s.delete('installed'); }); }).then(function () {
        return new Promise(function (resolve, reject) {
          var batch = [], pending = Promise.resolve(), count = 0, bytes = 0, read = 0, failed = null, seenData = false;
          function flush() { var b = batch; batch = []; if (!b.length) return pending; pending = pending.then(function () { return tx(db, 'files', 'readwrite', function (s) { b.forEach(function (x) { s.put({ blob: x.blob, type: x.type }, x.key); }); }); }); return pending; }
          var uz = new fflate.Unzip(function (f) {
            var name = f.name.replace(/\\/g, '/');
            var m = name.match(/(?:^|\/)(Library|_data)\/(.+)$/);
            if (!m || name.slice(-1) === '/') { f.start(); f.ondata = function () {}; return; }
            var key = 'lib/' + (m[1] === '_data' ? '_data/' : '') + m[2];
            if (m[1] === '_data') seenData = true;
            var chunks = [];
            f.ondata = function (err, chunk, final) {
              if (err) { failed = err; return; }
              if (chunk && chunk.length) chunks.push(chunk);
              if (final) { var blob = new Blob(chunks, { type: typeOf(key) }); bytes += blob.size; count++; batch.push({ key: key, blob: blob, type: typeOf(key) }); if (batch.length >= 40) flush(); }
            };
            f.start();
          });
          uz.register(fflate.UnzipInflate);
          var reader = file.stream().getReader();
          (function pump() {
            reader.read().then(function (r) {
              if (failed) return reject(failed);
              if (r.done) { uz.push(new Uint8Array(0), true); return flush().then(function () { if (!count) throw new Error('This file is not a Library pack (no Library folder inside).'); var info = { at: new Date().toISOString(), count: count, bytes: bytes, data: seenData, name: file.name }; return tx(db, 'meta', 'readwrite', function (s) { s.put(info, 'installed'); }).then(function () { resolve(info); }); }).catch(reject); }
              read += r.value.length; uz.push(r.value);
              onProgress(read / file.size, count);
              (batch.length >= 40 ? flush() : Promise.resolve()).then(pump, reject);
            }, reject);
          })();
        });
      });
    });
  }
  function removePack() { return openDB().then(function (db) { return tx(db, 'files', 'readwrite', function (s) { s.clear(); }).then(function () { return tx(db, 'meta', 'readwrite', function (s) { s.delete('installed'); }); }); }); }

  window.renderLibBox = function (box) {
    if (!box) return;
    if (!('indexedDB' in window) || !window.fflate || !(window.Blob && Blob.prototype.stream)) { box.innerHTML = '<p class="muted">This browser cannot store the Library. Open the app from the Home Screen icon in Safari on iPadOS 15 or newer.</p>'; return; }
    box.innerHTML = '<p class="muted">Checking…</p>';
    getMeta('installed').then(function (info) {
      var on = !!info && !!navigator.serviceWorker && !!navigator.serviceWorker.controller;
      box.innerHTML = (info ? '<p><b>Library installed</b> on this device: ' + info.count + ' files, ' + fmtMB(info.bytes) + ', added ' + new Date(info.at).toLocaleDateString() + '.' + (on ? '' : ' <span class="muted">Close and reopen the app once to activate it.</span>') + '</p>' :
        '<p>Add the Library once and everything opens inside this app, offline: each module page, the LOS checklists, 1,528 glossary flashcards, prerequisites, Practical Skills Modules and topic files. It stays on this iPad only; nothing is uploaded.</p><p class="muted">Download the file <b>CFA Library pack.zip</b> to the Files app first (from the Claude project, or copy it from your PC). Do not unzip it.</p>') +
        '<div class="row wrap"><label class="btnlike">' + (info ? 'Replace Library' : 'Add Library') + ' <input type="file" id="libfile" accept=".zip,application/zip" hidden></label>' + (info ? '<button class="ghost bad" id="librm">Remove Library</button>' : '') + '</div>' +
        '<div id="libprog" class="hide"><div class="pbar"><i style="width:0%"></i></div><p class="muted" id="libmsg"></p></div>';
      var inp = box.querySelector('#libfile');
      inp.onchange = function () {
        var f = inp.files && inp.files[0]; if (!f) return;
        var prog = box.querySelector('#libprog'), bar = prog.querySelector('i'), msg = box.querySelector('#libmsg');
        prog.classList.remove('hide'); box.querySelectorAll('label,button').forEach(function (b) { b.style.pointerEvents = 'none'; b.style.opacity = .5; });
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
        msg.textContent = 'Reading ' + f.name + ' (' + fmtMB(f.size) + ')… keep the app open.';
        importPack(f, function (p, n) { bar.style.width = Math.round(p * 100) + '%'; msg.textContent = 'Storing the Library: ' + Math.round(p * 100) + '% · ' + n + ' files. Keep the app open.'; })
          .then(function (info) { bar.style.width = '100%'; msg.innerHTML = '<b>Done.</b> ' + info.count + ' files stored on this iPad. Restarting the app…'; setTimeout(function () { location.reload(); }, 1500); })
          .catch(function (e) { msg.innerHTML = '<b>That did not work:</b> ' + String(e && e.message || e).replace(/[<>&]/g, '') + '. If the iPad is short on space, free some up and try again.'; box.querySelectorAll('label,button').forEach(function (b) { b.style.pointerEvents = ''; b.style.opacity = ''; }); });
      };
      var rm = box.querySelector('#librm');
      if (rm) rm.onclick = function () { rm.textContent = 'Tap again to remove'; rm.onclick = function () { removePack().then(function () { location.reload(); }); }; };
    }).catch(function () { box.innerHTML = '<p class="muted">Could not open the Library storage on this device.</p>'; });
  };

  /* Library links open inside the app (no new window in Home Screen mode). */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="lib/"]');
    if (a && a.target === '_blank') { e.preventDefault(); location.href = a.getAttribute('href'); }
  }, true);
})();
