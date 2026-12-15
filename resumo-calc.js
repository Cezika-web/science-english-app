/* ───────── Resumo anual: o cálculo ─────────
 *
 * Funções PURAS (sem Firebase): recebem os dados já lidos de cada aluno e devolvem o documento
 * `students/{uid}/resumo/{ano}` que o app do aluno (resumo.jsx) mostra. Roda no navegador do painel
 * (admin/resumo-admin.js) e no Node dos testes (functions/scripts/test_resumo.mjs): por isso é UMD e só usa regex,
 * nunca DOMParser.
 *
 * O que entra (por aluno):
 *   student     { uid, name, firstName, level, createdAt, metaDiaMin }
 *   posts       pós-aulas (students/{uid}/posaulas): { createdAt|classDate, topic, html, talkTime, readAt }
 *   activities  atividades: { status, summary:{ correct, errors:{bobo,mediano,grave} }, correctedAt, createdAt, finalizada }
 *   vocab       vocabulário (students/{uid}/vocabulario): { en, pt, date }
 *   usage       uso diário (students/{uid}/usage/{dia}): { date, secs:{ total } }
 *   desafio     pontos por semana do Desafio: [{ weekKey:'2026-10-12', score:920 }]
 *
 * Regras de produto (decididas pelo César em 12/11/2026):
 *   - Ranking "entre os X% de TODOS os alunos": só a MELHOR categoria de cada aluno, e só se ele estiver na metade de cima.
 *   - 8 categorias: talk time, exercícios certos, exercícios respondidos, aulas, constância, minutos de estudo, Desafio, evolução.
 *   - Top 1 = 1º lugar em TOTAL (empate: todos os empatados ganham). O ranking (faixas) usa a TAXA por semana de curso nas categorias
 *     de volume, para quem entrou depois não ficar atrás.
 *   - Talk time só aparece se não for baixo (cfg.talkMin, padrão 25%) ou se o aluno estiver na metade de cima do ranking de fala.
 *   - Evolução: ganho em pontos de acerto entre o 1º e o último mês completo; precisa de pelo menos 2 meses e cfg.evoMinEx exercícios em cada.
 *   - Nunca devolve posição ruim nem número de alunos para o aluno (o N fica só no resumo do painel).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CzkResumo = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Ordem = prioridade no desempate e ordem dos cartões Top 1.
  var METRICS = ['fala', 'acerto', 'atividades', 'aulas', 'presenca', 'constancia', 'minutos', 'desafio', 'evolucao'];
  var VOLUME = { acerto: 1, atividades: 1, aulas: 1 };   // categorias em que o ranking usa a taxa por semana de curso
  // O tempo de estudo no app (minutos) é pelo TOTAL, sem importar quando o aluno começou (pedido do César em 05/12/2026).
  var BUCKETS = [5, 10, 20, 25, 50];
  var DEFAULTS = { ano: 2026, minAlunos: 6, talkMin: 25, evoMinEx: 30, minAulasFala: 3, diaAtivoSeg: 180, minDiasUso: 7, metaDiaMinPadrao: 10, maxEmpateTop1: 3, minDiasRecebe: 90, appDesde: '2026-06-13' };
  var MES3 = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

  // Expressões (chunks) do app: [expressão, tradução]. Copiadas de ENGLISH_CHUNKS do index.html.
  var CHUNKS = [
  ["all of a sudden","de repente"],
  ["as a matter of fact","na verdade / por sinal"],
  ["as far as I know","até onde eu sei"],
  ["as soon as possible","assim que possível"],
  ["as well as","assim como / bem como"],
  ["at least","pelo menos"],
  ["at the end of the day","no final das contas"],
  ["by the way","a propósito"],
  ["catch up","colocar em dia / se atualizar"],
  ["come up with","ter uma ideia / criar"],
  ["count on","contar com"],
  ["deal with","lidar com"],
  ["due to","devido a"],
  ["end up","acabar (fazendo algo)"],
  ["even though","mesmo que / embora"],
  ["figure out","descobrir / entender"],
  ["first of all","antes de mais nada"],
  ["for instance","por exemplo"],
  ["get along with","se dar bem com"],
  ["get in touch","entrar em contato"],
  ["give up","desistir"],
  ["good at","bom em"],
  ["had better","é melhor"],
  ["hang out","sair / passar tempo com"],
  ["in a nutshell","em resumo / resumindo"],
  ["in charge of","responsável por"],
  ["in my opinion","na minha opinião"],
  ["in spite of","apesar de"],
  ["instead of","em vez de"],
  ["interested in","interessado(a) em"],
  ["keep an eye on","ficar de olho em"],
  ["keep in mind","ter em mente"],
  ["last but not least","por último, mas não menos importante"],
  ["little by little","aos poucos"],
  ["make up your mind","se decidir"],
  ["more or less","mais ou menos"],
  ["no matter what","não importa o quê"],
  ["on the other hand","por outro lado"],
  ["once in a while","de vez em quando"],
  ["put up with","aguentar / tolerar"],
  ["right away","imediatamente / agora mesmo"],
  ["run out of","ficar sem"],
  ["so far","até agora"],
  ["take into account","levar em conta"],
  ["take your time","sem pressa / fique à vontade"],
  ["the thing is","o problema é / a questão é"],
  ["to be honest","para ser sincero(a)"],
  ["used to","costumava"],
  ["worried about","preocupado(a) com"],
  ["would rather","preferir"]
  ];

  // Temas de gramática reconhecidos no título e nas correções das pós-aulas.
  var THEMES = [
    { id: 'passado',   nome: 'Passado simples',        re: /past simple|simple past|passado|\bwas\b|\bwere\b|\bdid\b|\bwent\b|irregular verbs|verbos irregulares/i },
    { id: 'presente',  nome: 'Presente simples',       re: /present simple|simple present|presente simples|\bdoes\b|\bdon.t\b|third person|terceira pessoa|rotina|routine/i },
    { id: 'continuo',  nome: 'Presente contínuo',      re: /present continuous|presente cont[ií]nuo|\bam\b.*\bing\b|\bare\b.*\bing\b|\bis\b.*\bing\b|gerund|-ing/i },
    { id: 'perfeito',  nome: 'Presente perfeito',      re: /present perfect|presente perfeito|\bhave been\b|\bhas been\b|\bever\b|\bnever\b.*\bbefore\b/i },
    { id: 'futuro',    nome: 'Futuro (will / going to)', re: /\bwill\b|going to|futuro|future/i },
    { id: 'educado',   nome: 'Pedidos educados',       re: /would like|\bcould you\b|\bcan i\b|\bmay i\b|pedido|polite|please|educad/i },
    { id: 'modais',    nome: 'Can, could e outros modais', re: /\bcan\b|\bcould\b|\bshould\b|\bmust\b|\bmight\b|modal|modais|dever/i },
    { id: 'comparar',  nome: 'Comparativos e superlativos', re: /compar|superlat|\bmore than\b|\bthe most\b|\bas\b.*\bas\b/i },
    { id: 'prepos',    nome: 'Preposições',            re: /preposi|preposition|\bin\b.*\bon\b.*\bat\b|\bon\b.*\bat\b|\bdepend on\b|\bat the\b/i },
    { id: 'perguntas', nome: 'Perguntas',              re: /question|pergunta|\bwh-|\bwhere\b|\bwhen\b|\bwhy\b|\bhow many\b|\bhow much\b|tag question/i },
    { id: 'condicional', nome: 'Condicional (if)',     re: /\bif\b|conditional|condicional|\bwould\b/i },
    { id: 'phrasal',   nome: 'Phrasal verbs',          re: /phrasal|\bgive up\b|\bfind out\b|\bhang out\b|\bturn on\b|\bget along\b|\bset up\b/i },
    { id: 'artigos',   nome: 'Artigos e plural',       re: /article|artigo|plural|\ba\b.*\ban\b|countable|cont[aá]vel|substantiv/i },
    { id: 'pronomes',  nome: 'Pronomes',               re: /pronoun|pronome|\bhis\b.*\bher\b|possessiv|\bmine\b|\byours\b|reflexiv/i },
    { id: 'passiva',   nome: 'Voz passiva',            re: /passive|passiva|\bwas made\b|\bis made\b|\bwas built\b/i },
    { id: 'vocab',     nome: 'Vocabulário do dia a dia', re: /vocabul|vocabulary|palavras|expressões|expressoes|idioms/i },
  ];

  // ───────── datas (sempre no horário de Brasília, UTC-3 fixo) ─────────
  function toDate(v) {
    if (!v) return null;
    if (v instanceof Date) return isNaN(v) ? null : v;
    if (typeof v === 'object') {
      if (typeof v.toDate === 'function') { var d0 = v.toDate(); return isNaN(d0) ? null : d0; }
      if (typeof v.seconds === 'number') return new Date(v.seconds * 1000);
      if (typeof v._seconds === 'number') return new Date(v._seconds * 1000);
    }
    var d = new Date(v);
    return isNaN(d) ? null : d;
  }
  function brt(d) { return new Date(d.getTime() - 3 * 3600000); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dayKey(d) { var t = brt(d); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()); }
  function monthKey(d) { var t = brt(d); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1); }
  function keyDate(k) { return new Date(k + 'T12:00:00-03:00'); }
  function addDays(k, n) { return dayKey(new Date(keyDate(k).getTime() + n * 86400000)); }
  function weekdayOf(k) { return brt(keyDate(k)).getUTCDay(); }
  function yearOf(d) { return brt(d).getUTCFullYear(); }
  function mondayOf(d) { var k = dayKey(d), wd = weekdayOf(k); return addDays(k, -((wd + 6) % 7)); }

  // ───────── texto ─────────
  function decode(s) {
    return String(s == null ? '' : s)
      .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"').replace(/&#0?39;|&apos;|&rsquo;|&lsquo;/gi, "'")
      .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); })
      .replace(/&#x([0-9a-f]+);/gi, function (_, n) { return String.fromCharCode(parseInt(n, 16)); });
  }
  function text(html) { return decode(String(html == null ? '' : html).replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim(); }
  function plain(s) { return String(s || '').toLowerCase().replace(/[’‘`´]/g, "'"); }
  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function norm(s) { return plain(s).normalize ? plain(s).normalize('NFD').replace(/[̀-ͯ]/g, '') : plain(s); }
  function hasWord(haystackLower, needle) {
    var n = plain(needle).trim();
    if (!n || n.length < 2) return false;
    return new RegExp("(^|[^a-z0-9'])" + escRe(n).replace(/\s+/g, '\\s+') + "($|[^a-z0-9'])").test(haystackLower);
  }
  function num(v) { var m = String(v == null ? '' : v).replace(',', '.').match(/\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null; }
  function parseSeconds(txt) {
    if (txt == null) return null;
    var t = decode(txt).toLowerCase(), s = 0, ok = false, m;
    if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*h(?:ora)?s?\b/))) { s += parseFloat(m[1].replace(',', '.')) * 3600; ok = true; }
    if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*min/))) { s += parseFloat(m[1].replace(',', '.')) * 60; ok = true; }
    if ((m = t.match(/(\d+)\s*s(?:eg\w*)?(?![a-z])/))) { s += parseInt(m[1], 10); ok = true; }
    return ok ? s : null;
  }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(arr, rand) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // ───────── presença nas aulas ─────────
  // CÓPIA da conta de calculateAttendance do index.html (app do aluno), para o resumo mostrar o MESMO número que o aluno vê em
  // "Progresso" (aulas seguidas sem faltar). Se a regra mudar lá, mude aqui: o teste test_resumo.mjs compara as duas.
  function paAcento(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function paData(v) { if (!v) return null; var d = v.toDate ? v.toDate() : new Date(v); return isNaN(d) ? null : d; }
  function paDoArquivo(post) {
    var fontes = [post && post.filename, post && post.url, post && post.id].filter(Boolean).map(String);
    for (var i = 0; i < fontes.length; i++) {
      var v = fontes[i]; try { v = decodeURIComponent(v); } catch (e) {}
      var y, mo, dd, m = v.match(/(?:^|[^\d])(\d{2})[-_](\d{2})[-_](20\d{2})(?=[^\d]|$)/);
      if (m) { mo = m[1]; dd = m[2]; y = m[3]; } else { m = v.match(/(?:^|[^\d])(20\d{2})[-_](\d{2})[-_](\d{2})(?=[^\d]|$)/); if (m) { y = m[1]; mo = m[2]; dd = m[3]; } }
      if (!m) continue;
      var p = new Date(+y, +mo - 1, +dd);
      if (p.getFullYear() === +y && p.getMonth() === +mo - 1 && p.getDate() === +dd) return p;
    }
    return null;
  }
  function paRef(post) { return paDoArquivo(post) || paData(post && (post.classDate || post.createdAt)); }
  function paChave(v) { var d = paData(v); return d ? d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) : ''; }
  function paSoma(date, n) { var d = new Date(date.getFullYear(), date.getMonth(), date.getDate()); d.setDate(d.getDate() + n); return d; }
  function paFeriados(year) {
    var a = year % 19, b = Math.floor(year / 100), cc = year % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(cc / 4), k = cc % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451), mes = Math.floor((h + l - 7 * m + 114) / 31) - 1, dia = ((h + l - 7 * m + 114) % 31) + 1;
    var pascoa = new Date(year, mes, dia);
    var fixos = [[0, 1], [3, 21], [4, 1], [8, 7], [9, 12], [10, 2], [10, 15], [10, 20], [11, 25]].map(function (x) { return paChave(new Date(year, x[0], x[1])); });
    return new Set(fixos.concat([-48, -47, -2, 60].map(function (n) { return paChave(paSoma(pascoa, n)); })));
  }
  function paDiasDeAula(st, posts) {
    var raw = st && st.aulaDias, vals = Array.isArray(raw) ? raw : String(raw == null ? '' : raw).split(/[,;|\s]+/);
    var set = new Set(vals.map(Number).filter(function (x) { return x >= 0 && x <= 6; }));
    var txt = paAcento([st && st.diasAulas, st && st.diasDaAula, st && st.diasSemana, st && st.diaAula].filter(Boolean).join(' '));
    [[0, ['domingo', 'dom', 'sunday', 'sun']], [1, ['segunda', 'seg', 'monday', 'mon']], [2, ['terca', 'ter', 'tuesday', 'tue']], [3, ['quarta', 'qua', 'wednesday', 'wed']], [4, ['quinta', 'qui', 'thursday', 'thu']], [5, ['sexta', 'sex', 'friday', 'fri']], [6, ['sabado', 'sab', 'saturday', 'sat']]]
      .forEach(function (n) { if (n[1].some(function (al) { return new RegExp('(^|[^a-z])' + al + '([^a-z]|$)').test(txt); })) set.add(n[0]); });
    if (!set.size) { var cont = {}; posts.forEach(function (p) { var d = paRef(p); if (d) cont[d.getDay()] = (cont[d.getDay()] || 0) + 1; }); Object.keys(cont).forEach(function (k) { if (cont[k] >= 2) set.add(+k); }); }
    return set;
  }
  function presencaDe(st, posaulas, agora) {
    st = st || {}; posaulas = posaulas || [];
    var suspensaDesde = /^\d{4}-\d{2}-\d{2}$/.test(String(st.attendanceSuspensaDesde || '')) ? st.attendanceSuspensaDesde : '';
    if (suspensaDesde) posaulas = posaulas.filter(function (p) { var k = paChave(paRef(p)); return k && k < suspensaDesde; });
    var dataTxt = function (v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T00:00:00') : paData(v); };
    var dias = paDiasDeAula(st, posaulas);
    var inicioCurso = st.inicioCurso ? dataTxt(st.inicioCurso) : null;
    var datas = posaulas.map(paRef).filter(Boolean).sort(function (a, b) { return a - b; });
    var legado = datas.length ? paSoma(datas[0], -3) : null;
    var inicio = inicioCurso && legado ? new Date(Math.min(inicioCurso.getTime(), legado.getTime())) : inicioCurso || legado;
    var gradeDesde = st.aulaDiasDesde ? dataTxt(st.aulaDiasDesde) : null;
    var corte = paSoma(agora ? new Date(agora) : new Date(), -1);
    var fimDaGrade = suspensaDesde ? paSoma(dataTxt(suspensaDesde), -1) : null;
    if (fimDaGrade && fimDaGrade < corte) corte = fimDaGrade;
    var excecoes = new Set((st.aulaExcecoes || []).map(String)), previstas = new Set();
    var grades = (Array.isArray(st.aulaDiasHistorico) ? st.aulaDiasHistorico : []).map(function (it) { return { dias: new Set((Array.isArray(it && it.dias) ? it.dias : []).map(Number).filter(function (x) { return x >= 0 && x <= 6; })), de: dataTxt(it && it.desde), ate: dataTxt(it && it.ate) }; })
      .filter(function (it) { return it.dias.size && it.de && it.ate; }).concat([{ dias: dias, de: gradeDesde || inicio, ate: corte }]).filter(function (it) { return it.dias.size && it.de && it.ate; });
    grades.forEach(function (g) {
      var de = inicio ? new Date(Math.max(inicio.getTime(), g.de.getTime())) : g.de, ate = new Date(Math.min(corte.getTime(), g.ate.getTime()));
      for (var d = new Date(de); d <= ate; d = paSoma(d, 1)) if (g.dias.has(d.getDay())) previstas.add(paChave(d));
    });
    var presentes = new Set(), feitas = posaulas.length;
    var acha = function (date) { if (!date) return ''; for (var n = 0; n <= 3; n++) { var k = paChave(paSoma(date, -n)); if (previstas.has(k) && !presentes.has(k)) return k; } return ''; };
    var ordem = posaulas.map(function (p) { return { post: p, ref: paRef(p) }; }).sort(function (a, b) { return (a.ref ? a.ref.getTime() : 0) - (b.ref ? b.ref.getTime() : 0); });
    var reposicoes = new Set(Object.keys(st.attendanceMakeups || {}).map(function (k) { return String((st.attendanceMakeups[k] || {}).makeupDate || ''); }).filter(function (k) { return /^\d{4}-\d{2}-\d{2}$/.test(k); }));
    ordem.forEach(function (e) { var k = paChave(e.post.classDate); if (k && !presentes.has(k) && !reposicoes.has(k)) { previstas.add(k); presentes.add(k); e.exata = true; } });
    var soltas = [];
    ordem.forEach(function (e) { if (e.exata) return; var k = acha(e.ref); if (k) presentes.add(k); else soltas.push(e); });
    var livres = Array.from(previstas).filter(function (k) { return !presentes.has(k); }).sort();
    soltas.forEach(function (e) { var r = paChave(e.ref), lim = e.ref ? paChave(paSoma(e.ref, 14)) : ''; var i = r ? livres.findIndex(function (k) { return k >= r && (!lim || k <= lim); }) : -1; if (i >= 0) presentes.add(livres.splice(i, 1)[0]); });
    (Array.isArray(st.attendancePresentDates) ? st.attendancePresentDates : []).forEach(function (v) { var k = String(v); if (/^\d{4}-\d{2}-\d{2}$/.test(k) && previstas.has(k)) presentes.add(k); });
    if (feitas && (!inicio || !grades.length || !presentes.size)) return { maxStreak: feitas, currentStreak: feitas, held: feitas, misses: 0, inferredOnly: true, trackingStartKey: '' };
    var primeira = Array.from(presentes).sort()[0] || '', fer = {}, marcadas = [];
    if (previstas.size && primeira) Array.from(previstas).sort().forEach(function (k) {
      if (k < primeira) return; var y = +k.slice(0, 4); fer[y] = fer[y] || paFeriados(y);
      if (!presentes.has(k) && (fer[y].has(k) || excecoes.has(k))) return;
      marcadas.push({ key: k, present: presentes.has(k) });
    });
    var base = st.attendanceBaseline || {}, ate = /^\d{4}-\d{2}-\d{2}$/.test(String(base.through || '')) ? String(base.through) : '';
    var bP = ate ? Math.max(0, Number(base.attended || 0)) : 0, bF = ate ? Math.max(0, Number(base.misses || 0)) : 0;
    var contadas = ate ? marcadas.filter(function (x) { return x.key > ate; }) : marcadas;
    var atual = ate && bF === 0 ? bP : 0, maior = atual;
    contadas.forEach(function (x) { atual = x.present ? atual + 1 : 0; maior = Math.max(maior, atual); });
    var faltasAgora = contadas.filter(function (x) { return !x.present; }).length;
    var held = ate ? bP + posaulas.filter(function (p) { return paChave(paRef(p)) > ate; }).length : feitas;
    return { maxStreak: maior, currentStreak: atual, held: held, misses: bF + faltasAgora, inferredOnly: false, trackingStartKey: primeira };
  }

  // ───────── quem recebe o resumo ─────────
  // Aluno atual recebe sempre; ex-aluno, só com `minDiasRecebe` dias de curso ou mais desde que o app existe (`appDesde`).
  // Atual com menos que isso é `recente`: o resumo dele diz que faz pouco tempo que há aula.
  // Começo: início do curso do cadastro (sem ele, a criação da conta). Fim: o dia em que virou ex-aluno; aluno ativo conta até
  // o dia da liberação (`ateKey`). `manual` (true/false) é a escolha do professor no painel e vale mais que a regra.
  function quemRecebe(st, ateKey, manual, cfgIn) {
    var cfg = Object.assign({}, DEFAULTS, cfgIn || {});
    st = st || {};
    var chave = function (v) { if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v; var d = toDate(v); return d ? dayKey(d) : null; };
    var inicio = chave(st.inicioCurso) || chave(st.createdAt);
    if (inicio && inicio < cfg.appDesde) inicio = cfg.appDesde;
    var fim = ateKey || null, saida = st.archived ? chave(st.archivedAt) : null;
    if (saida && (!fim || saida < fim)) fim = saida;
    var dias = inicio && fim && !(st.archived && !saida) ? Math.max(0, Math.round((keyDate(fim) - keyDate(inicio)) / 86400000)) : null;
    var pelaRegra = !st.archived || (dias != null && dias >= cfg.minDiasRecebe);
    var recente = !st.archived && dias != null && dias < cfg.minDiasRecebe;
    return { recebe: typeof manual === 'boolean' ? manual : pelaRegra, pelaRegra: pelaRegra, recente: recente, dias: dias, inicio: inicio, fim: fim, ex: !!st.archived };
  }

  // ───────── pós-aula ─────────
  function postDate(p) { return toDate(p.classDate) || toDate(p.createdAt); }

  // Talk time de UMA pós-aula: lê a tabela .talk-table do HTML (segundos exatos) ou o `talkTime` já gravado (só percentual).
  function talkFromPost(p, firstName) {
    var html = p && p.html;
    if (html) {
      var rows = [], re = /<tr[^>]*class=["'][^"']*row-(teacher|student)[^"']*["'][^>]*>([\s\S]*?)<\/tr>/gi, m;
      while ((m = re.exec(html))) {
        var body = m[2];
        var cell = function (cls) { var x = body.match(new RegExp('class=["\'][^"\']*' + cls + '[^"\']*["\'][^>]*>([\\s\\S]*?)<\\/', 'i')); return x ? x[1] : ''; };
        var tds = (body.match(/<td[^>]*>[\s\S]*?<\/td>/gi) || []).map(text);   // pós-aulas antigas: células sem classe → vale a posição (nome, %, tempo)
        rows.push({ kind: m[1].toLowerCase(), label: text(cell('talk-label')) || tds[0] || '', pct: num(cell('talk-percent') || tds[1]), sec: parseSeconds(cell('talk-time') || tds[2]) });
      }
      if (!rows.length) {   // pós-aulas antigas: tabela simples, sem as classes (o professor é a linha com "César" ou "Professor")
        var ini = html.search(/Tempo de Fala/i), sec = ini >= 0 ? html.slice(ini, ini + 3000) : '', tr = /<tr[^>]*>([\s\S]*?)<\/tr>/gi, mm;
        var fim = sec.search(/<\/section>/i); if (fim >= 0) sec = sec.slice(0, fim);
        while ((mm = tr.exec(sec))) {
          var cs = (mm[1].match(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi) || []).map(function (c) { return text(c); });
          if (cs.length < 3 || !/%/.test(cs[1])) continue;
          rows.push({ kind: /c[ée]sar|professor/i.test(cs[0]) ? 'teacher' : 'student', label: cs[0], pct: num(cs[1]), sec: parseSeconds(cs[2]) });
        }
      }
      var students = rows.filter(function (r) { return r.kind === 'student'; });
      if (students.length) {
        var fn = norm(firstName || ''), me = students[0];
        for (var i = 0; i < students.length; i++) if (fn && norm(students[i].label).indexOf(fn) === 0) { me = students[i]; break; }
        var allSec = rows.every(function (r) { return r.sec != null; });
        var total = allSec ? rows.reduce(function (a, r) { return a + r.sec; }, 0) : null;
        return { pct: me.pct, sec: me.sec, total: total };
      }
    }
    var t = p && p.talkTime, pct = t ? Number(t.studentPct) : Number(p && p.studentTalkPct);
    return isFinite(pct) && pct >= 0 ? { pct: pct, sec: null, total: null } : null;
  }

  // "Correções importantes". Existem DOIS formatos de HTML nas pós-aulas (conferido nas 277 reais):
  //   a) <div class="correction"> com <p><strong>1. Título</strong></p>, <p>❌ errado</p>, <p>✅ <strong>certo</strong></p> e <p>explicação</p>
  //   b) os mesmos parágrafos soltos dentro de .outline-card, com a explicação no fim do ✅ depois de " — "
  // Por isso o leitor anda pelos parágrafos da seção, sem depender da caixa.
  function cleanSide(s) {
    return text(s).replace(/^[“”"']+|[“”"']+$/g, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/^[“”"']+|[“”"']+$/g, '').trim();
  }
  function correctionsFromHtml(html) {
    html = String(html || '');
    var ini = html.search(/Corre[çc][õo]es importantes/i);
    if (ini < 0) return [];
    var sec = html.slice(ini), fimH2 = sec.indexOf('</h2>');
    sec = fimH2 >= 0 ? sec.slice(fimH2 + 5) : sec;
    var prox = sec.search(/<h2/i); if (prox >= 0) sec = sec.slice(0, prox);
    var ps = [], re = /<p[^>]*>([\s\S]*?)<\/p>/gi, m;
    while ((m = re.exec(sec))) ps.push({ raw: m[1], t: text(m[1]) });
    var out = [], titulo = '';
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i];
      if (/^\d+\.\s/.test(p.t) && /<strong>/i.test(p.raw)) { titulo = p.t.replace(/^\d+\.\s*/, ''); continue; }
      if (p.t.indexOf('❌') !== 0) continue;
      var wrong = cleanSide(p.t.replace(/^❌\s*/, '')), right = '', why = '';
      var nx = ps[i + 1];
      if (nx && nx.t.indexOf('✅') === 0) {
        var r = nx.t.replace(/^✅\s*/, ''), cut = r.search(/\s[—–]\s/);   // formato b: "certo — explicação"
        if (cut >= 0) { why = r.slice(cut).replace(/^\s*[—–]\s*/, ''); r = r.slice(0, cut); }
        right = cleanSide(r);
        var ex = ps[i + 2];   // formato a: a explicação vem no parágrafo seguinte
        if (!why && ex && ex.t.indexOf('❌') !== 0 && ex.t.indexOf('✅') !== 0 && !(/^\d+\.\s/.test(ex.t) && /<strong>/i.test(ex.raw))) why = ex.t;
        i += 1;
      }
      if (wrong && right) out.push({ title: titulo, wrong: wrong, right: right, why: why });
    }
    return out;
  }
  // "Erro que virou aprendizado": só vale uma FRASE em inglês que saiu errada ao lado da mesma frase corrigida.
  // Ficam de fora as anotações da aula (pronúncia, vocabulário, explicação em português) e os enganos de informação
  // do exercício (nome de rua, dia do show), em que a frase não tinha erro de inglês.
  function conjunto(s) { var o = Object.create(null); s.split(' ').forEach(function (w) { o[w] = 1; }); return o; }
  var PT_NOTA = conjunto('que não uma um como com para por dos das os ou é de o e eu ela ele você dizer falar usar ler confundir inverter tratar pronunciar associar esquecer traduzir interpretar levar acrescentar definir entender escrever faltou troca trocar trocada palavra letra frase aula ordem sentido');
  var GRAMATICAIS = conjunto('a an the to of from in on at for with by than do does did done is are am was were be been being have has had will would can could should shall may might must not no i you he she it we they me him her us them my your his its our their there this that these those some any much many how what why who where when which more most one ago since about into then too very also');
  var IRREGULARES = Object.create(null);
  ('take took taken|go went gone|buy bought|see saw seen|come came|get got gotten|give gave given|make made|say said|think thought|teach taught|eat ate eaten|drink drank drunk|speak spoke spoken|write wrote written|drive drove driven|know knew known|find found|leave left|lose lost|sell sold|tell told|feel felt|keep kept|sleep slept|meet met|run ran|sit sat|win won|fly flew flown|swim swam|grow grew grown|wear wore worn|break broke broken|choose chose chosen|forget forgot forgotten|begin began begun|bring brought|catch caught|fight fought|build built|send sent|spend spent|pay paid|hear heard|hold held|stand stood|child children|man men|woman women|person people|tooth teeth|foot feet|good better best|bad worse worst')
    .split('|').forEach(function (g, i) { g.split(' ').forEach(function (w) { IRREGULARES[w] = i + 1; }); });
  function palavrasDe(s) { return plain(s).split(/[^a-zà-ú0-9'-]+/).filter(Boolean); }
  function semContracao(s) {
    return palavrasDe(plain(s).replace(/\bcan't\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not').replace(/'m\b/g, ' am').replace(/'re\b/g, ' are')
      .replace(/'ll\b/g, ' will').replace(/'ve\b/g, ' have').replace(/'d\b/g, ' would').replace(/\b(it|he|she|that|there|what|who|where|how)'s\b/g, '$1 is'));
  }
  function mesmaPalavra(x, y) {   // a mesma palavra em outra forma: like/likes, talk/talked, take/took
    if (x === y || (IRREGULARES[x] && IRREGULARES[x] === IRREGULARES[y])) return true;
    if (x[0] !== y[0]) return false;
    var p = 0; while (p < x.length && x[p] === y[p]) p++;
    var menor = Math.min(x.length, y.length);
    return p >= 3 && p >= menor - 2 && Math.abs(x.length - y.length) <= 3;
  }
  function diferencas(a, b) {   // o que só existe de um lado (maior sequência comum de palavras)
    var t = [], i, j;
    for (i = a.length; i >= 0; i--) { t[i] = []; for (j = b.length; j >= 0; j--) t[i][j] = i === a.length || j === b.length ? 0 : a[i] === b[j] ? 1 + t[i + 1][j + 1] : Math.max(t[i + 1][j], t[i][j + 1]); }
    var soA = [], soB = []; i = 0; j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) { i++; j++; }
      else if (j >= b.length || (i < a.length && t[i + 1][j] >= t[i][j + 1])) soA.push(a[i++]);
      else soB.push(b[j++]);
    }
    return { comum: t[0][0], soA: soA, soB: soB };
  }
  var VARIACOES = /💡|✅|❌|\s•\s|["”]\s*(?:\/|\||e|ou|x|×)\s*["“]|\s[\/|]\s/;
  function primeiraVersao(s) {   // quando a correção lista variações ('uma" / "outra'), fica só a primeira
    return cleanSide(String(s || '').split(VARIACOES)[0]);
  }
  function temNota(s) { return palavrasDe(s).some(function (x) { return PT_NOTA[x]; }); }
  function ehFrase(s) {
    if (!s || s.length > 70 || /[=→≠×+\/|\[\]“”"«»‘]|(…|\.\.\.)(?![\s?!.]*$)|[A-Z]{2,}-|-[A-Z]{2,}/.test(s)) return false;
    var sem = s.replace(/\bRio (de|Grande do) [A-Z]\w+/g, 'Rio');
    return palavrasDe(sem).length >= 3 && !temNota(sem);
  }
  function fraseDeErro(c) {
    // a segunda variação é uma anotação ("ordem trocada") = a explicação fala dela, não da frase
    if (String(c.wrong || '').split(VARIACOES).slice(1).some(temNota) || /n[ãa]o\s+(est[áa]|[ée])\s+errad|os dois (existem|est[ãa]o)/i.test(c.why || '')) return null;
    var de = primeiraVersao(c.wrong), para = primeiraVersao(c.right);
    if (!ehFrase(de) || !ehFrase(para)) return null;
    var a = semContracao(de), b = semContracao(para), d = diferencas(a, b), mudou = d.soA.length + d.soB.length;
    if (!mudou || mudou > 6 || d.comum < 2 || d.comum < Math.min(a.length, b.length) / 2) return null;
    function semPar(lista, outra) { return lista.filter(function (x) { return !GRAMATICAIS[x] && !outra.some(function (y) { return mesmaPalavra(x, y); }); }).length; }
    // palavra nova que não é gramática nem outra forma de uma que saiu = mudou o assunto, não o inglês
    return semPar(d.soB, d.soA) === 0 && semPar(d.soA, d.soB) <= 1 ? { de: de, para: para } : null;
  }
  function encurtar(s, max) {   // tira o espaço que sobra antes da pontuação, põe maiúscula e corta em fim de frase
    s = String(s || '').replace(/\s+([.,;:!?)])(?=\s|$|[)"”])/g, '$1').replace(/([(“])\s+/g, '$1').trim();
    s = s.charAt(0).toUpperCase() + s.slice(1);
    if (s.length <= max) return s;
    var c = s.slice(0, max), fim = Math.max(c.lastIndexOf('. '), c.lastIndexOf('! '), c.lastIndexOf('? '));
    return fim > 60 ? c.slice(0, fim + 1) : c.slice(0, c.lastIndexOf(' ')).replace(/[\s,;:(—–-]+$/, '') + '…';
  }
  function topicOf(p) {
    if (p.topic) return String(p.topic);
    var h = String(p.html || '').match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    return h ? text(h[1]) : '';
  }

  // ───────── por aluno ─────────
  function streakOf(daysSet) {
    var keys = Object.keys(daysSet).sort(), best = 0, run = 0, prev = null;
    keys.forEach(function (k) { run = (prev && addDays(prev, 1) === k) ? run + 1 : 1; if (run > best) best = run; prev = k; });
    return best;
  }

  function computeStudent(inp, cfgIn) {
    var cfg = Object.assign({}, DEFAULTS, cfgIn || {});
    var ano = cfg.ano, s = inp.student || {};
    var first = s.firstName || String(s.name || 'Aluno').split(' ')[0];
    var out = { uid: s.uid, first: first, avisos: [], ex: !!s.archived };

    // pós-aulas do ano (a data vale a do nome do arquivo, que o envio grava em classDate/createdAt)
    var posts = (inp.posts || []).filter(function (p) { var d = postDate(p); return d && yearOf(d) === ano; })
      .sort(function (a, b) { return postDate(a) - postDate(b); });
    out.aulas = posts.length;
    out.primeiraAula = posts.length ? dayKey(postDate(posts[0])) : null;
    out.lidas = posts.filter(function (p) { return !!p.readAt; }).length;

    // talk time
    var secMe = 0, secTot = 0, nSec = 0, pcts = [];
    posts.forEach(function (p) {
      var t = talkFromPost(p, first); if (!t || t.pct == null) return;
      pcts.push(t.pct);
      if (t.sec != null && t.total) { secMe += t.sec; secTot += t.total; nSec++; }
    });
    if (pcts.length >= cfg.minAulasFala) {
      var pct = secTot > 0 ? 100 * secMe / secTot : pcts.reduce(function (a, b) { return a + b; }, 0) / pcts.length;
      out.fala = { pct: Math.round(pct), seg: secTot > 0 ? Math.round(secMe) : null, nAulas: pcts.length };
    } else out.fala = null;

    // atividades: exercícios certos/respondidos (mesma conta da aba Progresso), por mês
    var cert = 0, wrong = 0, porMes = {}, finalizadas = 0, primeiraAtiv = null;
    (inp.activities || []).forEach(function (a) {
      var dc = toDate(a.correctedAt) || toDate(a.createdAt);
      if (!dc || yearOf(dc) !== ano) return;
      if (a.finalizada || a.status === 'corrected') finalizadas++;
      if (a.status !== 'corrected' || !a.summary) return;
      var c = Number(a.summary.correct || 0), er = a.summary.errors || {};
      var e = Number(er.bobo || 0) + Number(er.mediano || 0) + Number(er.grave || 0);
      cert += c; wrong += e;
      var mk = monthKey(dc); porMes[mk] = porMes[mk] || { c: 0, e: 0 }; porMes[mk].c += c; porMes[mk].e += e;
      var dk = dayKey(dc); if (!primeiraAtiv || dk < primeiraAtiv) primeiraAtiv = dk;
    });
    out.atividades = (cert + wrong) > 0 ? { finalizadas: finalizadas, certas: cert, respondidas: cert + wrong, acertoPct: Math.round(100 * cert / (cert + wrong)) } : (finalizadas ? { finalizadas: finalizadas, certas: 0, respondidas: 0, acertoPct: null } : null);

    // evolução: meses com exercícios suficientes
    var meses = Object.keys(porMes).sort().filter(function (k) { return (porMes[k].c + porMes[k].e) >= cfg.evoMinEx; })
      .map(function (k) { var o = porMes[k]; return { k: k, m: MES3[parseInt(k.slice(5), 10) - 1], v: Math.round(100 * o.c / (o.c + o.e)) }; });
    if (meses.length >= 2) {
      var de = meses[0], para = meses[meses.length - 1];
      out.evolucao = { meses: meses.map(function (x) { return { m: x.m, v: x.v }; }), de: de.v, para: para.v, ganho: para.v - de.v, deMes: de.m, paraMes: para.m };
    } else out.evolucao = null;

    // vocabulário e palavras que mais voltaram nas aulas
    var seen = {}, vocab = [];
    (inp.vocab || []).forEach(function (v) {
      var en = String(v.en || '').trim(), pt = String(v.pt || '').trim(), d = toDate(v.date);
      if (!en || (d && yearOf(d) !== ano)) return;
      var k = plain(en); if (seen[k]) return; seen[k] = 1; vocab.push({ en: en, pt: pt });
    });
    var postText = posts.map(function (p) { return plain(text(p.html || '')); });
    if (vocab.length) {
      var cont = vocab.map(function (v) { var n = 0; postText.forEach(function (t) { if (hasWord(t, v.en)) n++; }); return { en: v.en, pt: v.pt, n: n }; });
      cont.sort(function (a, b) { return b.n - a.n; });
      out.palavras = { total: vocab.length, top: cont.filter(function (x) { return x.n > 0; }).slice(0, 5) };
      if (!out.palavras.top.length) out.palavras.top = cont.slice(0, 5).map(function (x) { return { en: x.en, pt: x.pt, n: 1 }; });
    } else out.palavras = null;

    // expressões que passaram pelas aulas
    var ch = CHUNKS.map(function (c) { var n = 0; postText.forEach(function (t) { if (hasWord(t, c[0])) n++; }); return { chunk: c[0], pt: c[1], n: n }; })
      .filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; });
    out.expressoes = ch.length >= 3 ? { total: ch.length, top: ch.slice(0, 4) } : null;

    // gramática: temas que aparecem no título e nas correções de cada aula
    var temaN = {}, temaTot = 0, allCorr = [];
    posts.forEach(function (p) {
      var corr = correctionsFromHtml(p.html), blob = topicOf(p) + ' ' + corr.map(function (c) { return c.title; }).join(' ');
      corr.forEach(function (c) { allCorr.push({ c: c, d: postDate(p) }); });
      THEMES.forEach(function (t) { if (t.id !== 'vocab' && t.re.test(blob)) { temaN[t.id] = (temaN[t.id] || 0) + 1; temaTot++; } });
    });
    var temas = THEMES.filter(function (t) { return temaN[t.id]; }).map(function (t) { return { tema: t.nome, n: temaN[t.id] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 4);
    out.gramatica = temaTot >= 3 && temas.length >= 2 ? temas.map(function (t) { return { tema: t.tema, pct: Math.round(100 * t.n / temaTot) }; }) : null;

    // erro que virou aprendizado: a PRIMEIRA frase em inglês que saiu errada nas pós-aulas (sem nenhuma, não há slide)
    out.erro = null;
    for (var i = 0; i < allCorr.length; i++) {
      var c = allCorr[i].c, f = fraseDeErro(c);
      if (f) {
        out.erro = { de: f.de, para: f.para, tema: c.title, explica: encurtar(c.why, 180), mes: MESES[brt(allCorr[i].d).getUTCMonth()] };
        break;
      }
    }

    // uso do app: minutos, dias, maior sequência, dia favorito (só existe desde que a coleta começou)
    var dias = {}, nDocs = 0, totSec = 0, metaDias = 0, metaSeg = (s.metaDiaMin || cfg.metaDiaMinPadrao) * 60, porWd = [0, 0, 0, 0, 0, 0, 0];
    (inp.usage || []).forEach(function (u) {
      var k = String(u.date || u.id || '').slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || +k.slice(0, 4) !== ano) return;
      var secs = Number((u.secs && u.secs.total) || 0); nDocs++; totSec += secs;
      if (secs >= cfg.diaAtivoSeg) { dias[k] = 1; porWd[weekdayOf(k)]++; }
      if (secs >= metaSeg) metaDias++;
    });
    if (nDocs >= cfg.minDiasUso) {
      var nDias = Object.keys(dias).length, fav = porWd.indexOf(Math.max.apply(null, porWd));
      out.estudo = { minutos: Math.round(totSec / 60), dias: nDias, maiorSequencia: streakOf(dias), diaFavorito: nDias >= 10 ? DIAS[fav] : null, metaDias: metaDias, desde: Object.keys(dias).sort()[0] || null, mapa: Object.keys(dias).sort() };
    } else out.estudo = null;

    // presença nas aulas (aulas seguidas sem faltar), a mesma do "Progresso" do aluno. Sem grade suficiente o app só estima: aí não usamos.
    var pa = inp.registro ? presencaDe(s, inp.registro, (s.archived && toDate(s.archivedAt)) || cfg.agora) : null;   // ex-aluno: não conta falta depois que saiu
    out.presenca = pa && !pa.inferredOnly && pa.held > 0 && pa.maxStreak > 0 ? { sequencia: pa.maxStreak, atual: pa.currentStreak, aulas: pa.held, faltas: pa.misses, desde: pa.trackingStartKey } : null;

    var qr = quemRecebe(s, cfg.ateKey || dayKey(toDate(cfg.agora) || new Date()), undefined, cfg);
    out.recente = qr.recente ? { desde: qr.inicio } : null;

    // Desafio
    var pts = 0, sem = 0, melhor = null;
    (inp.desafio || []).forEach(function (w) {
      var sc = Number(w.score || 0), wk = String(w.weekKey || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(wk) || +wk.slice(0, 4) !== ano) return;
      pts += sc; if (sc > 0) sem++;
      if (!melhor || sc > melhor.pontos) melhor = { semana: wk, fim: addDays(wk, 6), pontos: sc };
    });
    out.desafio = sem > 0 ? { semanas: sem, pontos: pts, melhor: melhor } : null;

    // semanas de curso (para a taxa nas categorias de volume)
    var inicioC = [out.primeiraAula, primeiraAtiv, toDate(s.createdAt) ? dayKey(toDate(s.createdAt)) : null, ano + '-01-01']
      .filter(Boolean).filter(function (k) { return +k.slice(0, 4) === ano; }).sort();
    var ini = inicioC[inicioC.length > 1 && inicioC[0] === ano + '-01-01' ? 1 : 0] || ano + '-01-01';
    var fim = cfg.refDate || (ano + '-12-20');
    out.semanasCurso = Math.max(4, Math.round((keyDate(fim) - keyDate(ini)) / (7 * 86400000)));
    out.inicioCurso = ini;
    out.allCorr = allCorr;
    out.vocabLista = vocab;
    return out;
  }

  // ───────── ranking ─────────
  function bucketOf(rank, n) { var p = rank / n * 100; for (var i = 0; i < BUCKETS.length; i++) if (p <= BUCKETS[i]) return BUCKETS[i]; return null; }
  function valueOf(m, x) {
    switch (m) {
      case 'fala': return x.fala ? x.fala.pct : null;
      case 'acerto': return x.atividades && x.atividades.respondidas > 0 ? x.atividades.certas : null;
      case 'atividades': return x.atividades && x.atividades.respondidas > 0 ? x.atividades.respondidas : null;
      case 'aulas': return x.aulas > 0 ? x.aulas : null;
      case 'presenca': return x.presenca ? x.presenca.sequencia : null;
      case 'constancia': return x.estudo ? x.estudo.maiorSequencia : null;
      case 'minutos': return x.estudo ? x.estudo.minutos : null;
      case 'desafio': return x.desafio ? x.desafio.pontos : null;
      case 'evolucao': return x.evolucao && x.evolucao.ganho > 0 ? x.evolucao.ganho : null;
    }
    return null;
  }
  // Valor usado para colocar na faixa (taxa por semana de curso nas categorias de volume).
  function rankValue(m, x) {
    var v = valueOf(m, x); if (v == null) return null;
    return VOLUME[m] ? v / x.semanasCurso : v;
  }
  function rankAll(list, valueFn) {   // posição de competição: empate = mesma posição
    var arr = list.map(function (x) { return { uid: x.uid, v: valueFn(x) }; }).filter(function (r) { return r.v != null && isFinite(r.v); });
    var res = {};
    arr.forEach(function (r) {
      var maior = 0, iguais = 0;
      arr.forEach(function (o) { if (o.uid === r.uid) return; if (o.v > r.v + 1e-9) maior++; else if (Math.abs(o.v - r.v) <= 1e-9) iguais++; });
      res[r.uid] = { rank: maior + 1, n: arr.length, ties: iguais };   // ties = quantos OUTROS têm exatamente o mesmo valor
    });
    return res;
  }

  var TOP1_FMT = {
    fala: function (x) { return { n: x.fala.pct, suf: '%' }; },
    acerto: function (x) { return { n: x.atividades.certas }; },
    atividades: function (x) { return { n: x.atividades.respondidas }; },
    aulas: function (x) { return { n: x.aulas }; },
    presenca: function (x) { return { n: x.presenca.sequencia }; },
    constancia: function (x) { return { n: x.estudo.maiorSequencia }; },
    minutos: function (x) { var m = x.estudo.minutos; return m >= 60 ? { n: Math.floor(m / 60), suf: ' h ' + ('0' + (m % 60)).slice(-2) + ' min' } : { n: m, suf: ' min' }; },
    desafio: function (x) { return { n: x.desafio.pontos }; },
    evolucao: function (x) { return { n: x.evolucao.ganho, pre: '+' }; },
  };

  // ───────── quiz (3 perguntas fáceis, feitas com o que o próprio aluno estudou) ─────────
  function buildQuiz(x, uid) {
    var rand = rng(hash(String(uid || 'x'))), voc = (x.vocabLista || []).filter(function (v) { return v.en && v.pt && v.en.length <= 40 && v.pt.length <= 60; });
    var qs = [];
    function opcoes(certa, pool) {   // certa + 2 distratores do próprio vocabulário, embaralhados
      var dist = shuffle(pool.filter(function (p) { return plain(p) !== plain(certa); }), rand);
      var u = []; dist.forEach(function (d) { if (u.length < 2 && u.indexOf(d) < 0) u.push(d); });
      if (u.length < 2) return null;
      var all = shuffle([certa].concat(u), rand);
      return { opcoes: all, certa: all.indexOf(certa) };
    }
    var ordem = shuffle(voc, rand), usados = {};
    function pega() { for (var i = 0; i < ordem.length; i++) if (!usados[ordem[i].en]) { usados[ordem[i].en] = 1; return ordem[i]; } return null; }
    if (voc.length >= 3) {
      var a = pega(), o1 = a && opcoes(a.pt, voc.map(function (v) { return v.pt; }));
      if (o1) qs.push({ q: 'O que significa “' + a.en + '”?', opcoes: o1.opcoes, certa: o1.certa, porque: '“' + a.en + '” = ' + a.pt + '.' });
      var b = pega(), o2 = b && opcoes(b.en, voc.map(function (v) { return v.en; }));
      if (o2) qs.push({ q: 'Como se diz “' + b.pt + '” em inglês?', opcoes: o2.opcoes, certa: o2.certa, porque: '“' + b.pt + '” = ' + b.en + '.' });
    }
    if (x.erro) {
      var op = shuffle([x.erro.para, x.erro.de], rand);
      qs.push({ q: 'Qual está certa?', opcoes: op, certa: op.indexOf(x.erro.para), porque: x.erro.explica || ('O certo é: ' + x.erro.para) });
    }
    var extra = 0; while (qs.length < 3 && extra < 4) { extra++; var c = pega(); if (!c) break; var o3 = opcoes(c.pt, voc.map(function (v) { return v.pt; })); if (o3) qs.push({ q: 'O que significa “' + c.en + '”?', opcoes: o3.opcoes, certa: o3.certa, porque: '“' + c.en + '” = ' + c.pt + '.' }); }
    return qs.length >= 2 ? qs.slice(0, 3) : null;
  }

  // ───────── todos os alunos ─────────
  function computeAll(inputs, cfgIn) {
    var cfg = Object.assign({}, DEFAULTS, cfgIn || {});
    var xs = inputs.map(function (i) { return computeStudent(i, cfg); }).filter(function (x) { return x.aulas > 0 || (x.atividades && x.atividades.respondidas > 0); });
    var geradoEm = (cfg.agora ? toDate(cfg.agora) : new Date()).toISOString();
    var stats = { alunos: xs.length, porCategoria: {}, top1: {}, semDados: {} };
    // período dos números de estudo no app: do primeiro uso medido na escola até o dia do cálculo (aparece escrito para o aluno)
    var estudoDesde = null;
    inputs.forEach(function (i) { (i.usage || []).forEach(function (u) {
      var k = String(u.date || u.id || '').slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && +k.slice(0, 4) === cfg.ano && Number((u.secs && u.secs.total) || 0) > 0 && (!estudoDesde || k < estudoDesde)) estudoDesde = k;
    }); });
    var ate = dayKey(toDate(geradoEm));

    var tot = {}, fx = {};   // ranking por TOTAL (Top 1) e por faixa (taxa)
    METRICS.forEach(function (m) {
      tot[m] = rankAll(xs, function (x) { return valueOf(m, x); });
      fx[m] = rankAll(xs, function (x) { return rankValue(m, x); });
      var n = Object.keys(tot[m]).length;
      stats.porCategoria[m] = n; stats.top1[m] = []; stats.semDados[m] = xs.length - n;
    });

    var docs = {};
    xs.forEach(function (x) {
      var posicao = {}, top1 = [];
      METRICS.forEach(function (m) {
        var f = fx[m][x.uid]; if (!f) return;
        var ok = f.n >= cfg.minAlunos;
        // empate: vale a PIOR posição possível dentro do grupo (se todos empatam, ninguém entra em faixa nenhuma)
        posicao[m] = { rank: f.rank, bucket: ok ? bucketOf(f.rank + f.ties, f.n) : null };
        var t = tot[m][x.uid];
        // Top 1 = 1º lugar em total; empate vale (todos os empatados ganham), mas só se forem poucos (senão não é destaque)
        if (ok && t && t.rank === 1 && (t.ties + 1) <= cfg.maxEmpateTop1) { top1.push(m); stats.top1[m].push(x.first); }
      });
      // melhor categoria: menor faixa; empate pela posição e pela ordem das categorias
      var cand = METRICS.filter(function (m) { return posicao[m] && posicao[m].bucket; })
        .map(function (m, i) { return { id: m, bucket: posicao[m].bucket, rank: posicao[m].rank, pri: i }; })
        .sort(function (a, b) { return a.bucket - b.bucket || a.rank - b.rank || a.pri - b.pri; });
      var principal = cand[0] || null, secundarias = cand.slice(1).filter(function (c) { return c.bucket <= 25; }).slice(0, 2).map(function (c) { return { id: c.id, bucket: c.bucket }; });
      // Top 1 sempre vira a principal (é a melhor possível)
      if (top1.length) { var p1 = cand.filter(function (c) { return c.id === top1[0]; })[0]; if (p1) { principal = p1; secundarias = cand.filter(function (c) { return c.id !== p1.id && c.bucket <= 25; }).slice(0, 2).map(function (c) { return { id: c.id, bucket: c.bucket }; }); } }

      // talk time: só se não for baixo, ou se estiver na metade de cima do ranking de fala
      var mostraFala = !!x.fala && (x.fala.pct >= cfg.talkMin || (posicao.fala && posicao.fala.bucket));
      var topV = {}; top1.forEach(function (m) { topV[m] = TOP1_FMT[m](x); if (tot[m][x.uid].ties > 0) topV[m].empate = true; });

      docs[x.uid] = {
        v: 1, ano: cfg.ano, geradoEm: geradoEm,
        crit: { estudoDesde: estudoDesde, ate: ate },
        aluno: { primeiroNome: x.first }, exAluno: !!x.ex, recente: x.recente,
        aulas: { total: x.aulas, lidas: x.lidas, desde: x.primeiraAula },
        fala: mostraFala ? x.fala : null,
        estudo: x.estudo, palavras: x.palavras, expressoes: x.expressoes, gramatica: x.gramatica, erro: x.erro,
        atividades: x.atividades, desafio: x.desafio, presenca: x.presenca,
        evolucao: x.evolucao && x.evolucao.ganho > 0 ? x.evolucao : null,
        posicao: posicao, top1: top1, top1Valores: topV,
        principal: principal ? { id: principal.id, bucket: principal.bucket, rank: principal.rank } : null,
        secundarias: secundarias,
        clube: principal ? principal.id : 'none',
        quiz: buildQuiz(x, x.uid),
      };
    });
    return { docs: docs, stats: stats };
  }

  // Contagem e média usam somente rodadas individuais concluídas de semanas reveladas.
  // Se faltar alguma resposta, não fabricamos uma média a partir de dados incompletos.
  function resumoDesafio(semanas, subs, posicao, completo) {
    if (!completo || !Array.isArray(subs)) return { disponivel: false };
    var porParte = {};
    subs.forEach(function (s) {
      var m = /^(\d{4}-\d{2}-\d{2})-part-([12])(?:-retry-\d+)?$/.exec(String(s.id || s.roundId || ''));
      if (!m || !s.completed || !Array.isArray(s.answers)) return;
      var k = m[1] + '-' + m[2], antigo = porParte[k];
      if (!antigo || String(s.id).indexOf('-retry-') >= 0 && String(s.id) > String(antigo.id)) porParte[k] = s;
    });
    var pontos = 0, perguntas = 0, esperadas = 0, encontradas = 0;
    semanas.forEach(function (w) {
      pontos += Number(w.score || 0); esperadas += Number(w.partsCompleted || 0);
      [1, 2].forEach(function (parte) {
        var sub = porParte[w.weekKey + '-' + parte];
        if (sub) { perguntas += sub.answers.length; encontradas++; }
      });
    });
    var completoRespostas = esperadas === encontradas && (esperadas > 0 || semanas.length === 0);
    return { disponivel: true, participou: semanas.length > 0, semanas: semanas.length, pontos: pontos,
      perguntas: completoRespostas ? perguntas : null,
      media: completoRespostas && perguntas ? Math.round(pontos / perguntas * 10) / 10 : null,
      posicao: posicao || null };
  }

  return {
    METRICS: METRICS, BUCKETS: BUCKETS, DEFAULTS: DEFAULTS, THEMES: THEMES, CHUNKS: CHUNKS, MES3: MES3, MESES: MESES, DIAS: DIAS,
    resumoDesafio: resumoDesafio, presencaDe: presencaDe, quemRecebe: quemRecebe, computeStudent: computeStudent, computeAll: computeAll, buildQuiz: buildQuiz, bucketOf: bucketOf,
    talkFromPost: talkFromPost, correctionsFromHtml: correctionsFromHtml, parseSeconds: parseSeconds, topicOf: topicOf,
    util: { toDate: toDate, dayKey: dayKey, monthKey: monthKey, addDays: addDays, text: text, hasWord: hasWord, plain: plain, mondayOf: mondayOf },
  };
});
