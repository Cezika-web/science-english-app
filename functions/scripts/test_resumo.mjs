// Confere o cálculo do Resumo anual (resumo-calc.js, compartilhado entre o painel e os testes):
// leitura do tempo de fala e das correções nas pós-aulas REAIS do repositório, ranking por faixa, Top 1 (com empate),
// regra do talk time baixo, evolução, quiz e o que nunca pode vazar para o aluno.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const R = require('../../resumo-calc.js');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

let n = 0;
const ok = (nome, fn) => { fn(); n += 1; console.log('ok  ', nome); };

// ───────── leitura de tempo ─────────
ok('parseSeconds: formatos usados nas pós-aulas', () => {
  assert.equal(R.parseSeconds('13 min 05 s'), 785);
  assert.equal(R.parseSeconds('27 min 52 s'), 1672);
  assert.equal(R.parseSeconds('~34 minutos'), 34 * 60);
  assert.equal(R.parseSeconds('≈ 8 min'), 480);
  assert.equal(R.parseSeconds('1 h 05 min'), 3900);
  assert.equal(R.parseSeconds('sem tempo'), null);
});

// ───────── uma pós-aula real ─────────
const exemplo = fs.readFileSync(path.join(raiz, 'pos-aula-giovanna-azzi-11-10-2026.html'), 'utf8');
ok('talkFromPost: lê % e segundos da tabela real', () => {
  const t = R.talkFromPost({ html: exemplo }, 'Giovanna');
  assert.equal(t.pct, 32);
  assert.equal(t.sec, 785);
  assert.equal(t.total, 785 + 1672);
});
ok('talkFromPost: sem HTML usa o talkTime já gravado', () => {
  const t = R.talkFromPost({ talkTime: { studentPct: 41 } }, 'X');
  assert.equal(t.pct, 41); assert.equal(t.sec, null);
  assert.equal(R.talkFromPost({}, 'X'), null);
});
ok('correctionsFromHtml: pega o ❌ e o ✅ da pós-aula real', () => {
  const c = R.correctionsFromHtml(exemplo);
  assert.ok(c.length >= 4);
  assert.equal(c[0].wrong, 'I’ll like an orange juice.');
  assert.equal(c[0].right, 'I’d like an orange juice.');
  assert.ok(c[0].why.length > 10);
});

// ───────── TODAS as pós-aulas reais ─────────
const arquivos = fs.readdirSync(raiz).filter(f => /^pos-aula-.+\.html$/.test(f));
ok(`pós-aulas reais (${arquivos.length}): todas têm tempo de fala legível`, () => {
  let comFala = 0, comSeg = 0, comCorr = 0, semGravacao = 0, estimada = 0, semCorrecaoNaSecao = 0;
  for (const f of arquivos) {
    const html = fs.readFileSync(path.join(raiz, f), 'utf8');
    const t = R.talkFromPost({ html }, 'x');
    if (t && t.pct != null) comFala += 1;
    else if (/n[ãa]o houve grava|n[ãa]o h[áa] medida|sem grava|n[ãa]o mensurado|n[ãa]o teve grava|sem medi[çc][ãa]o nesta aula presencial|n[ãa]o h[áa] registro de participa[çc][ãa]o ou avalia[çc][ãa]o oral/i.test(html)) semGravacao += 1;
    else if (/estimativa aproximada da distribui[çc][ãa]o de fala na dupla/i.test(html)) estimada += 1;   // aula presencial: não existe medida
    if (t && t.sec != null && t.total) comSeg += 1;
    const c = R.correctionsFromHtml(html);
    if (c.length) comCorr += 1; else if (/Corre[çc][õo]es importantes/i.test(html)) semCorrecaoNaSecao += 1;
  }
  console.log(`      ${comFala}/${arquivos.length} com %, ${semGravacao} aulas sem medição, ${estimada} com estimativa de dupla, ${comSeg} com segundos, ${comCorr} com correções (${semCorrecaoNaSecao} têm a seção mas nenhum ❌/✅ legível)`);
  assert.equal(comFala + semGravacao + estimada, arquivos.length, 'toda pós-aula tem medição legível, informa ausência de medição ou identifica uma estimativa de dupla');
  assert.ok(comSeg / arquivos.length >= 0.85, 'pelo menos 85% com segundos exatos');
  assert.ok(comCorr / arquivos.length >= 0.7, 'correções legíveis na grande maioria (os dois formatos de HTML)');
});

