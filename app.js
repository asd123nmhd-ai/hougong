const SUPABASE_URL = 'https://zvdzcygxvuzbjeubkycu.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp2ZHpjeWd4dnV6YmpldWJreWN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkzNjUzNzMsImV4cCI6MjA5NDk0MTM3M30.NN7rROUinLfpulqORcVY7uVZRAKBEXgpRqPeUlPEjPg';
const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_KEY);

// ─── 位分判断（原 panduanweifen.py）───────────────────────────
const WEIFEN_LIST = [
  [95, '皇后'],
  [90, '皇贵妃'],
  [83, '贵妃'],
  [75, '妃'],
  [65, '嫔'],
  [57, '贵人'],
  [50, '常在'],
  [40, '答应'],
  [30, '更衣'],
  [0,  '官女子'],
];

function getWeifen(meili) {
  for (const [threshold, weifen] of WEIFEN_LIST) {
    if (meili >= threshold) return weifen;
  }
  return '官女子';
}

// ─── 工具 ──────────────────────────────────────────────────────
let allLogs = [];
let sortAsc = false;
let tedianKu = [];

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2000);
}

function nowTime() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

async function addLog(content) {
  await db.from('logs').insert({ content });
}

// ─── 加载数据 ──────────────────────────────────────────────────
async function loadTedianKu() {
  const { data, error } = await db.from('tedian_ku').select('tedian');
  if (error) { console.error(error); return; }
  tedianKu = data.map(r => r.tedian);
}

async function loadHougong() {
  const { data, error } = await db.from('wives').select('*');
  if (error) { showToast('加载失败'); return; }
  const sorted = [...data].sort((a, b) =>
    sortAsc ? a.meili - b.meili : b.meili - a.meili
  );
  document.getElementById('hougong-count').textContent = data.length ? `共 ${data.length} 位` : '';
  document.getElementById('hougong-list').innerHTML = sorted.length
    ? sorted.map(w => renderWifeCard(w, false)).join('')
    : '<div class="empty">后宫空空如也</div>';
}

async function loadLenggong() {
  const { data, error } = await db.from('lenggong_wives').select('*');
  if (error) { showToast('加载失败'); return; }
  document.getElementById('lenggong-count').textContent = data.length ? `共 ${data.length} 位` : '';
  document.getElementById('lenggong-list').innerHTML = data.length
    ? data.map(w => renderWifeCard(w, true)).join('')
    : '<div class="empty">冷宫无人</div>';
}

async function loadLogs() {
  const { data, error } = await db.from('logs').select('*').order('created_at', { ascending: true });
  if (error) { return; }
  allLogs = data.map(r => r.content);
  renderLogs(allLogs);
}

async function loadCengji() {
  const { data, error } = await db.from('wives').select('*');
  if (error) { return; }
  const total = data.length;
  document.getElementById('cengji-count').textContent = total ? `后宫共 ${total} 位` : '';
  document.getElementById('cengji-list').innerHTML = WEIFEN_LIST.map(([, weifen], i) => {
    const members = data.filter(w => w.weifen === weifen);
    const chips = members.length
      ? members.map(m => `<span class="member-chip wf-${weifen}">${m.name} · ${m.meili}</span>`).join('')
      : '<span style="font-size:13px;color:#a0aec0;padding:4px 0;display:block;">暂无</span>';
    return `
      <div class="weifen-group">
        <div class="weifen-header" onclick="toggleGroup(${i})">
          <span class="weifen-badge wf-${weifen}">${weifen}</span>
          <span style="display:flex;align-items:center;gap:8px">
            <span class="weifen-count-sm">${members.length} 人</span>
            <span class="weifen-arrow" id="arrow_${i}">▶</span>
          </span>
        </div>
        <div class="weifen-members" id="members_${i}">${chips}</div>
      </div>`;
  }).join('');
}

// ─── 操作 ──────────────────────────────────────────────────────
async function addWife() {
  const input = document.getElementById('new-name');
  const name = input.value.trim();
  if (!name) return;

  const { data: existing } = await db.from('wives').select('name').eq('name', name).single();
  if (existing) { showToast('此人已在后宫'); return; }

  const meili = 50;
  const weifen = getWeifen(meili);
  const time = nowTime();

  const { error } = await db.from('wives').insert({ name, weifen, meili, time, shuoming: '', tedian: [] });
  if (error) { showToast('添加失败'); return; }

  await addLog(`[${time}] 纳入后宫：${name}，位分：${weifen}`);
  showToast(`${name} 已纳入后宫`);
  input.value = '';
  loadHougong();
  loadLogs();
}

