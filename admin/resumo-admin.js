/* Aba "Resumo anual" do painel do professor.
 *
 * O resumo (estilo "Wrapped") de cada aluno é CALCULADO aqui, no navegador do painel, e GRAVADO em
 * `students/{uid}/resumo/{ano}`; o app do aluno (../resumo.jsx) só mostra. O cálculo é o de ../resumo-calc.js
 * (o mesmo dos testes). O ranking é "entre todos os alunos da escola", por isso precisa de todos de uma vez.
 *
 * No dia: o botão “Liberar agora” calcula, grava, libera e deixa a notificação para a GitHub Action mandar.
 * Dá para fazer em partes:  1) Calcular  →  2) Gravar  →  3) (data de liberação) o aluno passa a ver.
 * QUEM RECEBE (R.quemRecebe): todo aluno atual; ex-aluno com 90 dias de curso ou mais desde que o app existe. `manual` decide à mão.
 * "👁 Ver" mostra o resumo como o aluno vai ver: calcula com os dados de agora (se ainda não calculou) e abre o app em modo
 * espelho dentro do painel. NÃO grava nada: o resumo calculado vai pelo localStorage (`czk-previa-resumo:{uid}`, ?previa=1).
 *
 * Configuração em `schools/{escola}.resumo`:
 *   ano, liberarEm (ISO com -03:00; vazio = desligado), push (avisar quando liberar), pushEm (preenchido pela GitHub Action),
 *   slides (o que o aluno pode compartilhar), cartoes, talkMin, excluir (uids fora do ranking), manual ({uid: true|false}).
 * Por aluno, o professor pode escrever um recado (`recado`) e esconder slides (`ocultar`); isso sobrevive a um novo cálculo.
 */
const R = window.CzkResumo;

const CAT = {
  fala: ['💬', 'Talk time'], acerto: ['🎯', 'Exercícios certos'], atividades: ['✅', 'Exercícios respondidos'], aulas: ['🎓', 'Aulas feitas'],
  presenca: ['📅', 'Aulas sem faltar'], constancia: ['🔥', 'Dias seguidos no app'], minutos: ['⏱️', 'Tempo de estudo'], desafio: ['🏆', 'Desafio'], evolucao: ['📈', 'Evolução'],
};
// o que o aluno pode compartilhar (ids iguais aos do app); "top1" liga a aba 🥇 Top 1 e o slide dourado
const SLIDES = [['aulas', 'Aulas ao vivo'], ['minutos', 'Minutos de estudo'], ['palavras', 'Palavras novas'], ['chunks', 'Expressões'], ['gramatica', 'Gramática'],
  ['erro', 'Erro que virou aprendizado'], ['constancia', 'Constância'], ['melhor', 'Desafio'], ['evolucao', 'Evolução'], ['clube', 'Clube'],
  ['ranking', 'Entre todos os alunos'], ['top1', '🥇 Top 1'], ['fim', 'Resultado final']];
const CARTOES = [['a', 'Resumão'], ['b', 'Clube'], ['c', 'Jornada'], ['d', 'Pôster de palavras'], ['e', 'Só o ranking']];
const OCULTAVEIS = SLIDES.filter(s => s[0] !== 'fim');
const GUARDAR = ['recado', 'recadoAudio', 'ocultar', 'vistoEm', 'quizAcertos', 'compartilhou', 'estimativaCompartilhar'];   // campos que um novo cálculo NÃO apaga
const PREVISTO = '2026-12-15';   // dia previsto da liberação: aluno ativo conta os dias de curso até aqui
// texto da notificação: manter igual ao de .github/scripts/notify_resumo.py (TITULO / CORPO)
const AVISO_TITULO = ano => `✨ Seu Science Highlights ${ano} está pronto!`;
const AVISO_CORPO = '{Nome}, seus melhores momentos do ano e tudo o que você aprendeu estão esperando. Toque para ver.';
const AVISO_RECENTE = '{Nome}, faz pouco tempo que a gente tem aula, mas o seu Science Highlights já está pronto. Toque para ver.';
const AVISO_NA_HORA = 'https://github.com/Cezika-web/science-english-app/actions/workflows/notify-resumo.yml';