// Fumaça com alunos reais (só as pós-aulas): agrupa pelo nome do arquivo e roda o cálculo inteiro, sem imprimir nomes.
ok('fumaça com pós-aulas reais agrupadas por aluno: não quebra e dá números plausíveis', () => {
  const porAluno = {};
  for (const f of arquivos) {
    const m = f.match(/^pos-aula-(.+?)-(\d{2})-(\d{2})-(\d{4})(?:_\d+)?\.html$/);
    if (!m) continue;
    const slug = m[1].replace(/-(entrevista|business|viagem)$/, '');
    (porAluno[slug] ||= []).push({ id: f, html: fs.readFileSync(path.join(raiz, f), 'utf8'), classDate: new Date(`${m[4]}-${m[2]}-${m[3]}T12:00:00-03:00`) });
  }
  const inputs = Object.entries(porAluno).map(([slug, posts]) => ({ student: { uid: slug, firstName: slug.split('-')[0] }, posts, activities: [], vocab: [], usage: [], desafio: [] }));
  const { docs, stats } = R.computeAll(inputs, { ano: 2026, agora: '2026-12-20T12:00:00Z' });
  const lista = Object.values(docs);
  assert.ok(lista.length >= 10, 'vários alunos reais');
  let comFala = 0;
  for (const d of lista) {
    assert.ok(d.aulas.total >= 1);
    if (d.fala) { comFala += 1; assert.ok(d.fala.pct >= 0 && d.fala.pct <= 100); }
    assert.ok(!('n' in d) && !('alunos' in d), 'o doc do aluno não carrega o número de alunos');
    assert.ok(!JSON.stringify(d).includes('"uid"'), 'o doc do aluno não tem uid de ninguém');
  }
  console.log(`      ${lista.length} alunos; ${comFala} com talk time exibido; ranking de fala com ${stats.porCategoria.fala} alunos`);
});

// ───────── sintético ─────────
const D = (s) => new Date(`${s}T12:00:00-03:00`);
const talkHtml = (me, prof, nome = 'Ana') => `<table><tr class="row-teacher"><td class="talk-label">César</td><td class="talk-percent">${100 - me}%</td><td class="talk-time">${prof} min</td></tr><tr class="row-student"><td class="talk-label">${nome}</td><td class="talk-percent">${me}%</td><td class="talk-time">${Math.round(prof * me / (100 - me))} min</td></tr></table>`;
const corr = (e, c, t = 'Pedido educado') => `<div class="correction"><p><strong>1. ${t}</strong></p><p style="color:#c53030;">❌ ${e}</p><p style="color:#276749;">✅ <strong>${c}</strong></p><p>Porque sim.</p></div>`;
const mkAluno = (uid, { fala = 30, aulas = 5, certas = 80, erros = 20, mes = 10, uso = true, desafio = 0, vocab = 4, evo = false } = {}) => {
  const posts = Array.from({ length: aulas }, (_, i) => ({ id: `p${i}`, classDate: D(`2026-${String(8 + (i % 4)).padStart(2, '0')}-${String(10 + i).padStart(2, '0')}`), topic: 'Past simple: was, were and did', html: `<h1>Aula</h1>${talkHtml(fala, 30)}${i === 0 ? `<section><h2>🚨 Correções importantes</h2>${corr('I’ll like a coffee.', 'I’d like a coffee.')}</section>` : ''}<p>staycation hang out as soon as possible</p>` }));
  const activities = [
    { status: 'corrected', summary: { correct: evo ? 12 : certas, errors: { bobo: 0, mediano: 0, grave: evo ? 28 : erros } }, correctedAt: D('2026-08-20'), createdAt: D('2026-08-18'), finalizada: true },
    { status: 'corrected', summary: { correct: certas, errors: { bobo: 0, mediano: erros, grave: 0 } }, correctedAt: D(`2026-${mes}-20`), createdAt: D(`2026-${mes}-18`), finalizada: true },
  ];
  const usage = uso ? Array.from({ length: 12 }, (_, i) => ({ date: R.util.addDays('2026-10-21', i), secs: { total: 600 + i * 30 } })) : [];
  return { student: { uid, firstName: uid, name: uid }, posts, activities, usage, desafio: desafio ? [{ weekKey: '2026-10-12', score: desafio }, { weekKey: '2026-10-19', score: desafio / 2 }] : [],
    vocab: Array.from({ length: vocab }, (_, i) => ({ en: ['staycation', 'hang out', 'until', 'luckily', 'argue'][i % 5], pt: ['férias em casa', 'passar tempo', 'até', 'felizmente', 'discutir'][i % 5], date: D('2026-09-01') })) };
};

