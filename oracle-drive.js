let driveBooks = null;

  // 在靈籤頁加上「抽籤範圍」選單
  (function () {
    const hero = document.querySelector('#view-oracle .hero');
    const sel = document.createElement('select');
    sel.id = 'oracleSource';
    sel.className = 'select';
    sel.style.width = 'auto';
    sel.setAttribute('aria-label', '抽籤範圍');
    sel.innerHTML = '<option value="drive">雲端寶庫（沒看過的）</option>' +
      '<option value="todo">書櫃的待讀書</option>' +
      '<option value="reread">五星舊愛重溫</option>' +
      '<option value="all">整個書櫃</option>';
    sel.onchange = () => drawOracleBooks();
    hero.insertBefore(sel, hero.querySelector('button'));
  })();

  function pickRandom(list, n) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a.slice(0, n);
  }

  // 比對書名時忽略空白與標點
  function cleanName(t) {
    return String(t || '').toLowerCase().replace(/[\s《》【】\[\]()（）「」『』_\-.,，。:：、!！?？~～]/g, '');
  }

  function getSeen() {
    try { return JSON.parse(localStorage.getItem('moge_seen_drive_v1')) || []; }
    catch (e) { return []; }
  }

  function markSeen(title) {
    try {
      localStorage.setItem('moge_seen_drive_v1', JSON.stringify(getSeen().concat(cleanName(title))));
      showToast('記下了，之後不再抽這本');
    } catch (e) { showToast('瀏覽器無法儲存這筆紀錄'); }
    drawOracleBooks();
  }

  const HOOKS = [
    '這一卷你還沒翻開，裡面的人已經等你很久了。',
    '今晚只看第一章就好。能不能停下來，就看你的定力了。',
    '緣分抽到它，也許下一個讓你意難平的名字就在裡面。',
    '泡好茶再打開，免得看到一半捨不得起身。',
    '你書櫃裡還沒有它的位置，今天正好替它留一格。',
    '有些好書不聲不響，就等一支籤把它翻出來。',
    '別急著看評價，先讓第一頁自己說服你。'
  ];

  // 先用 fetch，失敗時改用 JSONP（和藏書閣的備援方式相同）
  async function loadDriveList() {
    const url = `${GAS_URL}?action=listDriveBooks&_t=${Date.now()}`;
    try {
      return await (await fetch(url)).json();
    } catch (e) {
      return new Promise((resolve, reject) => {
        const name = 'mogeDrive_' + Date.now();
        const script = document.createElement('script');
        const done = () => { clearTimeout(timer); script.remove(); window[name] = () => {}; };
        const fail = () => { done(); reject(new Error('Apps Script 沒有回傳清單，請直接開啟 /exec?action=listDriveBooks 查看錯誤')); };
        const timer = setTimeout(fail, 90000);
        window[name] = res => { done(); resolve(res); };
        script.onerror = fail;
        script.src = url + '&callback=' + name;
        document.body.appendChild(script);
      });
    }
  }

  // 覆蓋原本的 drawOracleBooks
  async function drawOracleBooks() {
    const grid = document.getElementById('oracleGrid');
    const source = document.getElementById('oracleSource').value;
    const note = msg => grid.innerHTML =
      `<div class="panel" style="grid-column:1/-1;">${escapeHtml(msg)}</div>`;

    let pool;
    if (source === 'drive') {
      if (!driveBooks) {
        note('正在打開雲端寶庫…');
        try {
          const res = await loadDriveList();
          if (!res.success || !Array.isArray(res.data) || res.data.some(b => !b.url)) {
            throw new Error(res.error || '請確認 GAS 已加入新程式並部署新版本');
          }
          driveBooks = res.data;
        } catch (err) {
          note('讀取雲端資料夾失敗：' + err.message);
          return;
        }
      }
      if (!allBooks.length) {
        note('閱讀紀錄還沒載入完成，請到藏書閣按「重新整理」後再抽一次。');
        return;
      }
      // 排除書櫃裡已登記的書，以及按過「看過了」的書
      const known = allBooks.map(x => cleanName(x.title))
        .concat(getSeen()).filter(t => t.length >= 2);
      pool = driveBooks.filter(f => !known.some(t => cleanName(f.title).includes(t)));
    } else if (source === 'todo') {
      pool = allBooks.filter(b => b.status === '待讀中');
    } else if (source === 'reread') {
      pool = allBooks.filter(b => b.rating === '⭐⭐⭐⭐⭐');
    } else {
      pool = allBooks;
    }

    // 使用者在等待時切換了範圍，就不覆蓋新結果
    if (document.getElementById('oracleSource').value !== source) return;
    if (!pool.length) { note('這個範圍目前沒有可抽的書，換一個範圍試試。'); return; }

    const titles = ['上籤', '吉籤', '雅籤'];
    const hooks = pickRandom(HOOKS, 3);
    const picks = pickRandom(pool, 3);
    grid.innerHTML = picks.map((b, i) => {
      const link = b.url || b.fileUrl;
      const info = source === 'drive'
        ? `☁ 來自雲端寶庫／${b.folder}`
        : `作者：${b.author || '佚名'}，${b.status || ''}`;
      return `
        <div class="oracle-card">
          <div style="font-size:12px; font-weight:700; color:#b84a58;">🎋 ${titles[i]}</div>
          <h3 style="margin:8px 0 4px; font-family:'Noto Serif TC', serif; overflow-wrap:anywhere;">${escapeHtml(b.title)}</h3>
          <p style="margin:0 0 12px; font-size:12.5px; color:var(--muted);">${escapeHtml(info)}</p>
          <p style="margin:0 0 12px; font-size:13.5px; line-height:1.7;">${hooks[i]}</p>
          ${source === 'drive' ? '<button class="mini-btn seen-btn">看過了</button>' : ''}
          ${link ? `<a class="mini-btn" style="text-decoration:none;" href="${escapeHtml(link)}" target="_blank" rel="noopener">📖 翻開這卷</a>` : ''}
        </div>`;
    }).join('');
    grid.querySelectorAll('.seen-btn').forEach(btn => {
      const card = btn.closest('.oracle-card');
      const idx = Array.from(grid.children).indexOf(card);
      btn.onclick = () => markSeen(picks[idx].title);
    });
  }
