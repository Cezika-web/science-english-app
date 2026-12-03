/* Aba "Resumo anual" do painel do professor.
 *
 * O resumo (estilo "Wrapped") de cada aluno é CALCULADO aqui, no navegador do painel, e GRAVADO em
 * `students/{uid}/resumo/{ano}`; o app do aluno (../resumo.jsx) só mostra. O cálculo é o de ../resumo-calc.js
 * (o mesmo dos testes). O ranking é "entre todos os alunos da escola", por isso precisa de todos de uma vez.
 *
 * Passo a passo na tela:  1) Calcular  →  2) Gravar  →  3) (data de liberação) o aluno passa a ver.
 * "👁 Ver" mostra o resumo como o aluno vai ver: calcula com os dados de agora (se ainda não calculou) e abre o app em modo
 * espelho dentro do painel. NÃO grava nada: o resumo calculado vai pelo localStorage (`czk-previa-resumo:{uid}`, ?previa=1).
 *
 * Configuração em `schools/{escola}.resumo`:
 *   ano, liberarEm (ISO com -03:00; vazio = desligado), push (avisar quando liberar), pushEm (preenchido pela GitHub Action),
 *   slides (o que o aluno pode compartilhar), cartoes, talkMin, excluir (uids fora do ranking).
 * Por aluno, o professor pode escrever um recado (`recado`) e esconder slides (`ocultar`); isso sobrevive a um novo cálculo.
 */
const R = window.CzkResumo;

const CAT = {
  fala: ['💬', 'Talk time'], acerto: ['🎯', 'Exercícios certos'], atividades: ['✅', 'Exercícios respondidos'], aulas: ['🎓', 'Aulas feitas'],
  constancia: ['🔥', 'Constância'], minutos: ['⏱️', 'Tempo de estudo'], desafio: ['🏆', 'Desafio'], evolucao: ['📈', 'Evolução'],
};
// o que o aluno pode compartilhar (ids iguais aos do app); "top1" liga a aba 🥇 Top 1 e o slide dourado
const SLIDES = [['aulas', 'Aulas ao vivo'], ['minutos', 'Minutos de estudo'], ['palavras', 'Palavras novas'], ['chunks', 'Expressões'], ['gramatica', 'Gramática'],
  ['erro', 'Erro que virou aprendizado'], ['constancia', 'Constância'], ['melhor', 'Melhor momento'], ['evolucao', 'Evolução'], ['clube', 'Clube'],
  ['ranking', 'Entre todos os alunos'], ['top1', '🥇 Top 1'], ['fim', 'Resultado final']];
const CARTOES = [['a', 'Resumão'], ['b', 'Clube'], ['c', 'Jornada'], ['d', 'Pôster de palavras'], ['e', 'Só o ranking']];
const OCULTAVEIS = SLIDES.filter(s => s[0] !== 'fim');
const GUARDAR = ['recado', 'recadoAudio', 'ocultar', 'vistoEm', 'quizAcertos', 'compartilhou'];   // campos que um novo cálculo NÃO apaga