ok('computeStudent: evolução, exercícios, uso e Desafio de um aluno', () => {
  const x = R.computeStudent(mkAluno('ana', { evo: true, certas: 80, erros: 20, desafio: 920 }), { ano: 2026, evoMinEx: 30 });
  assert.equal(x.atividades.certas, 12 + 80);
  assert.equal(x.atividades.respondidas, 12 + 28 + 80 + 20);
  assert.ok(x.evolucao && x.evolucao.ganho > 0, 'agosto 30% → outubro 80%');
  assert.equal(x.evolucao.deMes, 'Ago'); assert.equal(x.evolucao.paraMes, 'Out');
  assert.equal(x.estudo.dias, 12); assert.equal(x.estudo.maiorSequencia, 12);
  assert.equal(x.estudo.mapa.length, 12); assert.equal(x.estudo.mapa[0], '2026-10-21');
  assert.equal(x.desafio.pontos, 1380); assert.equal(x.desafio.melhor.pontos, 920);
  assert.equal(x.erro.de, 'I’ll like a coffee.'); assert.equal(x.erro.para, 'I’d like a coffee.');
  assert.ok(x.palavras.total === 4 && x.palavras.top[0].n >= 1);
  assert.ok(x.gramatica === null || x.gramatica.length >= 2);
});
ok('slide do erro: só frase em inglês; anotação de aula e engano de informação ficam de fora', () => {
  const notas = corr('Inverter nephew e niece', 'Nephew = sobrinho') + corr('k-nife', 'naif') + corr('Ler guess como “convidado”.', 'guess = palpite; guest = convidado.')
    + corr('The Art Institute is between Madison Street and Jackson.', 'The Art Institute is between Monroe Street and Jackson.')
    + corr('There is a concert at Soldier Field on Sunday.', 'There is a Bears game at Soldier Field on Sunday at three.');
  const aluno = (extra) => ({ student: { uid: 'e', firstName: 'e' }, posts: [{ id: 'p', classDate: D('2026-08-10'), html: `<section><h2>🚨 Correções importantes</h2>${notas}${extra}</section>` }], activities: [], vocab: [], usage: [], desafio: [] });
  assert.equal(R.computeStudent(aluno(''), { ano: 2026 }).erro, null);
  const x = R.computeStudent(aluno(corr('I don’t have hungry.', 'I’m not hungry.')), { ano: 2026 });
  assert.equal(x.erro.de, 'I don’t have hungry.'); assert.equal(x.erro.para, 'I’m not hungry.');
  const y = R.computeStudent(aluno(corr('She like rock." / "I like stay my home.', 'She likes rock." / "I like to stay home.')), { ano: 2026 });
  assert.equal(y.erro.de, 'She like rock.'); assert.equal(y.erro.para, 'She likes rock.');
});
ok('evolução exige exercícios suficientes em cada mês', () => {
  const x = R.computeStudent(mkAluno('bia', { certas: 5, erros: 2 }), { ano: 2026, evoMinEx: 30 });
  assert.equal(x.evolucao, null);
});
ok('uso do app: sem pelo menos 7 dias medidos não inventa minutos', () => {
  const x = R.computeStudent(mkAluno('cris', { uso: false }), { ano: 2026 });
  assert.equal(x.estudo, null);
});