export function initResumoAdmin(ctx) {
  const { db, collection, getDocs, getDoc, doc, setDoc, updateDoc, serverTimestamp, deleteField } = ctx;
  const root = () => document.getElementById('resumo-root');
  const escola = () => ctx.getEscola();
  const schoolRef = () => doc(db, 'schools', escola());
  const ANO = 2026;

  const S = {
    loaded: false, loading: false, error: '', msg: null,                 // msg: { t:'ok'|'erro', x:'texto' }
    ano: ANO, cfg: {}, todos: [], rows: [], exist: {}, calc: null, busy: '', prog: '', mudou: false, editUid: null, previa: null,
  };
  let F = { liberarEm: '', push: true, slides: SLIDES.map(s => s[0]), cartoes: CARTOES.map(c => c[0]), talkMin: R.DEFAULTS.talkMin, excluir: [], manual: {} };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nameOf = s => s.name || s.firstName || 'Aluno';
  const porNome = (x, y) => nameOf(x).localeCompare(nameOf(y), 'pt', { sensitivity: 'base' });
  const hojeKey = () => R.util.dayKey(new Date());
  const ateKey = () => F.liberarEm ? F.liberarEm.slice(0, 10) : (hojeKey() < PREVISTO ? PREVISTO : hojeKey());
  const regra = r => R.quemRecebe(r, ateKey(), F.manual[r.uid]);
  const recebe = r => !F.excluir.includes(r.uid) && regra(r).recebe;
  const temAviso = r => !!(r.fcmToken || (Array.isArray(r.fcmTokens) && r.fcmTokens.length));
  // entram no cálculo e na lista: todos os ativos + os ex-alunos que vão receber
  function montarLista() { S.rows = S.todos.filter(r => !r.archived || regra(r).recebe).sort(porNome); }
  const chavePool = () => S.rows.map(r => r.uid).join(',');
  function mudouQuem() { const antes = chavePool(); montarLista(); if (S.calc && antes !== chavePool()) S.mudou = true; else if (S.calc) S.calc.gravado = false; }
  const p2 = n => String(n).padStart(2, '0');
  const brt = ms => new Date(ms - 3 * 3600000);
  const toInput = iso => { const t = Date.parse(iso); return isNaN(t) ? '' : brt(t).toISOString().slice(0, 16); };
  const fromInput = v => v ? v + ':00-03:00' : '';
  const brDT = x => { const t = x && x.toDate ? x.toDate().getTime() : Date.parse(x); if (isNaN(t)) return ''; const d = brt(t); return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} às ${p2(d.getUTCHours())}h${p2(d.getUTCMinutes())}`; };
  const brD = x => { const d = R.util.toDate(x); if (!d) return ''; const b = brt(d.getTime()); return `${p2(b.getUTCDate())}/${p2(b.getUTCMonth() + 1)}`; };

  const CSS = `
  #resumo-root .czrs-head h2{font-size:1.4rem;font-weight:800;letter-spacing:-.3px}
  #resumo-root .czrs-head p{color:var(--muted);margin-top:2px;max-width:700px;font-size:.88rem}
  #resumo-root .czrs-card{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:16px;margin-top:14px}
  #resumo-root .czrs-card h3{font-size:14.5px;font-weight:800;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  #resumo-root .czrs-card .sub{color:var(--muted);font-size:12.5px;margin-top:3px;line-height:1.5}
  #resumo-root .czrs-n{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--accent);color:#fff;font-size:12px;font-weight:800}
  #resumo-root .czrs-btn{border:1px solid var(--border);background:#fff;border-radius:10px;padding:8px 14px;font:inherit;font-weight:700;font-size:13px;display:inline-flex;align-items:center;gap:6px;cursor:pointer;color:var(--text)}
  #resumo-root .czrs-btn:hover{border-color:var(--accent)}
  #resumo-root .czrs-btn.pri{background:var(--accent);border-color:var(--accent);color:#fff}
  #resumo-root .czrs-btn.ok{background:#15935f;border-color:#15935f;color:#fff}
  #resumo-root .czrs-btn:disabled{opacity:.5;cursor:default}
  #resumo-root .czrs-btn.sm{padding:5px 10px;font-size:12px;border-radius:8px}
  #resumo-root .czrs-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px}
  #resumo-root .czrs-btn.grande{font-size:15px;padding:13px 22px;border-radius:12px}
  #resumo-root .czrs-aviso{margin-top:12px;max-width:440px;background:#0f1724;color:#fff;border-radius:14px;padding:11px 14px;font-size:13px;line-height:1.4}
  #resumo-root .czrs-aviso small{display:block;opacity:.65;font-size:11px;font-weight:700;margin-bottom:3px}
  #resumo-root .czrs-aviso b,#resumo-root .czrs-aviso span{display:block}
  #resumo-root details.czrs-ag{margin-top:12px}
  #resumo-root details.czrs-ag summary{cursor:pointer;font-weight:700;font-size:13px}
  #resumo-root .czrs-qs{margin-top:10px;border:1px solid var(--border);border-radius:12px;overflow:hidden;background:#fff}
  #resumo-root .czrs-q{display:grid;grid-template-columns:20px minmax(150px,1.5fr) minmax(150px,1.2fr) minmax(130px,1fr);gap:10px;align-items:center;padding:8px 12px;border-bottom:1px solid #eef2f7;font-size:13px;cursor:pointer}
  #resumo-root .czrs-q:last-child{border-bottom:0}
  #resumo-root .czrs-q.out{background:#f8fafc;color:#64748b}
  #resumo-root .czrs-q small{color:var(--muted);font-size:11.5px}
  #resumo-root .czrs-q input{accent-color:var(--accent);width:16px;height:16px}
  @media (max-width:640px){#resumo-root .czrs-q{grid-template-columns:20px 1fr}#resumo-root .czrs-q .d,#resumo-root .czrs-q .a{grid-column:2}}
  #resumo-root .czrs-status{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;font-size:12.5px;font-weight:800;border:1px solid}
  #resumo-root .czrs-status.off{color:#475569;background:#f1f5f9;border-color:#e2e8f0}
  #resumo-root .czrs-status.wait{color:#9a5b05;background:#fff7e6;border-color:#f7d9a0}
  #resumo-root .czrs-status.on{color:#0d5c3b;background:#e8f7f0;border-color:#bfe8d4}
  #resumo-root input[type=datetime-local],#resumo-root input[type=number]{font:inherit;border:1px solid var(--border);border-radius:8px;padding:6px 9px;background:#fff;color:var(--text)}
  #resumo-root .czrs-msg{margin-top:12px;padding:10px 14px;border-radius:10px;font-size:13px;font-weight:600}
  #resumo-root .czrs-msg.ok{background:#e8f7f0;color:#0d5c3b;border:1px solid #bfe8d4}
  #resumo-root .czrs-msg.erro{background:#fdecec;color:#9b1c1c;border:1px solid #f6c1c1}
  #resumo-root .czrs-prog{margin-top:10px;font-size:13px;color:#334155;font-weight:700}
  #resumo-root .czrs-checks{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px 14px;margin-top:10px}
  #resumo-root .czrs-checks label{display:flex;gap:7px;align-items:center;font-size:13px;cursor:pointer}
  #resumo-root .czrs-checks input{accent-color:var(--accent)}
  #resumo-root .czrs-t{margin-top:12px;border:1px solid var(--border);border-radius:12px;overflow:hidden;background:#fff}
  #resumo-root .czrs-tr{display:grid;grid-template-columns:minmax(104px,1.2fr) 38px 40px minmax(130px,1.5fr) minmax(60px,.8fr) 40px 32px 36px 136px;gap:8px;align-items:center;padding:9px 12px;border-bottom:1px solid #eef2f7;font-size:13px}
  #resumo-root .czrs-tr>*{min-width:0}
  #resumo-root .czrs-tr:last-child{border-bottom:0}
  #resumo-root .czrs-tr.hd{background:#f8fafc;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.4px;color:var(--muted)}
  #resumo-root .czrs-tr b{font-weight:700}
  #resumo-root .czrs-tr small{display:block;color:var(--muted);font-size:11.5px}
  #resumo-root .czrs-tr.out{opacity:.55}
  #resumo-root .czrs-chip{display:inline-flex;align-items:center;gap:3px;padding:1px 8px;border-radius:999px;font-size:11.5px;font-weight:700;border:1px solid #e2e8f0;background:#f1f5f9;color:#475569;margin:1px 2px 1px 0;white-space:nowrap}
  #resumo-root .czrs-chip.gold{background:#fff7d6;border-color:#f3d77a;color:#7a5200}
  #resumo-root .czrs-chip.ok{background:#e8f7f0;border-color:#bfe8d4;color:#0d5c3b}
  #resumo-root .czrs-acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
  #resumo-root .czrs-stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;margin-top:12px}
  #resumo-root .czrs-stats>div{background:#f8fafc;border:1px solid #eef2f7;border-radius:10px;padding:9px 12px;font-size:12.5px}
  #resumo-root .czrs-stats b{display:block;font-size:12px;color:#334155}
  #resumo-root textarea{width:100%;min-height:96px;border:1px solid var(--border);border-radius:10px;padding:10px 12px;font:inherit;line-height:1.5;resize:vertical;margin-top:8px;color:var(--text)}
  #resumo-root details.czrs-how{margin-top:14px;background:var(--card);border:1px solid var(--border);border-radius:12px;padding:12px 14px}
  #resumo-root details.czrs-how summary{font-weight:800;cursor:pointer}
  #resumo-root details.czrs-how ul{margin:10px 0 0 18px;display:grid;gap:5px;color:#334155;font-size:.88rem}
  #resumo-root .czrs-load{padding:24px;text-align:center;color:var(--muted)}
  .czrs-pv{position:fixed;inset:0;z-index:4000;background:rgba(15,23,36,.74);display:flex;align-items:center;justify-content:center;padding:10px}
  .czrs-pv-box{display:flex;flex-direction:column;width:min(420px,100%);height:min(900px,97vh);background:#0f1724;border-radius:22px;overflow:hidden;box-shadow:0 30px 70px rgba(0,0,0,.5)}
  .czrs-pv-hd{display:flex;align-items:center;gap:6px;padding:9px 10px;color:#fff}
  .czrs-pv-hd button{border:0;background:rgba(255,255,255,.13);color:#fff;border-radius:10px;width:36px;height:36px;font-family:inherit;font-size:17px;font-weight:800;cursor:pointer;flex-shrink:0}
  .czrs-pv-hd button:hover{background:rgba(255,255,255,.24)}
  .czrs-pv-nm{flex:1;min-width:0;text-align:center}
  .czrs-pv-nm b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .czrs-pv-nm small{display:block;font-size:11.5px;opacity:.65}
  .czrs-pv-tela{flex:1;position:relative;background:#000;min-height:0}
  .czrs-pv-tela iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#000}
  .czrs-pv-msg{position:absolute;inset:0;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:28px;text-align:center;color:#fff;font-size:14px;font-weight:600;line-height:1.5;background:#0f1724}
  .czrs-pv-spin{width:34px;height:34px;border-radius:50%;border:4px solid rgba(255,255,255,.2);border-top-color:#BEF264;animation:czrs-girar 1s linear infinite}
  @keyframes czrs-girar{to{transform:rotate(360deg)}}
  .czrs-pv-pe{padding:9px 14px;font-size:11.5px;line-height:1.4;color:rgba(255,255,255,.72);text-align:center}
  #resumo-root .czrs-tempos{margin-top:10px;display:grid;gap:4px;overflow-x:auto}
  #resumo-root .czrs-tp{display:grid;grid-template-columns:30px minmax(104px,1.3fr) minmax(50px,1fr) 86px 62px 66px 96px 120px;gap:8px;align-items:center;font-size:13px;padding:3px 0;border-top:1px solid #eef2f7}
  #resumo-root .czrs-tp.hd{border-top:0;font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.3px;color:var(--muted)}
  #resumo-root .czrs-tp>b{font-weight:800;color:var(--muted)}
  #resumo-root .czrs-tp .n{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #resumo-root .czrs-tp .barra{height:9px;border-radius:99px;background:#eef2f7;overflow:hidden}
  #resumo-root .czrs-tp .barra i{display:block;height:100%;border-radius:99px;background:var(--accent)}
  #resumo-root .czrs-tp .v{font-weight:800;text-align:right}
  #resumo-root .czrs-tp small{color:var(--muted);font-size:11px}
  @media(max-width:900px){#resumo-root .czrs-tp{grid-template-columns:28px 1fr auto}#resumo-root .czrs-tp.hd{display:none}#resumo-root .czrs-tp .barra,#resumo-root .czrs-tp>[data-l]{grid-column:2/-1}#resumo-root .czrs-tp>[data-l]::before{content:attr(data-l) ": ";color:var(--muted);font-size:11px;font-weight:700}}
  @media(max-width:1100px){
    #resumo-root .czrs-tr{grid-template-columns:1fr auto;row-gap:4px}
    #resumo-root .czrs-tr.hd{display:none}
    #resumo-root .czrs-tr>*:not(.nm):not(.czrs-acts){grid-column:1/-1}
    #resumo-root .czrs-tr>[data-l]::before{content:attr(data-l) ": ";color:var(--muted);font-size:11.5px;font-weight:700}
  }`;
  function injectCss() {
    if (document.getElementById('czrs-style')) return;
    const st = document.createElement('style'); st.id = 'czrs-style'; st.textContent = CSS; document.head.appendChild(st);
  }

  /* ───────── carga: alunos, configuração e resumos já gravados ───────── */
  async function load(force) {
    if (S.loading) return;
    if (S.loaded && !force) { render(); return; }
    S.loading = true; S.error = '';
    injectCss();
    limparPrevias();
    if (root() && !S.loaded) root().innerHTML = '<div class="czrs-load">Carregando o resumo anual...</div>';
    try {
      let rows = ctx.getRows();
      if (!rows.length) { await ctx.recarregarAlunos(); rows = ctx.getRows(); }
      S.todos = rows.filter(r => !r.archived).concat(ctx.getExAlunos ? ctx.getExAlunos() : []);
      const sc = await getDoc(schoolRef());
      S.cfg = (sc.exists() && sc.data().resumo) || {};
      S.ano = Number(S.cfg.ano) || ANO;
      F = {
        liberarEm: toInput(S.cfg.liberarEm), push: S.cfg.push !== false,
        slides: Array.isArray(S.cfg.slides) ? S.cfg.slides.slice() : SLIDES.map(s => s[0]),
        cartoes: Array.isArray(S.cfg.cartoes) ? S.cfg.cartoes.slice() : CARTOES.map(c => c[0]),
        talkMin: Number(S.cfg.talkMin) || R.DEFAULTS.talkMin, excluir: Array.isArray(S.cfg.excluir) ? S.cfg.excluir.slice() : [],
        manual: { ...(S.cfg.manual || {}) },
      };
      montarLista();
      await lerGravados();
      S.loaded = true;
    } catch (e) {
      console.error('Resumo anual:', e);
      S.error = 'Não consegui carregar: ' + (e && e.message ? e.message : e);
    }
    S.loading = false;
    render();
  }
  async function lerGravados() {
    const out = {};
    await pool(S.todos, 6, async s => {
      try { const d = await getDoc(doc(db, 'students', s.uid, 'resumo', String(S.ano))); out[s.uid] = d.exists() ? d.data() : null; } catch (e) { out[s.uid] = null; }
    });
    S.exist = out;
  }

  async function pool(items, n, fn) {
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }));
  }
  function setProg(t) {
    S.prog = t;
    const el = document.getElementById('czrs-prog'); if (el) el.textContent = t;
    const pv = document.getElementById('czrs-pv-prog'); if (pv && t && S.busy === 'calc') pv.textContent = 'Calculando com os dados de agora (só na primeira vez)... ' + t;
  }

  /* ───────── passo 1: ler os dados de cada aluno e calcular ───────── */
  const dataDoNome = p => {                                                      // a data do nome do arquivo é a data da aula: MM-DD-AAAA
    const m = /(?:^|[^\d])(\d{2})[-_](\d{2})[-_](20\d{2})(?=[^\d]|$)/.exec(String(p.filename || p.id || ''));
    if (!m) return null;
    const d = new Date(`${m[3]}-${m[1]}-${m[2]}T12:00:00-03:00`);
    return isNaN(d) || brt(d.getTime()).getUTCDate() !== Number(m[2]) ? null : d;   // data impossível: cai no classDate/createdAt
  };
  let calculoEmAndamento = null;
  function calcular() {                       // quem pedir durante um cálculo (ex.: o 👁) espera o mesmo
    if (calculoEmAndamento) return calculoEmAndamento;
    if (S.busy) return Promise.resolve();
    calculoEmAndamento = calcularAgora().finally(() => { calculoEmAndamento = null; });
    return calculoEmAndamento;
  }
  async function calcularAgora() {
    S.busy = 'calc'; S.msg = null; render();
    const falhas = [];
    try {
      const ano = S.ano, alunos = S.rows.filter(r => !F.excluir.includes(r.uid));
      setProg('Lendo o Desafio...');
      const desafio = await lerDesafio(ano, falhas);
      let feitos = 0;
      const dados = {};
      await pool(alunos, 4, async s => {
        const g = sub => getDocs(collection(db, 'students', s.uid, sub)).catch(() => ({ docs: [] }));
        const [pos, act, voc, uso, subs] = await Promise.all([g('posaulas'), g('activities'), g('vocabulario'), g('usage'), getDocs(collection(db, 'students', s.uid, 'challengeSubmissions')).catch(() => null)]);
        if (!subs) falhas.push('Respostas do Desafio de ' + nameOf(s));
        dados[s.uid] = { s, registro: pos.docs.map(d => ({ id: d.id, ...d.data() })), pos: pos.docs.map(d => ({ id: d.id, ...d.data() })), act: act.docs.map(d => d.data()), voc: voc.docs.map(d => d.data()), uso: uso.docs.map(d => ({ date: d.id, secs: (d.data() || {}).secs || {} })), subs: subs && subs.docs.map(d => ({ id: d.id, ...d.data() })) };
        setProg(`Lendo alunos... ${++feitos}/${alunos.length}`);
      });

      // pós-aulas: o texto fica no arquivo (GitHub Pages) quando o documento não traz o HTML
      const base = new URL('../', document.baseURI).href;
      const fila = [];
      Object.values(dados).forEach(d => {
        d.pos = d.pos.map(p => {
          const dn = dataDoNome(p), dt = dn || R.util.toDate(p.classDate) || R.util.toDate(p.createdAt);
          return { ...p, classDate: dt, _ano: dt ? brt(dt.getTime()).getUTCFullYear() : null };
        }).filter(p => p._ano === ano);
        d.pos.forEach(p => { if (!p.html) fila.push(p); });
      });
      let baixados = 0;
      await pool(fila, 8, async p => {
        const url = p.url || (p.filename ? base + p.filename : (String(p.id).startsWith('pos-aula-') ? base + p.id + '.html' : ''));
        try {
          if (!url) throw new Error('sem endereço');
          const r = await fetch(url, { cache: 'force-cache' });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          p.html = await r.text();
        } catch (e) { falhas.push('Pós-aula ' + (p.filename || p.id)); }
        setProg(`Lendo pós-aulas... ${++baixados}/${fila.length}`);
      });

      setProg('Calculando o ranking...');
      await new Promise(r => setTimeout(r, 30));
      const inputs = Object.values(dados).map(d => ({
        student: { ...d.s, metaDiaMin: d.s.metaEstudo && d.s.metaEstudo.diaMin },      // os campos de aula (grade, presenças) entram na conta de presença
        registro: d.registro,
        posts: d.pos.map(p => ({ id: p.id, classDate: p.classDate, createdAt: p.createdAt, readAt: p.readAt, topic: p.topic, html: p.html, talkTime: p.talkTime })),
        activities: d.act.map(a => ({ status: a.status, finalizada: !!a.finalizada, summary: a.summary, correctedAt: a.correctedAt, createdAt: a.createdAt })),
        usage: d.uso,
        vocab: d.voc.map(v => ({ en: v.en, pt: v.pt, date: v.date })),
        desafio: desafio[d.s.uid] || [],
      }));
      const out = R.computeAll(inputs, { ano, talkMin: Number(F.talkMin) || R.DEFAULTS.talkMin, ateKey: ateKey() });
      Object.values(dados).forEach(d => {
        const resumo = out.docs[d.s.uid];
        if (resumo) resumo.desafioDetalhes = R.resumoDesafio(desafio[d.s.uid] || [], d.subs, desafio.posicoes[d.s.uid], desafio.completo);
      });
      // tempo no app de TODOS os alunos calculados: total, sem importar quando cada um começou
      const tempos = Object.values(dados).map(d => {
        const u = d.uso.filter(x => String(x.date).startsWith(String(ano))), seg = x => Number((x.secs || {}).total || 0);
        const medidos = u.filter(x => seg(x) > 0).map(x => x.date).sort();
        const diasApp = u.filter(x => seg(x) >= R.DEFAULTS.diaAtivoSeg).map(x => x.date).sort();
        let seq = 0, corre = 0, antes = null;
        diasApp.forEach(k => { corre = antes && R.util.addDays(antes, 1) === k ? corre + 1 : 1; seq = Math.max(seq, corre); antes = k; });
        const pr = R.presencaDe(d.s, d.registro);
        return { uid: d.s.uid, nome: nameOf(d.s) + (d.s.archived ? ' (ex)' : ''), seg: u.reduce((t, x) => t + seg(x), 0), dias: diasApp.length, seqApp: seq, desde: medidos[0] || null,
          aulas: pr.inferredOnly ? null : pr.maxStreak, aulasAtual: pr.inferredOnly ? null : pr.currentStreak, nAulas: pr.held, faltas: pr.misses, regDesde: pr.trackingStartKey || null };
      }).sort((x, y) => y.seg - x.seg || x.nome.localeCompare(y.nome, 'pt'));
      S.calc = { quando: new Date(), docs: out.docs, stats: out.stats, falhas, nAlunos: alunos.length, tempos, inicio: tempos.map(t => t.desde).filter(Boolean).sort()[0] || null };
      S.mudou = false;
      S.msg = { t: 'ok', x: `Pronto: ${Object.keys(out.docs).length} resumos calculados. Confira pelo 👁 Ver e, para o aluno receber, clique em “Gravar”.` };
    } catch (e) {
      console.error('Resumo anual:', e);
      S.msg = { t: 'erro', x: 'Não consegui calcular: ' + (e && e.message ? e.message : e) };
    }
    S.busy = ''; S.prog = '';
    render();
  }
  async function lerDesafio(ano, falhas) {
    const por = {};
    let completo = true;
    const semanas = await getDocs(collection(db, 'challengeWeeks'));
    const chaves = semanas.docs.filter(d => {
      const k = d.id, data = d.data(), reveal = R.util.toDate(data.revealAt);
      return /^\d{4}-\d{2}-\d{2}$/.test(k) && +k.slice(0, 4) === ano && (!reveal || reveal.getTime() <= Date.now());
    }).map(d => d.id);
    await pool(chaves, 6, async k => {
      try {
        const s = await getDoc(doc(db, 'challengeRankings', k));
        if (!s.exists()) return;
        (s.data().ranking || []).forEach(r => { if (r && r.uid) (por[r.uid] = por[r.uid] || []).push({ weekKey: k, score: Number(r.score || 0), partsCompleted: Number(r.partsCompleted || 0) }); });
      } catch (e) { completo = false; falhas.push('Ranking do Desafio ' + k); }
    });
    const totais = Object.keys(por).map(uid => ({ uid, score: por[uid].reduce((n, w) => n + w.score, 0) })).sort((a, b) => b.score - a.score);
    let pos = 0, anterior = null;
    por.posicoes = {};
    totais.forEach(r => { if (anterior === null || r.score !== anterior) pos++; anterior = r.score; por.posicoes[r.uid] = pos; });
    por.completo = completo;
    return por;
  }

  /* ───────── passo 2: gravar ───────── */
  const destinatarios = () => S.rows.filter(r => recebe(r) && S.calc && S.calc.docs[r.uid]);
  // grava o resumo de quem recebe; quem deixou de receber e já tinha resumo gravado fica bloqueado (o app não mostra)
  async function gravarDocs(lista) {
    let ok = 0; const erros = [];
    await pool(lista, 5, async r => {
      const uid = r.uid;
      try {
        const novo = JSON.parse(JSON.stringify(S.calc.docs[uid]));        // sem undefined (o Firestore recusa)
        const ref = doc(db, 'students', uid, 'resumo', String(S.ano));
        // relê o que está gravado AGORA: o aluno pode ter aberto o resumo, feito o quiz ou compartilhado depois que a aba carregou
        const atual = await getDoc(ref).then(s => (s.exists() ? s.data() : {})).catch(() => S.exist[uid] || {});
        GUARDAR.forEach(k => { if (atual[k] !== undefined) novo[k] = atual[k]; });
        await setDoc(ref, novo);
        ok++; setProg(`Gravando... ${ok}/${lista.length}`);
      } catch (e) { erros.push(uid); console.error('Resumo de', uid, e); }
    });
    await pool(S.todos.filter(r => !recebe(r) && S.exist[r.uid] && !S.exist[r.uid].bloqueado), 5, async r => {
      try { await updateDoc(doc(db, 'students', r.uid, 'resumo', String(S.ano)), { bloqueado: true }); } catch (e) { erros.push(r.uid); console.error('Bloqueio de', r.uid, e); }
    });
    // garante que a escola tem o bloco de configuração (sem isso o modo espelho não abre)
    await updateDoc(schoolRef(), { 'resumo.ano': S.ano }).catch(() => {});
    await lerGravados();
    if (!erros.length) S.calc.gravado = true;
    return { ok, erros };
  }
  async function gravar() {
    if (S.busy || !S.calc) return;
    const lista = destinatarios();
    if (!lista.length) return;
    if (!confirm(`Gravar ${lista.length} resumos no app?\n\nIsso só grava. O aluno só vê quando você liberar.\nRecados, slides escondidos e o que o aluno já fez (quiz, visto) são mantidos.`)) return;
    S.busy = 'grava'; S.msg = null; render();
    try {
      const { ok, erros } = await gravarDocs(lista);
      S.msg = erros.length ? { t: 'erro', x: `${ok} gravados, ${erros.length} falharam (veja o console).` } : { t: 'ok', x: `${ok} resumos gravados. Use o 👁 para ver como o aluno vê.` };
    } catch (e) { S.msg = { t: 'erro', x: 'Não consegui gravar: ' + (e && e.message ? e.message : e) }; }
    S.busy = ''; S.prog = '';
    render();
  }

  /* ───────── o botão do dia: calcula, grava, libera e deixa o aviso sair ───────── */
  async function liberar() {
    if (S.busy) return;
    const ja = Date.parse(S.cfg.liberarEm || '');
    if (!isNaN(ja) && ja <= Date.now()) { S.msg = { t: 'ok', x: `Já está liberado desde ${brDT(S.cfg.liberarEm)}.` }; render(); return; }
    // calcula de novo na hora: os alunos recebem os números do dia
    S.calc = null; await calcular();
    if (!S.calc) return;
    const lista = destinatarios();
    if (!lista.length) { S.msg = { t: 'erro', x: 'Não há ninguém para receber. Confira a lista “Quem recebe”.' }; render(); return; }
    const sem = lista.filter(r => !temAviso(r));
    const falhas = S.calc.falhas.length ? `\n\n⚠️ ${S.calc.falhas.length} arquivo(s) não puderam ser lidos.` : '';
    if (!confirm(`LIBERAR AGORA o Science Highlights para ${lista.length} alunos?\n\n${lista.map(nameOf).join(', ')}\n\nEles passam a ver na hora e a notificação sai em alguns minutos.${sem.length ? `\n\nSem notificação ativada (só veem ao abrir o app): ${sem.map(nameOf).join(', ')}.` : ''}${falhas}`)) return;
    S.busy = 'libera'; S.msg = null; render();
    try {
      const { erros } = await gravarDocs(lista);
      if (erros.length) throw new Error(`${erros.length} resumo(s) não gravaram. Se foram todos, falta publicar as regras do banco.`);
      const iso = brt(Date.now()).toISOString().slice(0, 19) + '-03:00';
      F.liberarEm = toInput(iso); F.push = true;
      await gravarCfg(iso);
      S.msg = { t: 'ok', x: `🚀 Liberado para ${lista.length} alunos. ${S.cfg.pushEm ? 'A notificação já tinha sido enviada antes e não sai de novo.' : 'A notificação sai em alguns minutos.'}` };
    } catch (e) { console.error('Liberar:', e); S.msg = { t: 'erro', x: 'NÃO liberei: ' + (e && e.message ? e.message : e) }; }
    S.busy = ''; S.prog = '';
    render();
  }

  /* ───────── 👁 prévia: o resumo como o aluno vai ver, com os dados de agora, sem gravar ───────── */
  const CHAVE_PREVIA = 'czk-previa-resumo:';
  function limparPrevias() { try { Object.keys(localStorage).filter(k => k.startsWith(CHAVE_PREVIA)).forEach(k => localStorage.removeItem(k)); } catch (e) {} }
  const comResumo = () => S.rows.filter(r => S.calc && S.calc.docs[r.uid]);
  // deixa o resumo calculado para o app ler (mesmo site) e devolve o endereço do espelho; null = aluno sem resumo
  function prepararPrevia(uid) {
    const calc = S.calc && S.calc.docs[uid]; if (!calc) return null;
    const novo = JSON.parse(JSON.stringify(calc)), salvo = S.exist[uid] || {};
    ['recado', 'recadoAudio', 'ocultar', 'estimativaCompartilhar'].forEach(k => { if (salvo[k] !== undefined) novo[k] = salvo[k]; });
    const cfg = { ano: S.ano, liberarEm: fromInput(F.liberarEm), slides: SLIDES.map(s => s[0]).filter(id => F.slides.includes(id)), cartoes: CARTOES.map(c => c[0]).filter(id => F.cartoes.includes(id)) };
    localStorage.setItem(CHAVE_PREVIA + uid, JSON.stringify({ doc: novo, cfg }));
    return '../?mirror=' + encodeURIComponent(uid) + '&resumo=1&previa=1&t=' + Date.now();
  }
  function janelaPrevia() {
    let el = document.getElementById('czrs-pv'); if (el) return el;
    el = document.createElement('div'); el.id = 'czrs-pv'; el.className = 'czrs-pv';
    el.innerHTML = `<div class="czrs-pv-box" role="dialog" aria-modal="true" aria-label="Prévia do resumo">
      <div class="czrs-pv-hd"><button data-pv="ant" title="Aluno anterior">‹</button>
        <div class="czrs-pv-nm"><b id="czrs-pv-nome"></b><small>como o aluno vai ver</small></div>
        <button data-pv="prox" title="Próximo aluno">›</button><button data-pv="aba" title="Abrir em uma aba nova">↗</button><button data-pv="x" title="Fechar">✕</button></div>
      <div class="czrs-pv-tela"><div class="czrs-pv-msg" id="czrs-pv-msg"><div class="czrs-pv-spin"></div><p id="czrs-pv-prog"></p></div><iframe id="czrs-pv-if" title="App do aluno"></iframe></div>
      <div class="czrs-pv-pe">Prévia com os dados de agora. Nada é gravado e o aluno não vê.<br>Para ele receber: Gravar e definir a data de liberação.</div></div>`;
    el.addEventListener('click', e => {
      if (e.target === el) return fecharPrevia();
      const b = e.target.closest('[data-pv]'); if (!b) return;
      const a = b.dataset.pv;
      if (a === 'x') fecharPrevia();
      else if (a === 'ant') passarPrevia(-1);
      else if (a === 'prox') passarPrevia(1);
      else if (a === 'aba') { const url = prepararPrevia(S.previa); if (url) window.open(url, '_blank'); }
    });
    document.body.appendChild(el);
    return el;
  }
  function avisoPrevia(texto, girando) {
    const m = document.getElementById('czrs-pv-msg'); if (!m) return;
    m.style.display = 'flex';
    m.querySelector('.czrs-pv-spin').style.display = girando ? '' : 'none';
    document.getElementById('czrs-pv-prog').textContent = texto;
  }
  function mostrarPrevia(uid) {
    const s = S.rows.find(r => r.uid === uid), fr = document.getElementById('czrs-pv-if'); if (!s || !fr) return;
    S.previa = uid;
    document.getElementById('czrs-pv-nome').textContent = nameOf(s);
    const semTela = texto => { fr.onload = null; fr.src = 'about:blank'; avisoPrevia(texto, false); };
    if (F.excluir.includes(uid)) return semTela('Este aluno está fora do ranking. Marque “no ranking” na lista e clique no 👁 de novo.');
    let url = null;
    try { url = prepararPrevia(uid); } catch (e) { return semTela('Não consegui preparar a prévia: ' + (e && e.message ? e.message : e)); }
    if (!url) return semTela('Este aluno não tem aulas nem atividades no ano, então não recebe resumo.');
    avisoPrevia('Abrindo o app como ' + (s.firstName || nameOf(s)) + '...', true);
    fr.onload = () => { const m = document.getElementById('czrs-pv-msg'); if (m) m.style.display = 'none'; };
    fr.src = url;
  }
  // uid vazio = botão geral: começa no primeiro aluno que tem resumo
  async function abrirPrevia(uid) {
    const primeiro = S.rows.find(r => !F.excluir.includes(r.uid)), alvo = uid || (primeiro && primeiro.uid);
    if (!alvo) return;
    S.previa = alvo;
    janelaPrevia();
    const s = S.rows.find(r => r.uid === alvo); document.getElementById('czrs-pv-nome').textContent = s ? nameOf(s) : '';
    if (uid && F.excluir.includes(uid)) return mostrarPrevia(uid);
    if (S.calc && Object.values(S.calc.docs || {}).some(d => !d.desafioDetalhes)) S.calc = null; // descarta cálculo anterior à atualização
    if (!S.calc || S.mudou) {
      avisoPrevia('Calculando com os dados de agora (só na primeira vez, leva cerca de um minuto)...', true);
      await calcular();
      if (S.previa !== alvo || !document.getElementById('czrs-pv')) return;      // fechou enquanto calculava
      if (!S.calc || S.mudou) return avisoPrevia((S.msg && S.msg.x) || 'Não consegui calcular. Feche e tente de novo.', false);
    }
    const lista = comResumo();
    mostrarPrevia(!uid && !S.calc.docs[alvo] && lista.length ? lista[0].uid : alvo);
  }
  function passarPrevia(n) {
    const lista = comResumo(); if (!lista.length || S.busy) return;
    const i = lista.findIndex(r => r.uid === S.previa);
    mostrarPrevia(lista[i < 0 ? 0 : (i + n + lista.length) % lista.length].uid);
  }
  function fecharPrevia() { const el = document.getElementById('czrs-pv'); if (el) el.remove(); S.previa = null; }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.previa) fecharPrevia(); });

  /* ───────── configuração ───────── */
  async function gravarCfg(iso) {
    const upd = {
      'resumo.ano': S.ano, 'resumo.push': !!F.push,
      'resumo.slides': SLIDES.map(s => s[0]).filter(id => F.slides.includes(id)),
      'resumo.cartoes': CARTOES.map(c => c[0]).filter(id => F.cartoes.includes(id)),
      'resumo.talkMin': Number(F.talkMin) || R.DEFAULTS.talkMin, 'resumo.excluir': F.excluir.slice(), 'resumo.manual': { ...F.manual },
      'resumo.liberarEm': iso || deleteField(),
    };
    await updateDoc(schoolRef(), upd);
    S.cfg = { ...S.cfg, ano: S.ano, push: !!F.push, slides: upd['resumo.slides'], cartoes: upd['resumo.cartoes'], talkMin: upd['resumo.talkMin'], excluir: F.excluir.slice(), manual: { ...F.manual } };
    if (iso) S.cfg.liberarEm = iso; else delete S.cfg.liberarEm;
  }
  async function salvarCfg() {
    if (S.busy) return;
    S.busy = 'cfg'; render();
    try {
      const iso = fromInput(F.liberarEm);
      await gravarCfg(iso);
      S.msg = { t: 'ok', x: iso ? `Salvo. Os alunos passam a ver em ${brDT(iso)}.` : 'Salvo. O resumo está DESLIGADO: nenhum aluno vê.' };
    } catch (e) { S.msg = { t: 'erro', x: 'Não consegui salvar: ' + (e && e.message ? e.message : e) }; }
    S.busy = '';
    render();
  }
  async function permitirNovoAviso() {
    if (!confirm('Permitir que a notificação seja enviada de novo? Os alunos podem receber o aviso outra vez.')) return;
    try { await updateDoc(schoolRef(), { 'resumo.pushEm': deleteField() }); delete S.cfg.pushEm; S.msg = { t: 'ok', x: 'Ok: o aviso pode sair de novo na próxima verificação.' }; }
    catch (e) { S.msg = { t: 'erro', x: 'Não consegui: ' + (e && e.message ? e.message : e) }; }
    render();
  }

  /* ───────── recado e slides escondidos de um aluno ───────── */
  async function salvarRecado(uid) {
    const t = (document.getElementById('czrs-recado') || {}).value || '';
    const ocultar = [...document.querySelectorAll('#czrs-ocultar input:checked')].map(i => i.value);
    try {
      await updateDoc(doc(db, 'students', uid, 'resumo', String(S.ano)), { recado: t.trim() ? t.trim() : deleteField(), ocultar: ocultar.length ? ocultar : deleteField() });
      const ant = S.exist[uid] || {};
      if (t.trim()) ant.recado = t.trim(); else delete ant.recado;
      if (ocultar.length) ant.ocultar = ocultar; else delete ant.ocultar;
      S.exist[uid] = ant;
      S.msg = { t: 'ok', x: 'Recado salvo.' }; S.editUid = null;
    } catch (e) { S.msg = { t: 'erro', x: 'Não consegui salvar o recado: ' + (e && e.message ? e.message : e) }; }
    render();
  }

  /* ───────── tela ───────── */
  function statusLib() {
    const t = Date.parse(S.cfg.liberarEm || '');
    if (isNaN(t)) return ['off', '⚪ Desligado — nenhum aluno vê nada (só você, pelo 👁)'];
    if (t > Date.now()) return ['wait', '🟡 Agendado para ' + brDT(new Date(t).toISOString())];
    return ['on', '🟢 Liberado desde ' + brDT(new Date(t).toISOString())];
  }
  const chk = (lista, id) => lista.includes(id) ? 'checked' : '';

  function linhaAluno(s) {
    const novo = S.calc && S.calc.docs[s.uid], gravado = S.exist[s.uid], d = novo || gravado;
    const fora = F.excluir.includes(s.uid);
    const ex = gravado || {};
    let clube = '<span class="czrs-chip">sem dados</span>', top = '', talk = '—', aulas = '—';
    if (d) {
      aulas = d.aulas ? d.aulas.total : '—';
      talk = d.fala ? d.fala.pct + '%' : '<small>oculto</small>';
      const p = d.principal;
      clube = p && CAT[p.id] ? `<span class="czrs-chip ok">${CAT[p.id][0]} ${esc(CAT[p.id][1])} · ${p.bucket}%</span>` : '<span class="czrs-chip">🌱 Começos</span>';
      top = (d.top1 || []).filter(m => CAT[m]).map(m => `<span class="czrs-chip gold">🥇 ${CAT[m][0]}</span>`).join('');
    } else clube = fora ? '<span class="czrs-chip">fora do ranking</span>' : (S.calc ? '<span class="czrs-chip">sem dados no ano</span>' : '<span class="czrs-chip">ainda não calculado</span>');
    const fonte = novo && !S.calc.gravado ? '<small>novo, falta gravar</small>' : gravado ? '<small>gravado ' + esc(brD(gravado.geradoEm)) + '</small>' : '';
    const visto = ex.vistoEm ? esc(brD(ex.vistoEm)) : '—';
    const quiz = ex.quizAcertos != null ? ex.quizAcertos + '/3' : '—';
    const comp = ex.compartilhou ? ex.compartilhou : '—';
    return `<div class="czrs-tr${fora ? ' out' : ''}">
      <div class="nm"><b>${esc(nameOf(s))}</b>${s.archived ? ' <span class="czrs-chip">ex-aluno</span>' : ''}${recebe(s) ? '' : ' <span class="czrs-chip">não recebe</span>'}${fonte}</div>
      <div data-l="Aulas">${aulas}</div><div data-l="Talk time">${talk}</div><div data-l="Melhor categoria">${clube}</div><div data-l="Top 1">${top || '—'}</div>
      <div data-l="Visto em">${visto}</div><div data-l="Quiz">${quiz}</div><div data-l="Compartilhou">${comp}</div>
      <div class="czrs-acts">
        <label class="czrs-chip" title="Tirar o aluno do ranking (ex.: conta de teste). Recalcule depois."><input type="checkbox" data-f="incluir" data-uid="${esc(s.uid)}" ${fora ? '' : 'checked'}> no ranking</label>
        <button class="czrs-btn sm pri" data-act="previa" data-uid="${esc(s.uid)}" title="Ver o resumo como o aluno vai ver (dados de agora, nada é gravado)">👁 Ver</button>
        <button class="czrs-btn sm" data-act="recado" data-uid="${esc(s.uid)}" ${gravado ? '' : 'disabled'} title="Recado do professor e slides escondidos">${ex.recado ? '✏️ Recado ✓' : '✏️ Recado'}</button>
      </div></div>`;
  }

  function resumoStats() {
    if (!S.calc) return '';
    const { stats, docs } = S.calc, c = {};
    const nome = {}; S.rows.forEach(r => { nome[r.uid] = r.firstName || String(nameOf(r)).split(' ')[0]; });
    Object.keys(docs).forEach(u => (docs[u].top1 || []).forEach(m => { (c[m] = c[m] || []).push(nome[u] || '?'); }));
    const cards = R.METRICS.map(m => `<div><b>${CAT[m][0]} ${esc(CAT[m][1])}</b>${c[m] ? '🥇 ' + esc(c[m].join(', ')) : '<span style="color:var(--muted)">sem Top 1</span>'}<small style="display:block;color:var(--muted)">${stats.porCategoria[m]} alunos na lista</small></div>`).join('');
    const falhas = S.calc.falhas.length ? `<div class="czrs-msg erro">${S.calc.falhas.length} arquivo(s) não puderam ser lidos (ficam de fora do talk time e das palavras): ${esc(S.calc.falhas.slice(0, 6).join(', '))}${S.calc.falhas.length > 6 ? '…' : ''}</div>` : '';
    return `<div class="czrs-stats">${cards}</div>${falhas}`;
  }

  const hms = seg => { const m = Math.round(seg / 60), h = Math.floor(m / 60); return h ? `${h} h ${p2(m % 60)} min` : `${m} min`; };
  const diaMes = k => k ? k.slice(8, 10) + '/' + k.slice(5, 7) : '—';
  function cartaoTempo() {
    const titulo = '⏱️ Presença e tempo de estudo: todos os alunos';
    if (!S.calc) return `<div class="czrs-card"><h3>${titulo}</h3>
      <div class="sub">Aulas seguidas sem faltar, dias e tempo no app de cada um. Aparece depois de calcular (o 👁 Ver agora também calcula).</div>
      <div class="czrs-row"><button class="czrs-btn pri" data-act="calcular" ${S.busy ? 'disabled' : ''}>${S.busy === 'calc' ? 'Calculando...' : 'Calcular agora'}</button></div></div>`;
    const max = Math.max(1, ...S.calc.tempos.map(t => t.seg));
    const n = v => v == null ? '—' : v;
    return `<div class="czrs-card"><h3>${titulo}</h3>
      <div class="sub">Ordenado pelo <b>tempo total no app</b>, sem importar quando cada um começou. O app só mede tempo e dias desde ${diaMes(S.calc.inicio)}: antes disso nada foi registrado. As <b>aulas sem faltar</b> são as mesmas do “Progresso” do aluno e contam desde a 1ª pós-aula no app (dá para somar aulas anteriores nos dados do aluno). Quem está desmarcado em “no ranking” não entra.</div>
      <div class="czrs-tempos"><div class="czrs-tp hd"><b></b><span class="n">Aluno</span><span class="barra-h">Tempo no app</span><span class="v">Total</span><span>Dias no app</span><span>Dias seguidos</span><span>Aulas sem faltar</span><span>Aulas / faltas</span></div>
      ${S.calc.tempos.map((t, i) => `<div class="czrs-tp"><b>${i + 1}º</b><span class="n">${esc(t.nome)}</span><span class="barra"><i style="width:${Math.round(100 * t.seg / max)}%"></i></span><span class="v">${t.seg ? hms(t.seg) : 'sem uso'}</span><span data-l="Dias no app">${t.dias}</span><span data-l="Dias seguidos">${t.seqApp}</span><span data-l="Aulas sem faltar">${t.aulas == null ? '<small>sem grade</small>' : `<b>${t.aulas}</b>${t.aulasAtual ? ` <small>agora ${t.aulasAtual}</small>` : ''}`}</span><span data-l="Aulas / faltas">${n(t.nAulas)} / ${n(t.faltas)}${t.regDesde ? ` <small>desde ${diaMes(t.regDesde)}</small>` : ''}</span></div>`).join('')}</div></div>`;
  }

  function cartaoQuem() {
    const dados = S.todos.map(s => ({ s, q: regra(s), vai: recebe(s) }))
      .sort((x, y) => (y.vai - x.vai) || (x.q.ex - y.q.ex) || porNome(x.s, y.s));
    const vao = dados.filter(x => x.vai), nEx = vao.filter(x => x.q.ex).length, sem = vao.filter(x => !temAviso(x.s)).length;
    const linha = ({ s, q, vai }) => {
      const mao = typeof F.manual[s.uid] === 'boolean' && F.manual[s.uid] !== q.pelaRegra;
      return `<label class="czrs-q${vai ? '' : ' out'}"><input type="checkbox" data-f="recebe" data-uid="${esc(s.uid)}" ${vai ? 'checked' : ''} ${F.excluir.includes(s.uid) ? 'disabled' : ''}>
        <span class="n"><b>${esc(nameOf(s))}</b>${q.ex ? ' <span class="czrs-chip">ex-aluno</span>' : ''}${mao ? ' <span class="czrs-chip gold">escolha sua</span>' : ''}${q.recente && vai ? ' <span class="czrs-chip ok">🌱 começou há pouco</span>' : ''}${F.excluir.includes(s.uid) ? ' <span class="czrs-chip">fora do ranking</span>' : ''}</span>
        <span class="d">${q.dias == null ? 'sem data' : q.dias + ' dias'} <small>${q.inicio ? brD(q.inicio + 'T12:00:00-03:00') + (q.ex && q.fim ? ' a ' + brD(q.fim + 'T12:00:00-03:00') : ' até ' + brD(ateKey() + 'T12:00:00-03:00')) : ''}</small></span>
        <span class="a">${temAviso(s) ? '🔔 recebe aviso' : '<small>sem notificação ativada</small>'}</span></label>`;
    };
    return `<div class="czrs-card"><h3>📬 Quem recebe: ${vao.length} alunos <span class="czrs-chip">${vao.length - nEx} ativos · ${nEx} ex-alunos</span></h3>
      <div class="sub">Recebe <b>todo aluno atual</b>. Ex-aluno recebe se estudou <b>${R.DEFAULTS.minDiasRecebe} dias ou mais desde ${brD(R.DEFAULTS.appDesde + 'T12:00:00-03:00')}</b>, quando o app começou. Quem começou há menos que isso lê no resumo que faz pouco tempo que vocês têm aula. Você pode marcar ou desmarcar qualquer um.${sem ? ` ${sem} de quem recebe não ativou a notificação: vê quando abrir o app.` : ''}</div>
      <div class="czrs-qs">${dados.map(linha).join('')}</div>
      <div class="czrs-row"><button class="czrs-btn pri" data-act="salvar-cfg" ${S.busy ? 'disabled' : ''}>Salvar configurações</button></div></div>`;
  }

  function editor() {
    const s = S.rows.find(r => r.uid === S.editUid); if (!s) return '';
    const ex = S.exist[s.uid] || {}, oc = ex.ocultar || [];
    return `<div class="czrs-card" style="border-color:var(--accent)">
      <h3>✏️ Recado para ${esc(nameOf(s))}</h3>
      <div class="sub">Aparece num slide só dele, “Um recado do professor”, antes do quiz. Deixe vazio para não mostrar.</div>
      <textarea id="czrs-recado" maxlength="600" placeholder="Ex.: Ana, olhar o seu inglês de agosto e o de hoje é muito bom...">${esc(ex.recado || '')}</textarea>
      <div class="sub" style="margin-top:10px"><b>Esconder slides deste aluno</b> (se algum não ficou bom para ele):</div>
      <div class="czrs-checks" id="czrs-ocultar">${OCULTAVEIS.map(([id, nm]) => `<label><input type="checkbox" value="${id}" ${oc.includes(id) ? 'checked' : ''}> ${esc(nm)}</label>`).join('')}</div>
      <div class="czrs-row"><button class="czrs-btn pri" data-act="salvar-recado" data-uid="${esc(s.uid)}">Salvar</button><button class="czrs-btn" data-act="fechar-recado">Cancelar</button></div></div>`;
  }

  function render() {
    const el = root(); if (!el) return;
    if (S.error) { el.innerHTML = `<div class="czrs-msg erro">${esc(S.error)}</div><div class="czrs-row"><button class="czrs-btn" data-act="recarregar">Tentar de novo</button></div>`; return; }
    const [stCls, stTxt] = statusLib(), busy = !!S.busy;
    const nGrav = Object.values(S.exist).filter(Boolean).length;
    const pronto = S.calc ? destinatarios().length : 0;
    el.innerHTML = `
    <div class="czrs-head"><h2>✨ Science Highlights ${S.ano}</h2>
      <p>O “Wrapped” do aluno: os melhores momentos do ano, o ranking entre todos os alunos da escola (só a melhor categoria de cada um, nunca a pior), Top 1, quiz e cartões para compartilhar. Você calcula e grava aqui; o aluno só vê na data de liberação.</p></div>
    ${S.msg ? `<div class="czrs-msg ${S.msg.t}">${esc(S.msg.x)}</div>` : ''}

    <div class="czrs-card" style="border-color:var(--accent)"><h3>👁 Ver como os alunos vão ver</h3>
      <div class="sub">Abre o resumo do jeito que o aluno vai ver quando você liberar, com os dados de agora. Calcula sozinho na primeira vez (cerca de um minuto) e não grava nada. Use ‹ e › para passar de aluno em aluno, ou o 👁 Ver na lista.</div>
      <div class="czrs-row"><button class="czrs-btn pri" data-act="previa" data-uid="" ${S.rows.length ? '' : 'disabled'}>👁 Ver agora</button></div></div>

    <div class="czrs-card"><h3>🚀 Liberação <span class="czrs-status ${stCls}">${stTxt}</span></h3>
      <div class="sub">No dia, é um clique: calcula com os números do dia, grava, libera para quem está em “Quem recebe” e manda a notificação. Antes de valer, aparece uma confirmação com os nomes.</div>
      <div class="czrs-aviso"><small>🔔 Notificação que cada um recebe</small><b>${esc(AVISO_TITULO(S.ano))}</b><span>${esc(AVISO_CORPO)}</span><small style="margin-top:8px">🌱 Para quem começou há pouco</small><span>${esc(AVISO_RECENTE)}</span></div>
      <div class="czrs-row"><button class="czrs-btn ok grande" data-act="liberar" ${busy || stCls === 'on' ? 'disabled' : ''}>${S.busy === 'libera' ? 'Liberando...' : stCls === 'on' ? '✓ Liberado' : '🚀 Liberar agora e avisar ' + S.todos.filter(recebe).length + ' alunos'}</button></div>
      <div class="sub">${S.cfg.pushEm ? '🔔 Notificação já enviada em ' + esc(brDT(S.cfg.pushEm)) + '. <a href="#" data-act="novo-aviso">permitir novo envio</a>' : `A notificação sai sozinha alguns minutos depois (a verificação roda a cada ~15 min, e às vezes atrasa). Para sair na hora: <a href="${AVISO_NA_HORA}" target="_blank" rel="noopener">abrir no GitHub</a> → Run workflow → dry_run = 0.`}</div>
      <details class="czrs-ag"><summary>Agendar uma data ou desligar</summary>
        <div class="czrs-row"><label>Liberar em <input type="datetime-local" data-f="liberarEm" value="${esc(F.liberarEm)}"></label>
          <label class="czrs-chip" style="padding:5px 10px"><input type="checkbox" data-f="push" ${F.push ? 'checked' : ''}> Avisar por notificação quando liberar</label></div>
        <div class="sub">Agendando, é preciso gravar os resumos (passo 2) antes da data.</div>
        <div class="czrs-row"><button class="czrs-btn pri" data-act="salvar-cfg" ${busy ? 'disabled' : ''}>Salvar configurações</button>
          <button class="czrs-btn" data-act="desligar" ${busy ? 'disabled' : ''}>Desligar (apagar a data)</button></div></details></div>

    ${cartaoQuem()}

    <div class="czrs-card"><h3><span class="czrs-n">1</span> Calcular</h3>
      <div class="sub">Lê as pós-aulas, atividades, vocabulário, uso do app e o Desafio dos alunos ativos e dos ex-alunos que recebem, e monta o ranking. Leva cerca de um minuto. Pode refazer quantas vezes quiser: o recado e o que o aluno já fez são mantidos.</div>
      <div class="czrs-row"><label>Esconder o talk time abaixo de <input type="number" min="0" max="60" style="width:70px" data-f="talkMin" value="${esc(F.talkMin)}"> %</label>
        <button class="czrs-btn pri" data-act="calcular" ${busy ? 'disabled' : ''}>${S.busy === 'calc' ? 'Calculando...' : (S.calc ? '↻ Calcular de novo' : 'Calcular resumos')}</button>
        ${S.mudou ? '<span class="czrs-chip" style="background:#fff7e6;border-color:#f7d9a0;color:#9a5b05">mudou algo: recalcule</span>' : ''}</div>
      <div class="czrs-prog" id="czrs-prog">${esc(S.prog)}</div>
      ${resumoStats()}</div>

    <div class="czrs-card"><h3><span class="czrs-n">2</span> Gravar no app</h3>
      <div class="sub">${S.calc ? `${pronto} resumos prontos (calculados ${esc(brDT(S.calc.quando.toISOString()))}).` : 'Calcule primeiro.'} Gravar não libera nada para o aluno: só o botão de liberar (ou a data agendada). ${nGrav ? nGrav + ' alunos já têm resumo gravado.' : ''}</div>
      <div class="czrs-row"><button class="czrs-btn ok" data-act="gravar" ${(busy || !S.calc || S.mudou || (S.calc && S.calc.gravado)) ? 'disabled' : ''}>${S.busy === 'grava' ? 'Gravando...' : (S.calc && S.calc.gravado ? '✓ ' + pronto + ' resumos gravados' : 'Gravar ' + (pronto || '') + ' resumos')}</button></div></div>

    ${editor()}

    ${cartaoTempo()}

    <div class="czrs-card"><h3>Alunos</h3>
      <div class="sub">👁 Ver mostra o resumo de cada um. “Visto”, “Quiz” e “Comp.” mostram o que o aluno já fez (depois da liberação). Desmarque “no ranking” para contas de teste.</div>
      <div class="czrs-t"><div class="czrs-tr hd"><div>Aluno</div><div>Aulas</div><div>Talk</div><div>Melhor categoria</div><div>Top 1</div><div>Visto</div><div>Quiz</div><div>Comp.</div><div></div></div>
        ${S.rows.map(linhaAluno).join('') || '<div class="czrs-load">Nenhum aluno.</div>'}</div></div>

    <div class="czrs-card"><h3>O que o aluno pode compartilhar</h3>
      <div class="sub">O aluno escolhe, uma a uma, as imagens que quer postar. Aqui você decide quais ficam disponíveis (o app já vem com todas marcadas).</div>
      <div class="czrs-checks">${SLIDES.map(([id, nm]) => `<label><input type="checkbox" data-f="slide" value="${id}" ${chk(F.slides, id)}> ${esc(nm)}</label>`).join('')}</div>
      <div class="sub" style="margin-top:12px"><b>Cartões prontos</b></div>
      <div class="czrs-checks">${CARTOES.map(([id, nm]) => `<label><input type="checkbox" data-f="cartao" value="${id}" ${chk(F.cartoes, id)}> ${esc(nm)}</label>`).join('')}</div>
      <div class="czrs-row"><button class="czrs-btn pri" data-act="salvar-cfg" ${busy ? 'disabled' : ''}>Salvar configurações</button></div></div>

    <details class="czrs-how"><summary>Como o ranking funciona</summary><ul>
      <li>Quem recebe: todo aluno atual, e o ex-aluno com ${R.DEFAULTS.minDiasRecebe} dias de curso ou mais desde que o app começou (ou a sua escolha na lista). O ranking compara todos os alunos atuais mais os ex-alunos que recebem.</li>
      <li>9 categorias: talk time, exercícios certos, exercícios respondidos, aulas, aulas sem faltar, dias seguidos no app, tempo no app, Desafio e evolução.</li>
      <li>O aluno só vê a MELHOR categoria dele, e só se estiver na metade de cima (“entre os 10% que mais…”). Nunca vê posição ruim nem quantos alunos existem.</li>
      <li>Nas categorias de volume (certos, respondidos, aulas) a faixa usa a média por semana de curso, para quem entrou depois não ficar atrás. O <b>tempo de estudo no app</b> e o <b>Top 1</b> valem pelo total. Cada tela do aluno diz por extenso como foi contado.</li>
      <li>Top 1 com empate vale para todos os empatados, mas só se forem ${R.DEFAULTS.maxEmpateTop1} ou menos. O ranking só aparece com pelo menos ${R.DEFAULTS.minAlunos} alunos na categoria.</li>
      <li>Talk time só aparece se for ${esc(F.talkMin)}% ou mais, ou se o aluno estiver na metade de cima da escola.</li>
      <li>Evolução: ganho de acerto entre o primeiro e o último mês, com pelo menos ${R.DEFAULTS.evoMinEx} exercícios em cada. O tempo de estudo só existe desde que a coleta do app começou.</li>
      <li>Cartões <b>🔬 Ciência</b> (no app do aluno, com a fonte na tela): constância × 66 dias para formar um hábito (Lally, 2010), acerto × ponto ideal de 85% (Wilson, 2019), palavras que voltaram (Cepeda, 2006), erro corrigido (Butterfield e Metcalfe, 2001) e efeito do teste no quiz (Roediger e Karpicke, 2006). Só aparecem quando o resultado do aluno é positivo: constância a partir de 14 dias seguidos, acerto final a partir de 75% e palavra com 3 reencontros ou mais. Os textos ficam em <code>rsmCiencia</code>, no resumo.jsx.</li>
    </ul></details>`;
  }

  /* ───────── eventos ───────── */
  function bind() {
    const el = root(); if (!el || el._czrs) return; el._czrs = true;
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const a = b.dataset.act, uid = b.dataset.uid;
      if (a === 'novo-aviso') { e.preventDefault(); permitirNovoAviso(); }
      else if (a === 'calcular') calcular();
      else if (a === 'gravar') gravar();
      else if (a === 'liberar') liberar();
      else if (a === 'salvar-cfg') salvarCfg();
      else if (a === 'desligar') { F.liberarEm = ''; salvarCfg(); }
      else if (a === 'previa') abrirPrevia(uid);
      else if (a === 'recado') { S.editUid = uid; render(); const t = document.getElementById('czrs-recado'); if (t) { t.scrollIntoView({ block: 'center' }); t.focus(); } }
      else if (a === 'fechar-recado') { S.editUid = null; render(); }
      else if (a === 'salvar-recado') salvarRecado(uid);
      else if (a === 'recarregar') load(true);
    });
    el.addEventListener('change', e => {
      const f = e.target.dataset && e.target.dataset.f; if (!f) return;
      if (f === 'liberarEm') { F.liberarEm = e.target.value; mudouQuem(); render(); }
      else if (f === 'recebe') { const u = e.target.dataset.uid, r = S.todos.find(x => x.uid === u); delete F.manual[u]; if (r && regra(r).pelaRegra !== e.target.checked) F.manual[u] = e.target.checked; mudouQuem(); S.msg = { t: 'ok', x: 'Mudou quem recebe. Clique em “Salvar configurações” para guardar.' }; render(); }
      else if (f === 'push') F.push = e.target.checked;
      else if (f === 'talkMin') { F.talkMin = e.target.value; if (S.calc) { S.mudou = true; render(); } }
      else if (f === 'slide' || f === 'cartao') { const l = f === 'slide' ? F.slides : F.cartoes, v = e.target.value, i = l.indexOf(v); if (e.target.checked && i < 0) l.push(v); if (!e.target.checked && i >= 0) l.splice(i, 1); }
      else if (f === 'incluir') { const u = e.target.dataset.uid, i = F.excluir.indexOf(u); if (!e.target.checked && i < 0) F.excluir.push(u); if (e.target.checked && i >= 0) F.excluir.splice(i, 1); S.mudou = !!S.calc; render(); }
    });
  }

  return { load: force => { bind(); return load(force); } };
}