export function initResumoAdmin(ctx) {
  const { db, collection, getDocs, getDoc, doc, setDoc, updateDoc, serverTimestamp, deleteField } = ctx;
  const root = () => document.getElementById('resumo-root');
  const escola = () => ctx.getEscola();
  const schoolRef = () => doc(db, 'schools', escola());
  const ANO = 2026;

  const S = {
    loaded: false, loading: false, error: '', msg: null,                 // msg: { t:'ok'|'erro', x:'texto' }
    ano: ANO, cfg: {}, rows: [], exist: {}, calc: null, busy: '', prog: '', mudou: false, editUid: null, previa: null,
  };
  let F = { liberarEm: '', push: true, slides: SLIDES.map(s => s[0]), cartoes: CARTOES.map(c => c[0]), talkMin: R.DEFAULTS.talkMin, excluir: [] };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nameOf = s => s.name || s.firstName || 'Aluno';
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
      S.rows = rows.filter(r => !r.archived).slice().sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'pt', { sensitivity: 'base' }));
      const sc = await getDoc(schoolRef());
      S.cfg = (sc.exists() && sc.data().resumo) || {};
      S.ano = Number(S.cfg.ano) || ANO;
      F = {
        liberarEm: toInput(S.cfg.liberarEm), push: S.cfg.push !== false,
        slides: Array.isArray(S.cfg.slides) ? S.cfg.slides.slice() : SLIDES.map(s => s[0]),
        cartoes: Array.isArray(S.cfg.cartoes) ? S.cfg.cartoes.slice() : CARTOES.map(c => c[0]),
        talkMin: Number(S.cfg.talkMin) || R.DEFAULTS.talkMin, excluir: Array.isArray(S.cfg.excluir) ? S.cfg.excluir.slice() : [],
      };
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
    await pool(S.rows, 6, async s => {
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
        const [pos, act, voc, uso] = await Promise.all([g('posaulas'), g('activities'), g('vocabulario'), g('usage')]);
        dados[s.uid] = { s, pos: pos.docs.map(d => ({ id: d.id, ...d.data() })), act: act.docs.map(d => d.data()), voc: voc.docs.map(d => d.data()), uso: uso.docs.map(d => ({ date: d.id, secs: (d.data() || {}).secs || {} })) };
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
        student: { uid: d.s.uid, name: d.s.name, firstName: d.s.firstName, level: d.s.level, createdAt: d.s.createdAt, metaDiaMin: d.s.metaEstudo && d.s.metaEstudo.diaMin },
        posts: d.pos.map(p => ({ id: p.id, classDate: p.classDate, createdAt: p.createdAt, readAt: p.readAt, topic: p.topic, html: p.html, talkTime: p.talkTime })),
        activities: d.act.map(a => ({ status: a.status, finalizada: !!a.finalizada, summary: a.summary, correctedAt: a.correctedAt, createdAt: a.createdAt })),
        usage: d.uso,
        vocab: d.voc.map(v => ({ en: v.en, pt: v.pt, date: v.date })),
        desafio: desafio[d.s.uid] || [],
      }));
      const out = R.computeAll(inputs, { ano, talkMin: Number(F.talkMin) || R.DEFAULTS.talkMin });
      S.calc = { quando: new Date(), docs: out.docs, stats: out.stats, falhas, nAlunos: alunos.length };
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
    const semanas = await getDocs(collection(db, 'challengeWeeks')).catch(() => ({ docs: [] }));
    const chaves = semanas.docs.map(d => d.id).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && +k.slice(0, 4) === ano);
    await pool(chaves, 6, async k => {
      try {
        const s = await getDoc(doc(db, 'challengeRankings', k));
        if (!s.exists()) return;
        (s.data().ranking || []).forEach(r => { if (r && r.uid) (por[r.uid] = por[r.uid] || []).push({ weekKey: k, score: Number(r.score || 0) }); });
      } catch (e) { falhas.push('Desafio ' + k); }          // semana ainda não revelada: o Firestore não deixa ler
    });
    return por;
  }

  /* ───────── passo 2: gravar ───────── */
  async function gravar() {
    if (S.busy || !S.calc) return;
    const uids = Object.keys(S.calc.docs).filter(u => S.rows.some(r => r.uid === u));
    if (!uids.length) return;
    if (!confirm(`Gravar ${uids.length} resumos no app?\n\nIsso só grava. O aluno só vê na data de liberação.\nRecados, slides escondidos e o que o aluno já fez (quiz, visto) são mantidos.`)) return;
    S.busy = 'grava'; S.msg = null; render();
    let ok = 0; const erros = [];
    try {
      await pool(uids, 5, async uid => {
        try {
          const novo = JSON.parse(JSON.stringify(S.calc.docs[uid]));        // sem undefined (o Firestore recusa)
          const ref = doc(db, 'students', uid, 'resumo', String(S.ano));
          // relê o que está gravado AGORA: o aluno pode ter aberto o resumo, feito o quiz ou compartilhado depois que a aba carregou
          const atual = await getDoc(ref).then(s => (s.exists() ? s.data() : {})).catch(() => S.exist[uid] || {});
          GUARDAR.forEach(k => { if (atual[k] !== undefined) novo[k] = atual[k]; });
          await setDoc(ref, novo);
          ok++; setProg(`Gravando... ${ok}/${uids.length}`);
        } catch (e) { erros.push(uid); console.error('Resumo de', uid, e); }
      });
      // garante que a escola tem o bloco de configuração (sem isso o modo espelho não abre)
      await updateDoc(schoolRef(), { 'resumo.ano': S.ano }).catch(() => {});
      await lerGravados();
      if (!erros.length) S.calc.gravado = true;
      S.msg = erros.length
        ? { t: 'erro', x: `${ok} gravados, ${erros.length} falharam (veja o console).` }
        : { t: 'ok', x: `${ok} resumos gravados. Use o 👁 para ver como o aluno vê.` };
    } catch (e) { S.msg = { t: 'erro', x: 'Não consegui gravar: ' + (e && e.message ? e.message : e) }; }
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
    ['recado', 'recadoAudio', 'ocultar'].forEach(k => { if (salvo[k] !== undefined) novo[k] = salvo[k]; });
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
  async function salvarCfg() {
    if (S.busy) return;
    S.busy = 'cfg'; render();
    try {
      const iso = fromInput(F.liberarEm);
      const upd = {
        'resumo.ano': S.ano, 'resumo.push': !!F.push,
        'resumo.slides': SLIDES.map(s => s[0]).filter(id => F.slides.includes(id)),
        'resumo.cartoes': CARTOES.map(c => c[0]).filter(id => F.cartoes.includes(id)),
        'resumo.talkMin': Number(F.talkMin) || R.DEFAULTS.talkMin, 'resumo.excluir': F.excluir.slice(),
        'resumo.liberarEm': iso || deleteField(),
      };
      await updateDoc(schoolRef(), upd);
      S.cfg = { ...S.cfg, ano: S.ano, push: !!F.push, slides: upd['resumo.slides'], cartoes: upd['resumo.cartoes'], talkMin: upd['resumo.talkMin'], excluir: F.excluir.slice() };
      if (iso) S.cfg.liberarEm = iso; else delete S.cfg.liberarEm;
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
      <div class="nm"><b>${esc(nameOf(s))}</b>${fonte}</div>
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
    const pronto = S.calc ? Object.keys(S.calc.docs).length : 0;
    el.innerHTML = `
    <div class="czrs-head"><h2>✨ Science Highlights ${S.ano}</h2>
      <p>O “Wrapped” do aluno: os melhores momentos do ano, o ranking entre todos os alunos da escola (só a melhor categoria de cada um, nunca a pior), Top 1, quiz e cartões para compartilhar. Você calcula e grava aqui; o aluno só vê na data de liberação.</p></div>
    ${S.msg ? `<div class="czrs-msg ${S.msg.t}">${esc(S.msg.x)}</div>` : ''}

    <div class="czrs-card" style="border-color:var(--accent)"><h3>👁 Ver como os alunos vão ver</h3>
      <div class="sub">Abre o resumo do jeito que o aluno vai ver quando você liberar, com os dados de agora. Calcula sozinho na primeira vez (cerca de um minuto) e não grava nada. Use ‹ e › para passar de aluno em aluno, ou o 👁 Ver na lista.</div>
      <div class="czrs-row"><button class="czrs-btn pri" data-act="previa" data-uid="" ${S.rows.length ? '' : 'disabled'}>👁 Ver agora</button></div></div>

    <div class="czrs-card"><h3><span class="czrs-n">1</span> Liberação <span class="czrs-status ${stCls}">${stTxt}</span></h3>
      <div class="sub">Deixe vazio para manter desligado. Os alunos só passam a ver na data e hora escolhidas (horário de Brasília).</div>
      <div class="czrs-row"><label>Liberar em <input type="datetime-local" data-f="liberarEm" value="${esc(F.liberarEm)}"></label>
        <label class="czrs-chip" style="padding:5px 10px"><input type="checkbox" data-f="push" ${F.push ? 'checked' : ''}> Avisar os alunos por notificação quando liberar</label></div>
      <div class="sub">${S.cfg.pushEm ? '🔔 Notificação já enviada em ' + esc(brDT(S.cfg.pushEm)) + '. <a href="#" data-act="novo-aviso">permitir novo envio</a>' : 'A notificação sai sozinha, alguns minutos depois da liberação (a verificação roda a cada ~15 min).'}</div>
      <div class="czrs-row"><button class="czrs-btn pri" data-act="salvar-cfg" ${busy ? 'disabled' : ''}>Salvar configurações</button>
        <button class="czrs-btn" data-act="desligar" ${busy ? 'disabled' : ''}>Desligar (apagar a data)</button></div></div>

    <div class="czrs-card"><h3><span class="czrs-n">2</span> Calcular</h3>
      <div class="sub">Lê as pós-aulas, atividades, vocabulário, uso do app e o Desafio de cada aluno ativo e monta o ranking. Leva cerca de um minuto. Pode refazer quantas vezes quiser: o recado e o que o aluno já fez são mantidos.</div>
      <div class="czrs-row"><label>Esconder o talk time abaixo de <input type="number" min="0" max="60" style="width:70px" data-f="talkMin" value="${esc(F.talkMin)}"> %</label>
        <button class="czrs-btn pri" data-act="calcular" ${busy ? 'disabled' : ''}>${S.busy === 'calc' ? 'Calculando...' : (S.calc ? '↻ Calcular de novo' : 'Calcular resumos')}</button>
        ${S.mudou ? '<span class="czrs-chip" style="background:#fff7e6;border-color:#f7d9a0;color:#9a5b05">mudou algo: recalcule</span>' : ''}</div>
      <div class="czrs-prog" id="czrs-prog">${esc(S.prog)}</div>
      ${resumoStats()}</div>

    <div class="czrs-card"><h3><span class="czrs-n">3</span> Gravar no app</h3>
      <div class="sub">${S.calc ? `${pronto} resumos prontos (calculados ${esc(brDT(S.calc.quando.toISOString()))}).` : 'Calcule primeiro.'} Gravar não libera nada para o aluno: só a data de liberação libera. ${nGrav ? nGrav + ' alunos já têm resumo gravado.' : ''}</div>
      <div class="czrs-row"><button class="czrs-btn ok" data-act="gravar" ${(busy || !S.calc || S.mudou || (S.calc && S.calc.gravado)) ? 'disabled' : ''}>${S.busy === 'grava' ? 'Gravando...' : (S.calc && S.calc.gravado ? '✓ ' + pronto + ' resumos gravados' : 'Gravar ' + (pronto || '') + ' resumos')}</button></div></div>

    ${editor()}

    <div class="czrs-card"><h3>Alunos</h3>
      <div class="sub">👁 Ver mostra o resumo de cada um. “Visto”, “Quiz” e “Comp.” mostram o que o aluno já fez (depois da liberação). Desmarque “no ranking” para contas de teste.</div>
      <div class="czrs-t"><div class="czrs-tr hd"><div>Aluno</div><div>Aulas</div><div>Talk</div><div>Melhor categoria</div><div>Top 1</div><div>Visto</div><div>Quiz</div><div>Comp.</div><div></div></div>
        ${S.rows.map(linhaAluno).join('') || '<div class="czrs-load">Nenhum aluno ativo.</div>'}</div></div>

    <div class="czrs-card"><h3>O que o aluno pode compartilhar</h3>
      <div class="sub">O aluno escolhe, uma a uma, as imagens que quer postar. Aqui você decide quais ficam disponíveis (o app já vem com todas marcadas).</div>
      <div class="czrs-checks">${SLIDES.map(([id, nm]) => `<label><input type="checkbox" data-f="slide" value="${id}" ${chk(F.slides, id)}> ${esc(nm)}</label>`).join('')}</div>
      <div class="sub" style="margin-top:12px"><b>Cartões prontos</b></div>
      <div class="czrs-checks">${CARTOES.map(([id, nm]) => `<label><input type="checkbox" data-f="cartao" value="${id}" ${chk(F.cartoes, id)}> ${esc(nm)}</label>`).join('')}</div>
      <div class="czrs-row"><button class="czrs-btn pri" data-act="salvar-cfg" ${busy ? 'disabled' : ''}>Salvar configurações</button></div></div>

    <details class="czrs-how"><summary>Como o ranking funciona</summary><ul>
      <li>8 categorias: talk time, exercícios certos, exercícios respondidos, aulas, constância, tempo de estudo, Desafio e evolução.</li>
      <li>O aluno só vê a MELHOR categoria dele, e só se estiver na metade de cima (“entre os 10% que mais…”). Nunca vê posição ruim nem quantos alunos existem.</li>
      <li>Nas categorias de volume (certos, respondidos, aulas, minutos) a faixa usa a média por semana de curso, para quem entrou depois não ficar atrás. O <b>Top 1</b> vale pelo total.</li>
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
      if (f === 'liberarEm') F.liberarEm = e.target.value;
      else if (f === 'push') F.push = e.target.checked;
      else if (f === 'talkMin') { F.talkMin = e.target.value; if (S.calc) { S.mudou = true; render(); } }
      else if (f === 'slide' || f === 'cartao') { const l = f === 'slide' ? F.slides : F.cartoes, v = e.target.value, i = l.indexOf(v); if (e.target.checked && i < 0) l.push(v); if (!e.target.checked && i >= 0) l.splice(i, 1); }
      else if (f === 'incluir') { const u = e.target.dataset.uid, i = F.excluir.indexOf(u); if (!e.target.checked && i < 0) F.excluir.push(u); if (e.target.checked && i >= 0) F.excluir.splice(i, 1); S.mudou = !!S.calc; render(); }
    });
  }

  return { load: force => { bind(); return load(force); } };
}