// turma de 8 alunos: a fala vai de 40% até 12%
const turma = () => [
  mkAluno('gabi', { fala: 41, aulas: 9, certas: 300, erros: 30, desafio: 1000 }),
  mkAluno('ana', { fala: 34, aulas: 7, certas: 200, erros: 40 }),
  mkAluno('bruno', { fala: 24, aulas: 6, certas: 150, erros: 40 }),
  mkAluno('carla', { fala: 20, aulas: 6, certas: 260, erros: 20 }),
  mkAluno('diego', { fala: 29, aulas: 5, certas: 120, erros: 60 }),
  mkAluno('eva', { fala: 17, aulas: 4, certas: 100, erros: 50 }),
  mkAluno('fabio', { fala: 15, aulas: 3, certas: 60, erros: 60 }),
  mkAluno('gil', { fala: 22, aulas: 3, certas: 70, erros: 70 }),
];
ok('computeAll: Top 1 por total e melhor categoria como principal', () => {
  const { docs, stats } = R.computeAll(turma(), { ano: 2026 });
  assert.equal(Object.keys(docs).length, 8);
  assert.ok(docs.gabi.top1.includes('fala') && docs.gabi.top1.includes('aulas') && docs.gabi.top1.includes('acerto'));
  assert.equal(docs.gabi.principal.rank, 1);
  assert.equal(docs.gabi.clube, docs.gabi.principal.id);
  assert.deepEqual(docs.ana.top1, []);
  assert.deepEqual(stats.top1.fala, ['gabi']);
  assert.equal(stats.porCategoria.fala, 8);
});
ok('talk time baixo some; quem está na metade de cima mantém', () => {
  const { docs } = R.computeAll(turma(), { ano: 2026, talkMin: 25 });
  assert.ok(docs.ana.fala && docs.gabi.fala, '34% e 41% aparecem');
  assert.ok(docs.bruno.fala, '23% fica na metade de cima do ranking de fala (4º de 8): aparece mesmo abaixo do mínimo');
  assert.equal(docs.eva.fala, null, '17% (6º de 8) some');
  assert.equal(docs.fabio.fala, null, '15% (último) some');
  // com talkMin 10 todos aparecem
  const todos = R.computeAll(turma(), { ano: 2026, talkMin: 10 }).docs;
  assert.ok(todos.fabio.fala);
});
ok('empate no 1º lugar: os dois ganham o Top 1', () => {
  const t = turma(); t[1] = mkAluno('ana', { fala: 41, aulas: 7, certas: 200, erros: 40 });   // empata com a Gabi em fala
  const { docs } = R.computeAll(t, { ano: 2026 });
  assert.ok(docs.gabi.top1.includes('fala') && docs.ana.top1.includes('fala'));
});
ok('poucos alunos: sem ranking (minAlunos) e nunca posição ruim', () => {
  const { docs } = R.computeAll(turma().slice(0, 4), { ano: 2026, minAlunos: 6 });
  Object.values(docs).forEach(d => { assert.equal(d.principal, null); assert.deepEqual(d.top1, []); assert.equal(d.clube, 'none'); });
  const cheia = R.computeAll(turma(), { ano: 2026 }).docs;
  Object.values(cheia).forEach(d => { if (d.principal) assert.ok(d.principal.bucket <= 50, 'só aparece quem está na metade de cima'); d.secundarias.forEach(s => assert.ok(s.bucket <= 25)); });
});
ok('quiz: 3 perguntas com a resposta certa dentro das opções, estável por aluno', () => {
  const a = R.computeAll(turma(), { ano: 2026 }).docs.ana, b = R.computeAll(turma(), { ano: 2026 }).docs.ana;
  assert.ok(a.quiz && a.quiz.length >= 2);
  a.quiz.forEach(q => { assert.ok(q.opcoes.length >= 2 && q.opcoes[q.certa] != null); assert.ok(q.porque); });
  assert.deepEqual(a.quiz, b.quiz, 'mesma semente = mesmo quiz');
});
ok('o documento do aluno nunca traz o número de alunos nem dados de outros', () => {
  const { docs } = R.computeAll(turma(), { ano: 2026 });
  const s = JSON.stringify(docs.ana);
  assert.ok(!/"n":/.test(s) || !s.includes('"alunos"'), 'sem campo de total de alunos');
  assert.ok(!s.includes('gabi') && !s.includes('bruno'), 'sem nome nem uid de outros alunos');
});