async function submitMeili(name, id) {
  const val = parseInt(document.getElementById('val_' + id).value);
  const reason = document.getElementById('reason_' + id).value || '无';
  if (isNaN(val) || val < 0 || val > 100) { showToast('请输入0-100的数值'); return; }

  const weifen = getWeifen(val);
  const { error } = await db.from('wives').update({ meili: val, weifen }).eq('name', name);
  if (error) { showToast('更新失败'); return; }

  const time = nowTime();
  await addLog(`[${time}] ${name} 喜爱值更新为 ${val}，位分：${weifen}，原因：${reason}`);
  showToast(`已更新 ${name} 喜爱值`);
  loadHougong();
  loadLogs();
}

async function toggleTedian(name, tedian) {
  const { data: wife } = await db.from('wives').select('tedian').eq('name', name).single();
  if (!wife) { showToast('找不到此人'); return; }

  let list = wife.tedian || [];
  let msg;
  if (list.includes(tedian)) {
    list = list.filter(t => t !== tedian);
    msg = `已移除特点：${tedian}`;
  } else {
    list = [...list, tedian];
    msg = `已添加特点：${tedian}`;
    // 确保特点库里有
    await db.from('tedian_ku').upsert({ tedian });
  }

  const { error } = await db.from('wives').update({ tedian: list }).eq('name', name);
  if (error) { showToast('操作失败'); return; }

  showToast(msg);
  await loadTedianKu();
  loadHougong();
}

async function addTedian(name, id) {
  const input = document.getElementById('new_td_' + id);
  const tedian = input.value.trim();
  if (!tedian) return;

  const { data: wife } = await db.from('wives').select('tedian').eq('name', name).single();
  if (!wife) { showToast('找不到此人'); return; }

  const list = [...(wife.tedian || [])];
  if (!list.includes(tedian)) list.push(tedian);

  await db.from('wives').update({ tedian: list }).eq('name', name);
  await db.from('tedian_ku').upsert({ tedian });

  showToast(`已添加特点：${tedian}`);
  input.value = '';
  await loadTedianKu();
  loadHougong();
}

async function deleteTedianKu(e, tedian) {
  e.preventDefault();
  if (!confirm(`确定要从特点库删除「${tedian}」吗？`)) return;
  await db.from('tedian_ku').delete().eq('tedian', tedian);
  showToast(`已从特点库删除：${tedian}`);
  await loadTedianKu();
  loadHougong();
}

async function submitShuoming(name, id) {
  const sm = document.getElementById('sm_' + id).value.trim();
  const { error } = await db.from('wives').update({ shuoming: sm }).eq('name', name);
  if (error) { showToast('保存失败'); return; }
  showToast('说明已保存');
  loadHougong();
}

async function toLenggong(name) {
  if (!confirm(`确认将 ${name} 打入冷宫？`)) return;

  const { data: wife } = await db.from('wives').select('*').eq('name', name).single();
  if (!wife) { showToast('找不到此人'); return; }

  const time = nowTime();
  await db.from('lenggong_wives').insert({ ...wife, time });
  await db.from('wives').delete().eq('name', name);
  await addLog(`[${time}] ${name} 打入冷宫`);

  showToast(`${name} 已打入冷宫`);
  loadHougong();
  loadLenggong();
  loadLogs();
}

async function fromLenggong(name) {
  const { data: wife } = await db.from('lenggong_wives').select('*').eq('name', name).single();
  if (!wife) { showToast('找不到此人'); return; }

  const time = nowTime();
  await db.from('wives').insert({ ...wife, time });
  await db.from('lenggong_wives').delete().eq('name', name);
  await addLog(`[${time}] ${name} 从冷宫释放`);

  showToast(`${name} 已从冷宫释放`);
  loadHougong();
  loadLenggong();
  loadLogs();
}

async function chusi(name, source) {
  if (!confirm(`确认处死 ${name}？此操作不可撤销`)) return;

  const table = source === 'lenggong' ? 'lenggong_wives' : 'wives';
  await db.from(table).delete().eq('name', name);

  const time = nowTime();
  await addLog(`[${time}] ${name} 已处死（来自${source === 'lenggong' ? '冷宫' : '后宫'}）`);

  showToast(`${name} 已处死`);
  loadHougong();
  loadLenggong();
  loadLogs();
}

// ─── UI 渲染（与原版相同）──────────────────────────────────────
function meiliColor(weifen) {
  const map = {
    '皇后':'#d4a017','皇贵妃':'#d47060','贵妃':'#9060c0','妃':'#c05080',
    '嫔':'#30a880','贵人':'#40a040','常在':'#3070b8','答应':'#c07830',
    '更衣':'#607060','官女子':'#808080'
  };
  return map[weifen] || '#68b2a0';
}

