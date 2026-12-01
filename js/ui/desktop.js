/**
 * 電腦版專用畫面：登入（第一次使用建立管理員）、帳號選單、使用者與權限、外部資料庫連線、
 * 公司設定、備份還原、檢查更新、操作紀錄。線上版不會用到（沒有帳號，資料都在自己的瀏覽器）。
 */
(function (global) {
  'use strict';
  const { $, h } = UI;
  const P = Platform;
  const LV = ['無', '查詢', '維護'];

  const Desktop = {};
  let onLogin = null;

  Desktop.start = async function (o) {
    onLogin = o.onLogin;
    P.onLoggedOut = () => { if (P.user) { P.user = null; showLogin('連線逾時或已登出，請重新登入'); } };
    // 等資料庫啟動（第一次約 10～30 秒，要建立資料庫）
    const cover = h('div', { class: 'login-back' }, h('div', { class: 'login-box' },
      h('img', { src: 'icons/icon-192.png', width: 84, height: 84, alt: '' }),
      h('h2', {}, '資料助秘積木工具'),
      h('p', { class: 'wait' }, h('span', { class: 'spin' }), ' 正在啟動內建資料庫，請稍候…'),
      h('p', { class: 'hint' }, '第一次開啟要建立資料庫，大約需要 10～30 秒。')));
    document.body.append(cover);
    for (;;) {
      try {
        P.state = await P.get('state');
        if (P.state.error) { cover.querySelector('.wait').textContent = '❌ ' + P.state.error; return; }
        if (P.state.ready) break;
      } catch (e) { /* 伺服器還沒好 */ }
      await new Promise((r) => setTimeout(r, 700));
    }
    cover.remove();
    if (P.sid && P.state.user) { P.user = P.state.user; loggedIn(); return; }
    showLogin();
  };

  function showLogin(msg) {
    const first = !P.state.has_users;
    const uid = h('input', { type: 'text', value: first ? 'admin' : (P.state.last_user || ''), autocomplete: 'username' });
    const name = h('input', { type: 'text', value: first ? '系統管理員' : '' });
    const pw = h('input', { type: 'password', autocomplete: first ? 'new-password' : 'current-password' });
    const pw2 = h('input', { type: 'password', autocomplete: 'new-password' });
    const err = h('p', { class: 'err' }, msg || '');
    const btn = h('button', { class: 'primary big' }, first ? '建立管理員並登入' : '登入');
    const back = h('div', { class: 'login-back' }, h('form', { class: 'login-box', onsubmit: (e) => { e.preventDefault(); go(); } },
      h('img', { src: 'icons/icon-192.png', width: 84, height: 84, alt: '' }),
      h('h2', {}, '資料助秘積木工具'),
      first ? h('p', { class: 'hint' }, '第一次使用：請建立「系統管理員」帳號。之後可以在帳號選單新增老師、學生等使用者並設定權限。') : null,
      h('label', {}, '帳號', uid),
      first ? h('label', {}, '姓名', name) : null,
      h('label', {}, '密碼', pw),
      first ? h('label', {}, '再輸入一次密碼', pw2) : null,
      err, btn,
      h('p', { class: 'credit' }, 'v' + P.state.version + '　' + P.state.credit)));
    document.body.append(back);
    setTimeout(() => (first || !uid.value ? uid : pw).focus(), 50);
    async function go() {
      err.textContent = '';
      if (first && pw.value !== pw2.value) { err.textContent = '兩次輸入的密碼不一樣'; return; }
      btn.disabled = true;
      try {
        const r = await P.api(first ? 'setup' : 'login', { uid: uid.value.trim(), name: name.value.trim(), pw: pw.value });
        P.setSession(r.session);
        P.user = r.user;
        P.state = await P.get('state');
        back.remove();
        loggedIn();
      } catch (e) { err.textContent = e.message; btn.disabled = false; }
    }
  }

  function loggedIn() {
    const b = $('#btnUser');
    b.hidden = false;
    b.textContent = '👤 ' + P.user.name;
    b.title = `${P.user.name}（${P.user.uid}）${P.user.is_admin ? '・系統管理員' : '・' + (P.user.role || '')}`;
    b.onclick = (e) => UI.menu(e.currentTarget, [
      { text: '👥 使用者與權限…', run: users, hidden: !P.can('SYS', 1) },
      { text: '🔗 外部資料庫連線…', run: conns, hidden: !P.can('SYS', 1) },
      { text: '🏢 公司設定（發票賣方）…', run: company, hidden: !P.can('SYS', 1) },
      { text: '🗄 備份資料庫', run: backup, hidden: !P.can('SYS', 2) },
      { text: '♻ 還原資料庫…', run: restore, hidden: !P.can('SYS', 2) },
      { text: '📜 操作紀錄…', run: audit, hidden: !P.can('SYS', 1) },
      null,
      { text: '🔄 檢查更新', run: () => Desktop.checkUpdate(false) },
      { text: '🔑 修改密碼…', run: changePw },
      { text: '🚪 登出', run: logout },
    ]);
    // 發票預覽的賣方：公司設定
    const c = P.state.company || {};
    if (global.dab && dab.preview) dab.preview.seller = { name: c.name || '', ubn: c.ubn || '' };
    if (onLogin) onLogin();
    setTimeout(() => Desktop.checkUpdate(true), 5000);
  }

  async function logout() {
    try { await P.api('logout'); } catch (e) { /* */ }
    P.setSession(''); P.user = null;
    location.reload();
  }

  function changePw() {
    const o = h('input', { type: 'password' }), n = h('input', { type: 'password' }), n2 = h('input', { type: 'password' });
    UI.dialog({
      title: '🔑 修改密碼', width: '380px',
      body: h('div', { class: 'form' }, h('label', {}, '舊密碼', o), h('label', {}, '新密碼（至少 6 個字）', n), h('label', {}, '再輸入一次', n2)),
      buttons: [{ text: '取消' }, {
        text: '修改', cls: 'primary', onclick: async () => {
          if (n.value !== n2.value) { UI.toast('兩次輸入的新密碼不一樣', 'err'); return false; }
          try { await P.api('password', { old: o.value, new: n.value }); UI.toast('密碼已修改', 'ok'); } catch (e) { UI.toast(e.message, 'err'); return false; }
        },
      }],
    });
  }

  // ------------------------------------------------------------ 使用者與權限
  async function users() {
    let rows;
    try { rows = await P.get('users'); } catch (e) { UI.toast(e.message, 'err'); return; }
    const box = h('div', {});
    const draw = () => {
      box.innerHTML = '';
      const t = h('table', { class: 'grid' }, h('thead', {}, h('tr', {}, h('th', {}, '帳號'), h('th', {}, '姓名'), h('th', {}, '角色'),
        ...P.state.funcs.map((f) => h('th', { title: f.desc }, f.name)), h('th', {}, '最近登入'), h('th', {}, ''))));
      const tb = h('tbody');
      rows.forEach((u) => tb.append(h('tr', { class: u.active ? '' : 'off' },
        h('td', {}, u.uid), h('td', {}, u.name), h('td', {}, u.is_admin ? '系統管理員' : u.role),
        ...P.state.funcs.map((f) => h('td', { class: 'c' }, u.is_admin ? '維護' : LV[u.perms[f.id] || 0])),
        h('td', {}, u.last_login || '—'),
        h('td', {}, P.can('SYS', 2) ? h('button', { class: 'mini', onclick: () => edit(u) }, '修改') : null))));
      t.append(tb);
      box.append(t);
    };
    const reload = async () => { rows = await P.get('users'); draw(); };
    function edit(u) {
      const isNew = !u;
      u = u || { uid: '', name: '', role: '學生／學習者', dept: '', is_admin: 0, active: 1, perms: { ...P.state.roles['學生／學習者'] } };
      const perms = { ...u.perms };
      const uid = h('input', { type: 'text', value: u.uid, readonly: !isNew });
      const name = h('input', { type: 'text', value: u.name });
      const dept = h('input', { type: 'text', value: u.dept || '', placeholder: '例如：三年二班、業務部' });
      const role = h('select', {}, Object.keys(P.state.roles).map((r) => h('option', { value: r }, r)));
      role.value = u.is_admin ? '系統管理員' : (P.state.roles[u.role] ? u.role : '學生／學習者');
      const active = h('input', { type: 'checkbox', checked: !!u.active });
      const pw = h('input', { type: 'password', placeholder: isNew ? '至少 6 個字' : '不修改請留空白' });
      const pt = h('table', { class: 'grid perm' });
      const drawPerms = () => {
        pt.innerHTML = '';
        pt.append(h('tr', {}, h('th', {}, '功能'), h('th', {}, '說明'), ...LV.map((l) => h('th', {}, l))));
        P.state.funcs.forEach((f) => pt.append(h('tr', {}, h('td', {}, h('b', {}, f.name)), h('td', { class: 'hint' }, f.desc),
          ...[0, 1, 2].map((lv) => h('td', { class: 'c' }, h('input', {
            type: 'radio', name: 'p_' + f.id, checked: (perms[f.id] || 0) === lv, disabled: role.value === '系統管理員',
            onchange: () => { perms[f.id] = lv; },
          }))))));
      };
      role.onchange = () => { Object.assign(perms, P.state.roles[role.value]); drawPerms(); };
      drawPerms();
      UI.dialog({
        title: isNew ? '➕ 新增使用者' : '✏ 修改使用者', width: '760px',
        body: h('div', { class: 'form two' },
          h('label', {}, '帳號', uid), h('label', {}, '姓名', name), h('label', {}, '角色範本', role), h('label', {}, '部門／班級', dept),
          h('label', {}, isNew ? '密碼' : '重設密碼', pw), h('label', { class: 'chk' }, active, ' 啟用'),
          h('div', { class: 'full' }, h('p', { class: 'hint' }, '選角色範本會自動帶入權限，也可以逐項調整。「查詢」＝可以看、可以用；「維護」＝可以新增、修改、刪除。'), pt)),
        buttons: [
          !isNew ? { text: '刪除', cls: 'danger', onclick: async () => { if (!(await UI.confirm(`確定刪除使用者 ${u.uid}？（有操作紀錄的帳號請改成「停用」）`, '刪除'))) return false; try { await P.api('user_delete', { uid: u.uid }); await reload(); } catch (e) { UI.toast(e.message, 'err'); return false; } } } : null,
          { text: '取消' },
          {
            text: '儲存', cls: 'primary', onclick: async () => {
              try {
                await P.api('user_save', { is_new: isNew, uid: uid.value.trim(), name: name.value.trim(), role: role.value, dept: dept.value,
                  is_admin: role.value === '系統管理員', active: active.checked ? 1 : 0, perms, pw: pw.value });
                UI.toast('已儲存', 'ok'); await reload();
              } catch (e) { UI.toast(e.message, 'err'); return false; }
            },
          }].filter(Boolean),
      });
    }
    draw();
    UI.dialog({
      title: '👥 使用者與權限', width: '940px', body: box,
      buttons: [P.can('SYS', 2) ? { text: '➕ 新增使用者', cls: 'primary', onclick: () => { edit(null); return false; } } : null, { text: '關閉' }].filter(Boolean),
    });
  }

  // ------------------------------------------------------------ 外部資料庫連線（例如資料助秘進銷存、會計、人事）
  const PRESETS = [
    ['資料助秘服飾業進銷存', 3318, 'zms_inventory'], ['資料助秘一般公司會計', 3338, 'zms_accounting'],
    ['資料助秘一般公司進銷存', 3358, 'zms_general_inventory'], ['資料助秘人事薪資差勤', 3378, 'zms_hr'],
    ['資料助秘進出口貿易', 3418, 'zms_exim'],
  ];
  async function conns() {
    let rows;
    try { rows = await P.get('conns'); } catch (e) { UI.toast(e.message, 'err'); return; }
    const box = h('div', {});
    const draw = () => {
      box.innerHTML = '';
      box.append(h('p', { class: 'hint' }, '在這裡設定其他 MariaDB（例如資料助秘進銷存、會計、人事差勤）的連線。積木用「使用資料庫連線 [名稱]」就能查詢，帳號密碼只存在這台電腦，不會出現在積木或網頁裡。建議用「只有 SELECT 權限」的帳號並勾選唯讀。'));
      const t = h('table', { class: 'grid' }, h('tr', {}, h('th', {}, '名稱'), h('th', {}, '主機:埠'), h('th', {}, '資料庫'), h('th', {}, '帳號'), h('th', {}, '唯讀'), h('th', {}, '說明'), h('th', {}, '')));
      if (!rows.length) t.append(h('tr', {}, h('td', { colspan: 7, class: 'c hint' }, '（還沒有設定任何外部連線）')));
      rows.forEach((c) => t.append(h('tr', {}, h('td', {}, h('b', {}, c.name)), h('td', {}, c.host + ':' + c.port), h('td', {}, c.dbname), h('td', {}, c.user),
        h('td', { class: 'c' }, c.readonly ? '✔' : ''), h('td', {}, c.note), h('td', {}, P.can('SYS', 2) ? h('button', { class: 'mini', onclick: () => edit(c) }, '修改') : null))));
      box.append(t);
    };
    const reload = async () => { rows = await P.get('conns'); draw(); };
    function edit(c) {
      const isNew = !c;
      c = c || { name: '', host: '127.0.0.1', port: 3306, user: '', password: '', dbname: '', readonly: 1, note: '' };
      const f = {};
      ['name', 'host', 'port', 'user', 'password', 'dbname', 'note'].forEach((k) => { f[k] = h('input', { type: k === 'password' ? 'password' : (k === 'port' ? 'number' : 'text'), value: c[k] }); });
      f.readonly = h('input', { type: 'checkbox', checked: !!c.readonly });
      const preset = h('select', { onchange: () => { const p = PRESETS[preset.value]; if (p) { f.name.value = f.name.value || p[0].replace('資料助秘', ''); f.port.value = p[1]; f.dbname.value = p[2]; f.note.value = p[0]; } } },
        h('option', { value: '' }, '（快速帶入資料助秘系統的預設值…）'), PRESETS.map((p, i) => h('option', { value: i }, `${p[0]}（埠 ${p[1]}）`)));
      const msg = h('p', { class: 'hint' });
      const data = () => ({ name: f.name.value.trim(), host: f.host.value.trim(), port: Number(f.port.value), user: f.user.value.trim(), password: f.password.value, dbname: f.dbname.value.trim(), readonly: f.readonly.checked ? 1 : 0, note: f.note.value });
      UI.dialog({
        title: isNew ? '➕ 新增資料庫連線' : '✏ 修改資料庫連線', width: '620px',
        body: h('div', { class: 'form two' },
          h('div', { class: 'full' }, preset),
          h('label', {}, '連線名稱（積木裡用）', f.name), h('label', {}, '資料庫名稱', f.dbname),
          h('label', {}, '主機', f.host), h('label', {}, '連接埠', f.port),
          h('label', {}, 'MariaDB 帳號', f.user), h('label', {}, '密碼', f.password),
          h('label', { class: 'chk full' }, f.readonly, ' 唯讀（積木只能查詢，不能新增修改刪除）'),
          h('label', { class: 'full' }, '說明', f.note),
          h('div', { class: 'full' }, h('p', { class: 'hint' }, '資料助秘各系統內建資料庫的 root 密碼在該系統的資料夾 settings.json 裡；建議請管理員另外建一個只能 SELECT 的帳號給積木工具用。'), msg)),
        buttons: [
          !isNew ? { text: '刪除', cls: 'danger', onclick: async () => { if (!(await UI.confirm(`確定刪除連線「${c.name}」？`, '刪除'))) return false; try { await P.api('conn_delete', { name: c.name }); await reload(); } catch (e) { UI.toast(e.message, 'err'); return false; } } } : null,
          { text: '🔌 測試連線', onclick: async () => { msg.textContent = '測試中…'; try { const r = await P.api('conn_test', { conn: data(), old_name: c.name }); msg.textContent = (r.ok ? '✅ ' : '❌ ') + r.msg; } catch (e) { msg.textContent = '❌ ' + e.message; } return false; } },
          { text: '取消' },
          { text: '儲存', cls: 'primary', onclick: async () => { try { await P.api('conn_save', { conn: data(), old_name: isNew ? '' : c.name }); await reload(); P.state = await P.get('state'); UI.toast('已儲存連線', 'ok'); } catch (e) { UI.toast(e.message, 'err'); return false; } } },
        ].filter(Boolean),
      });
    }
    draw();
    UI.dialog({
      title: '🔗 外部資料庫連線', width: '860px', body: box,
      buttons: [P.can('SYS', 2) ? { text: '➕ 新增連線', cls: 'primary', onclick: () => { edit(null); return false; } } : null, { text: '關閉' }].filter(Boolean),
    });
  }

  // ------------------------------------------------------------ 公司設定
  async function company() {
    let c;
    try { c = await P.get('company'); } catch (e) { UI.toast(e.message, 'err'); return; }
    const name = h('input', { type: 'text', value: c.name, placeholder: '例如：資料助秘商店' });
    const ubn = h('input', { type: 'text', value: c.ubn, maxlength: 8, placeholder: '8 碼數字' });
    const dir = h('input', { type: 'text', value: c.out_dir, placeholder: c.default_out });
    UI.dialog({
      title: '🏢 公司設定', width: '560px',
      body: h('div', { class: 'form' },
        h('label', {}, '公司名稱（發票預覽的賣方名稱）', name), h('label', {}, '統一編號', ubn),
        h('label', {}, '下載檔案存放資料夾（空白＝' + c.default_out + '）', h('div', { class: 'row' }, dir,
          h('button', { class: 'mini', onclick: async () => { const p = await P.api('native', { what: 'pick_folder', start: dir.value || c.default_out }).catch(() => ''); if (p) dir.value = p; } }, '選擇…')))),
      buttons: [{ text: '取消' }, {
        text: '儲存', cls: 'primary', onclick: async () => {
          if (ubn.value && !TaxRules.isValidUBN(ubn.value)) { UI.toast('統一編號檢查碼不正確', 'err'); return false; }
          try {
            await P.api('company', { name: name.value, ubn: ubn.value, out_dir: dir.value });
            if (global.dab) dab.preview.seller = { name: name.value, ubn: ubn.value };
            UI.toast('已儲存公司設定', 'ok');
          } catch (e) { UI.toast(e.message, 'err'); return false; }
        },
      }],
    });
  }

  // ------------------------------------------------------------ 備份還原、操作紀錄、更新
  async function backup() {
    UI.toast('正在備份…');
    try { const r = await P.api('backup'); UI.alert('備份完成：\n' + r.paths.join('\n'), '🗄 備份資料庫'); } catch (e) { UI.toast(e.message, 'err'); }
  }
  async function restore() {
    let paths;
    try { paths = await P.api('native', { what: 'pick_file', kind: 'backup' }); } catch (e) { UI.toast(e.message, 'err'); return; }
    if (!paths || !paths[0]) return;
    if (!(await UI.confirm(`要用這個備份檔還原嗎？目前的資料會被備份檔的內容取代，無法復原。\n${paths[0]}`, '還原', '♻ 還原資料庫'))) return;
    try { const r = await P.api('restore', { path: paths[0] }); UI.alert(`已還原${r.target}。建議重新開啟程式。`, '♻ 還原完成'); } catch (e) { UI.toast(e.message, 'err'); }
  }
  async function audit() {
    let rows;
    try { rows = await P.get('audit'); } catch (e) { UI.toast(e.message, 'err'); return; }
    const t = h('table', { class: 'grid small' }, h('tr', {}, h('th', {}, '時間'), h('th', {}, '使用者'), h('th', {}, '動作'), h('th', {}, '對象'), h('th', {}, '內容')),
      rows.map((r) => h('tr', {}, h('td', {}, r.at), h('td', {}, r.uid), h('td', {}, r.action), h('td', {}, r.target), h('td', { class: 'wrap' }, r.detail))));
    UI.dialog({ title: '📜 操作紀錄（最近 300 筆）', width: '900px', body: h('div', { class: 'scroll' }, t) });
  }

  Desktop.checkUpdate = async function (silent) {
    let r;
    try { r = await P.get('update_check'); } catch (e) { if (!silent) UI.alert(e.message, '🔄 檢查更新'); return; }
    if (r.latest) { if (!silent) UI.alert(r.note || `您使用的是最新版本 ${r.current}。`, '🔄 檢查更新'); return; }
    const i = r.info;
    const can = P.can('SYS', 2) && i.name;
    UI.dialog({
      title: `🔄 有新版本 ${i.version}`, width: '560px',
      body: h('div', {}, h('p', {}, `目前版本 ${r.current}，最新版本 ${i.version}。`),
        h('pre', { class: 'notes' }, (i.notes || '').slice(0, 2000)),
        can ? h('p', { class: 'hint' }, '按「立即更新」會下載安裝檔，程式關閉後自動安裝、再自動開啟。資料不會受影響。')
          : h('p', { class: 'hint' }, '請系統管理員更新，或到發佈頁下載安裝檔。')),
      buttons: [{ text: '稍後' },
        { text: '前往發佈頁', onclick: () => { P.api('native', { what: 'open_url', url: i.page || i.url }); } },
        can ? { text: '立即更新', cls: 'primary', onclick: async () => { UI.toast('正在下載新版本，完成後會自動關閉並安裝…'); try { await P.api('update_install'); } catch (e) { UI.toast(e.message, 'err'); } } } : null].filter(Boolean),
    });
  };

  global.Desktop = Desktop;
})(window);