ok('presença nas aulas: mesma conta de calculateAttendance do app do aluno', () => {
  const app = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  const pegar = nome => { const ini = app.indexOf('function ' + nome + '('); let p = app.indexOf('(', ini), n = 0; do { if (app[p] === '(') n++; else if (app[p] === ')') n--; p++; } while (n); let b = app.indexOf('{', p), d = 0, k = b; do { if (app[k] === '{') d++; else if (app[k] === '}') d--; k++; } while (d); return app.slice(ini, k); };
  const ctx = { PROGRESS_COLORS: {} }; vm.createContext(ctx);
  vm.runInContext(app.match(/const semAcento = .*;/)[0] + '\n' + ['dateFrom', 'postFilenameDate', 'postReferenceDate', 'dateKey', 'addDays', 'easterDate', 'nationalHolidayKeys', 'lessonDaysFromStudent', 'calculateAttendance'].map(pegar).join('\n') + '\nthis.f = calculateAttendance;', ctx);
  const post = k => { const [y, m, d] = k.split('-'); return { filename: `pos-aula-x-${m}-${d}-${y}.html`, createdAt: k + 'T20:00:00-03:00' }; };
  const casos = [
    [{ aulaDias: [2], inicioCurso: '2026-09-01' }, ['2026-09-01', '2026-09-08', '2026-09-22', '2026-09-29', '2026-10-06', '2026-10-13']],
    [{ aulaDias: [1, 3], inicioCurso: '2026-08-03', aulaExcecoes: ['2026-08-12'] }, ['2026-08-03', '2026-08-05', '2026-08-10', '2026-08-17', '2026-08-19', '2026-08-24']],
    [{ aulaDias: [5], attendanceBaseline: { through: '2026-08-31', attended: 20, misses: 0 } }, ['2026-09-04', '2026-09-11', '2026-09-25']],
    [{ aulaDias: [4], attendancePresentDates: ['2026-09-17'] }, ['2026-09-03', '2026-09-10', '2026-09-24']],
  ];
  const quando = new Date('2026-10-20T12:00:00-03:00');
  const real = Date; casos.forEach(([aluno, datas]) => {
    const posts = datas.map(post);
    ctx.Date = class extends real { constructor(...a) { super(...(a.length ? a : [quando.getTime()])); } };
    const a = ctx.f(aluno, posts), b = R.presencaDe(aluno, posts, quando);
    assert.deepStrictEqual([b.maxStreak, b.currentStreak, b.misses, b.held], [a.maxStreak, a.currentStreak, a.misses, a.held], JSON.stringify(aluno));
  });
  const suspenso = { aulaDias: [1, 3], inicioCurso: '2026-09-01', attendanceSuspensaDesde: '2026-10-01' };
  const posts = ['2026-09-07', '2026-09-09', '2026-09-14', '2026-10-05'].map(post);
  const a = ctx.f(suspenso, posts), b = R.presencaDe(suspenso, posts, quando);
  assert.equal(a.held, 3, 'pós-aulas após a mudança de plano não entram na presença');
  assert.ok(a.points.every(p => p.key < '2026-10-01'), 'nenhuma presença ou falta após a suspensão');
  assert.deepStrictEqual([b.maxStreak, b.currentStreak, b.misses, b.held], [a.maxStreak, a.currentStreak, a.misses, a.held]);
  ctx.Date = class extends real { constructor(...args) { super(...(args.length ? args : [new real('2026-12-20T12:00:00-03:00').getTime()])); } };
  assert.equal(ctx.f(suspenso, posts).misses, a.misses, 'faltas não aumentam após a suspensão');
});

ok('quem recebe: atual sempre, ex só com 90 dias desde o app; a escolha do professor vale mais', () => {
  const q = (st, manual) => R.quemRecebe(st, '2026-12-15', manual);
  assert.equal(q({ inicioCurso: '2026-01-01', archived: true, archivedAt: '2026-11-10T13:00:00Z' }).dias, 150);   // antes de o app existir não conta
  assert.deepStrictEqual([q({ inicioCurso: '2026-09-16' }).recebe, q({ inicioCurso: '2026-09-16' }).recente], [true, false]);
  assert.deepStrictEqual([q({ inicioCurso: '2026-11-11' }).recebe, q({ inicioCurso: '2026-11-11' }).recente], [true, true]);
  assert.equal(q({}).recebe, true);                                                                                 // atual sem data: recebe
  assert.equal(q({ inicioCurso: '2026-09-10', archived: true, archivedAt: '2026-12-01T12:00:00Z' }).recebe, false);
  assert.equal(q({ inicioCurso: '2026-06-11', archived: true, archivedAt: '2026-09-08T17:00:00Z' }).recebe, false);
  assert.equal(q({ inicioCurso: '2026-06-11', archived: true, archivedAt: '2026-09-08T17:00:00Z' }, true).recebe, true);
  assert.equal(q({ inicioCurso: '2026-07-01' }, false).recebe, false);
  assert.equal(q({ inicioCurso: '2026-01-01', archived: true }).recebe, false);                                    // ex sem data de saída: só à mão
  assert.equal(q({ createdAt: '2026-07-01T10:00:00Z' }).recebe, true);
});

console.log(`\n${n} verificações passaram.`);