function renderWifeCard(wife, isLenggong) {
  const id = 'w_' + wife.name.replace(/[\s'"]/g,'_');
  const nameEsc = wife.name.replace(/'/g, "\\'");

  const tedianTags = !isLenggong && tedianKu.length
    ? tedianKu.map(td => {
        const selected = (wife.tedian || []).includes(td);
        return `<span class="tedian-tag ${selected ? 'selected' : ''}" onclick="toggleTedian('${nameEsc}','${td}')" oncontextmenu="deleteTedianKu(event,'${td}')">${td}</span>`;
      }).join('')
    : '';

  const shuomingLine = !isLenggong && wife.shuoming
    ? `<div class="shuoming-display">「${wife.shuoming}」</div>` : '';

  const tedianLine = !isLenggong && wife.tedian && wife.tedian.length
    ? `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px">
        ${wife.tedian.map(t => `<span class="tedian-tag selected" style="font-size:11px;padding:3px 10px">${t}</span>`).join('')}
       </div>` : '';

  return `
  <div class="wife-card" id="${id}">
    <div class="card-top">
      <div class="avatar avatar-${wife.weifen}">${wife.name[0]}</div>
      <div class="wife-info">
        <div class="wife-name">${wife.name}</div>
        <div class="wife-meta">${isLenggong ? '打入冷宫：' : '纳入：'}${wife.time} · 喜爱值 ${wife.meili}</div>
        <div class="meili-bar"><div class="meili-fill" style="width:${wife.meili}%;background:${meiliColor(wife.weifen)}"></div></div>
        ${shuomingLine}${tedianLine}
      </div>
      <div class="weifen-badge wf-${wife.weifen}">${wife.weifen}</div>
    </div>

    ${!isLenggong ? `
      <div class="expand-panel" id="meili_${id}">
        <input type="number" id="val_${id}" placeholder="新喜爱值(0-100)" min="0" max="100">
        <input id="reason_${id}" placeholder="原因(选填)">
        <button class="btn-save-love" onclick="submitMeili('${nameEsc}','${id}')">确认修改</button>
      </div>
      <div class="expand-panel" id="tedian_${id}">
        <div class="tedian-ku">${tedianTags}</div>
        <div class="tedian-add-row">
          <input id="new_td_${id}" placeholder="输入新特点...">
          <button class="btn-save-tedian" onclick="addTedian('${nameEsc}','${id}')">添加</button>
        </div>
      </div>
      <div class="expand-panel" id="shuoming_${id}">
        <textarea id="sm_${id}" placeholder="输入说明...">${wife.shuoming || ''}</textarea>
        <button class="btn-save-shuoming" onclick="submitShuoming('${nameEsc}','${id}')">保存说明</button>
      </div>
    ` : ''}

    <div class="actions">
      ${isLenggong ? `
        <button class="btn btn-out" onclick="fromLenggong('${nameEsc}')">拉出冷宫</button>
        <button class="btn btn-kill" onclick="chusi('${nameEsc}','lenggong')">处死</button>
      ` : `
        <button class="btn btn-love" onclick="togglePanel('meili_${id}')">喜爱值</button>
        <button class="btn btn-tedian" onclick="togglePanel('tedian_${id}')">特点</button>
        <button class="btn btn-shuoming" onclick="togglePanel('shuoming_${id}')">说明</button>
        <button class="btn btn-cold" onclick="toLenggong('${nameEsc}')">打入冷宫</button>
        <button class="btn btn-kill" onclick="chusi('${nameEsc}','hougong')">处死</button>
      `}
    </div>
  </div>`;
}

function togglePanel(id) {
  document.querySelectorAll('.expand-panel').forEach(p => {
    if (p.id !== id) p.classList.remove('open');
  });
  document.getElementById(id).classList.toggle('open');
}

function toggleGroup(i) {
  document.getElementById('members_' + i).classList.toggle('open');
  document.getElementById('arrow_' + i).classList.toggle('open');
}

function toggleSort() {
  sortAsc = !sortAsc;
  document.getElementById('sort-icon').textContent = sortAsc ? '↑低到高' : '↓高到低';
  loadHougong();
}

function switchTab(name, el) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  document.getElementById(name).classList.add('active');
  if (name === 'cengji') loadCengji();
}

function renderLogs(logs) {
  document.getElementById('log-list').innerHTML = logs.length
    ? [...logs].reverse().map(l => `<div class="log-item">${l}</div>`).join('')
    : '<div class="empty">暂无日志</div>';
}

function filterLogs() {
  const kw = document.getElementById('log-search').value;
  renderLogs(allLogs.filter(l => l.includes(kw)));
}

document.getElementById('new-name').addEventListener('keydown', e => {
  if (e.key === 'Enter') addWife();
});

async function init() {
  await loadTedianKu();
  await loadHougong();
  loadLenggong();
  loadLogs();
}

init();