let driveBooks = null;

  // 在靈籤頁加上「抽籤範圍」選單
  (function () {
    const hero = document.querySelector('#view-oracle .hero');
    const sel = document.createElement('select');
    sel.id = 'oracleSource';
    sel.className = 'select';
    sel.style.width = 'auto';
    sel.setAttribute('aria-label', '抽籤範圍');
    sel.innerHTML = '<option value="drive">雲端寶庫（未讀完）</option>' +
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
          const res = await (await fetch(`${GAS_URL}?action=listDriveBooks&_t=${Date.now()}`)).json();
          if (!res.success || !Array.isArray(res.data) || res.data.some(b => !b.url)) {
            throw new Error(res.error || '請確認 GAS 已加入新程式並部署新版本');
          }
          driveBooks = res.data;
        } catch (err) {
          note('讀取雲端資料夾失敗：' + err.message);
          return;
        }
      }
      // 排除書櫃中已完結或已棄坑的書
      const skip = allBooks
        .filter(b => b.status === '已完結' || b.status === '已棄坑')
        .map(b => String(b.title || '').trim())
        .filter(t => t.length >= 2);
      pool = driveBooks.filter(f => !skip.some(t => f.title.includes(t)));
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
    grid.innerHTML = pickRandom(pool, 3).map((b, i) => {
      const link = b.url || b.fileUrl;
      const info = source === 'drive'
        ? `分類：${b.folder}`
        : `作者：${b.author || '佚名'}，${b.status || ''}`;
      return `
        <div class="oracle-card">
          <div style="font-size:12px; font-weight:700; color:#b84a58;">🎋 ${titles[i]}</div>
          <h3 style="margin:8px 0 4px; font-family:'Noto Serif TC', serif; overflow-wrap:anywhere;">${escapeHtml(b.title)}</h3>
          <p style="margin:0 0 12px; font-size:12.5px; color:var(--muted);">${escapeHtml(info)}</p>
          ${link ? `<a class="mini-btn" style="text-decoration:none;" href="${escapeHtml(link)}" target="_blank" rel="noopener">📖 翻開這卷</a>` : ''}
        </div>`;
    }).join('');
  }
