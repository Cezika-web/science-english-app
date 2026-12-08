// Confere o cálculo de adesão (adesao.js, compartilhado entre o app e o painel):
// constância, tempo de pós-aula somado, tempo mínimo nas atividades, pilar que
// sai da conta e semanas anteriores à coleta.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Adesao = require('../../adesao.js');
const { compute } = Adesao;

let n = 0;
const ok = (nome, fn) => { fn(); n += 1; console.log('ok  ', nome); };

// Hoje = terça 20/10/2026. Semanas (seg–dom): 28/09, 05/10, 12/10 (fechadas) e 19/10 (atual).
const NOW = new Date(2026, 9, 20, 12, 0, 0);
const dia = (semana, d) => {   // semana 0..3 → 28/09 + 7*semana; d 0..6 (seg..dom)
  const x = new Date(2026, 8, 28 + semana * 7 + d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
// min = tempo total de uso no dia. O que não for pós-aula/atividade/outros é vocabulário
// (estudo); `extra.outros` é uso fora do estudo (início, perfil...).
const uso = (semana, d, min, extra = {}) => ({
  date: dia(semana, d),
  secs: {
    total: min * 60, posaula: (extra.pos || 0) * 60, atividade: (extra.ativ || 0) * 60, desafio: (extra.des || 0) * 60,
    vocab: Math.max(0, min - (extra.pos || 0) - (extra.ativ || 0) - (extra.des || 0) - (extra.outros || 0)) * 60,
    outros: (extra.outros || 0) * 60,
  },
  items: extra.items || {}, itemOpens: extra.opens || {}, opens: 1,
});
const post = (id, semana, d) => ({ id, title: `Pós ${id}`, classDate: new Date(2026, 8, 28 + semana * 7 + d) });
const ativ = (id, semana, d, exTotal, exFeitos, extra = {}) => ({ id, createdAt: new Date(2026, 8, 28 + semana * 7 + d), exTotal, exFeitos, ...extra });
const pres = (semana, d, present = true) => ({ key: dia(semana, d), present });
const CFG = { coletaDesde: '2026-09-28' };

// Estudante que faz tudo na terça (aula + 90 exercícios + pós-aula) e some o resto da semana.
const maratonista = () => {
  const usage = [], posts = [], activities = [], attendance = [];
  for (let s = 0; s < 3; s++) {
    usage.push(uso(s, 1, 41, { pos: 7, ativ: 34, items: { [`pos_p${s}`]: 7 * 60, [`act_a${s}`]: 34 * 60 } }));
    posts.push(post(`p${s}`, s, 1));
    activities.push(ativ(`a${s}`, s, 1, 90, 90));
    attendance.push(pres(s, 1));
  }
  return { now: NOW, student: {}, usage, posts, activities, attendance, challenge: { enabled: false } };
};

ok('maratonista: 90 exercícios num dia só rendem 1 de 5 dias (constância 20%) em cada semana fechada', () => {
  const c = compute(maratonista(), CFG);
  assert.equal(c.status, 'ok');
  assert.equal(c.used.length, 3);
  c.used.forEach(w => assert.ok(Math.abs(w.parts.C - 0.2) < 1e-9));
  assert.equal(c.pm.At, 1);
  assert.equal(c.pm.Pos, 1);
  assert.equal(c.pm.Aula, 1);
  assert.equal(c.pm.Des, null);                    // desafio desligado: sai da conta
  // cada semana fechada: (25*.2 + 25 + 20 + 20) / 90 = 78
  assert.deepEqual(c.totals, [78, 78, 78]);
  // Hoje é terça 12h e a segunda (19/10) passou em branco. Um dia de descanso no começo da semana ainda dá para compensar:
  // a constância da semana de hoje vale 5/7 (71) e entra na nota com peso 6/7 de 3 (pesos [5/7, 12/7, 19/7, 6/7]).
  // Ao vivo: (78 · 36 + 71 · 6) / 42 = 77.
  assert.equal(c.agora.total, 71);
  assert.equal(c.index, 77);
  assert.equal(c.band.k, 'media');
  assert.ok(c.tags.some(t => t.t.startsWith('Tudo concentrado')));
});

ok('quem estuda 5 dias com o mesmo volume fica acima do maratonista', () => {
  const m = maratonista();
  const constante = maratonista();
  for (let s = 0; s < 3; s++) for (const d of [0, 2, 3, 4]) constante.usage.push(uso(s, d, 15));
  assert.ok(compute(constante, CFG).index > compute(m, CFG).index);
  compute(constante, CFG).used.forEach(w => assert.equal(w.parts.C, 1));
});

ok('pós-aula: várias aberturas somam (2 + 1 + 2 min = 5 min bate a meta)', () => {
  const entrada = { now: NOW, student: {}, challenge: { enabled: false }, attendance: [], activities: [],
    posts: [post('p', 1, 1)],
    usage: [uso(1, 1, 2, { items: { pos_p: 120 }, opens: { pos_p: 1 } }), uso(1, 2, 1, { items: { pos_p: 60 }, opens: { pos_p: 1 } }), uso(1, 3, 2, { items: { pos_p: 120 }, opens: { pos_p: 1 } }),
      uso(0, 1, 5), uso(2, 1, 5)] };
  const w = compute(entrada, CFG).weeks[1];
  assert.equal(w.posItems.length, 1);
  assert.equal(w.posItems[0].minutes, 5);
  assert.equal(w.posItems[0].opens, 3);
  assert.equal(w.parts.Pos, 1);
});

ok('pós-aula aberto por 40 s fica muito abaixo da meta de 5 min', () => {
  const entrada = { now: NOW, student: {}, challenge: { enabled: false }, attendance: [], activities: [],
    posts: [post('p', 1, 1)], usage: [uso(1, 1, 1, { items: { pos_p: 40 } }), uso(0, 0, 4), uso(2, 0, 4)] };
  const w = compute(entrada, CFG).weeks[1];
  assert.ok(w.parts.Pos < 0.15);
});

ok('atividade respondida rápido demais perde nota (60 exercícios em 5 min)', () => {
  const entrada = { now: NOW, student: {}, challenge: { enabled: false }, attendance: [], posts: [],
    activities: [ativ('a', 1, 4, 60, 60)],
    usage: [uso(1, 4, 5, { ativ: 5, items: { act_a: 300 } }), uso(0, 0, 4), uso(2, 0, 4)] };
  const w = compute(entrada, CFG).weeks[1];
  assert.equal(w.atItems[0].entrega, 1);
  assert.ok(Math.abs(w.atItems[0].fator - 5 / 15) < 1e-9);   // esperado 15 min (60 × 15 s)
  assert.ok(w.parts.At < 0.4);
});

ok('dia com menos de 3 min de uso não conta como dia ativo', () => {
  const entrada = { now: NOW, student: {}, challenge: { enabled: false }, attendance: [], posts: [], activities: [],
    usage: [uso(1, 0, 2.9), uso(1, 1, 3), uso(1, 2, 0.2), uso(0, 0, 4), uso(2, 0, 4)] };
  assert.equal(compute(entrada, CFG).weeks[1].activeDays, 1);
});

ok('aluno sem aulas: pilar Aulas sai da conta e os pesos se redistribuem', () => {
  const usage = [];
  for (let s = 0; s < 3; s++) for (const d of [0, 1, 2, 3, 4]) usage.push(uso(s, d, 12, { ativ: 12, items: { [`act_t${s}`]: 12 * 60 * 5 } }));
  const activities = [0, 1, 2].map(s => ativ(`t${s}`, s, 0, 30, 30));
  const c = compute({ now: NOW, student: {}, usage, activities, posts: [], attendance: [], challenge: { enabled: false } }, CFG);
  assert.equal(c.pm.Aula, null);
  assert.equal(c.pm.Pos, null);
  assert.deepEqual(c.totals, [100, 100, 100]);      // só Constância e Atividades, ambas cheias, em cada semana fechada
  assert.equal(c.index, 96);                        // a segunda de hoje em branco (terça 12h) puxa pouco: (100 · 36 + 71 · 6) / 42
  assert.equal(Adesao.effWeight({ C: true, At: true, Pos: false, Aula: false, Des: false }, 'C', Adesao.cfgOf({})), 50);
});

ok('semana anterior à coleta: sem constância nem tempo, só o que já existia', () => {
  const entrada = { now: NOW, student: {}, challenge: { enabled: false },
    usage: [uso(2, 1, 20)], posts: [post('antigo', 0, 1)],
    activities: [ativ('a0', 0, 2, 40, 40)], attendance: [pres(0, 1), pres(1, 1, false)] };
  const c = compute(entrada, { coletaDesde: dia(2, 0) });     // coleta começou na semana 3 (12/10)
  const w0 = c.weeks[0];
  assert.equal(w0.hasTime, false);
  assert.equal(w0.parts.C, null);
  assert.equal(w0.parts.Pos, null);                            // não dá para medir leitura antiga
  assert.equal(w0.atItems[0].fator, 1);                        // tempo desconhecido não penaliza
  assert.equal(w0.parts.At, 1);
  assert.equal(w0.parts.Aula, 1);
  assert.equal(c.weeks[1].parts.Aula, 0);
  assert.equal(c.weeks[2].hasTime, true);
  // semanas sem tempo medido não entram na nota (senão inflam quem estuda num dia só)
  assert.deepEqual(c.used.map(w => w.key), [dia(2, 0)]);
});

ok('sem nenhuma semana completa válida: status coletando e sem nota', () => {
  const c = compute({ now: NOW, student: { createdAt: new Date(2026, 9, 19) }, usage: [uso(3, 0, 20)], posts: [], activities: [], attendance: [], challenge: {} }, CFG);
  assert.equal(c.status, 'coletando');
  assert.equal(c.index, null);
  assert.equal(c.cur.activeDays, 1);
  assert.match(Adesao.suggestComment(c, 'Bia'), /Bia/);
});

ok('semanas antes do cadastro do aluno não entram na nota', () => {
  const entrada = maratonista();
  entrada.student = { createdAt: new Date(2026, 9, 5) };       // entrou em 05/10
  const c = compute(entrada, CFG);
  assert.equal(c.used.length, 2);
  assert.equal(c.used[0].key, dia(1, 0));
});

ok('nota pesa mais a semana recente e a tendência compara as duas últimas semanas fechadas', () => {
  const usage = [], posts = [], activities = [];
  // semana 0 cheia, semana 1 média, semana 2 zerada (só presença)
  for (const d of [0, 1, 2, 3, 4]) usage.push(uso(0, d, 15));
  for (const d of [0, 1]) usage.push(uso(1, d, 15));
  const c = compute({ now: NOW, student: {}, usage, posts, activities, attendance: [], challenge: { enabled: false } }, CFG);
  assert.deepEqual(c.totals, [100, 40, 0]);
  // Pesos que escorregam com o dia da semana (terça = 2/7): [1-2/7, 2-2/7, 3-2/7, 3·2/7] = [5, 12, 19, 6] / 7.
  // A semana de hoje (segunda em branco, ainda compensável) vale 71. Soma dos pesos = 42/7.
  assert.equal(c.index, Math.round((100 * 5 + 40 * 12 + 0 * 19 + 71 * 6) / 42));                 // 33
  assert.equal(c.trend, -40);
  assert.ok(c.tags.some(t => t.t.includes('Caindo')));
});

ok('desafio: só conta semana publicada; 1 de 2 partes = 50%', () => {
  const entrada = { now: NOW, student: {}, usage: [uso(1, 1, 10)], posts: [], activities: [], attendance: [],
    challenge: { enabled: true, weeks: [dia(1, 0)], completed: [`${dia(1, 0)}-part-1`] } };
  const c = compute(entrada, CFG);
  assert.deepEqual(c.weeks[1].des, [2, 1]);
  assert.equal(c.weeks[1].parts.Des, 0.5);
  assert.equal(c.weeks[0].parts.Des, null);                    // semana sem desafio publicado
});

ok('aulas: feriado/cancelada (excused) não conta como falta', () => {
  const entrada = { now: NOW, student: {}, usage: [uso(1, 1, 10)], posts: [], activities: [], challenge: {},
    attendance: [pres(1, 1), { key: dia(1, 3), present: false, excused: true }] };
  assert.deepEqual(compute(entrada, CFG).weeks[1].aulas, [1, 1]);
});

ok('postRef lê a data do nome do arquivo (MM-DD-AAAA) antes do createdAt', () => {
  const d = Adesao.util.postRef({ filename: 'pos-aula-gu-10-07-2026.html', createdAt: new Date(2026, 9, 9) });
  assert.equal(Adesao.util.dayKey(d), '2026-10-07');
});

ok('faixa de acertos só aparece quando a ordem fecha (alta > média > baixa, ≥2 por faixa)', () => {
  const dados = [
    { band: 'alta', acc: 90 }, { band: 'alta', acc: 86 }, { band: 'media', acc: 77 }, { band: 'media', acc: 76 },
    { band: 'baixa', acc: 60 }, { band: 'baixa', acc: 52 },
  ];
  assert.equal(Adesao.statsOk(Adesao.bandStats(dados)), true);
  assert.equal(Adesao.statsOk(Adesao.bandStats(dados.slice(1))), false);      // alta com 1 aluno
  assert.equal(Adesao.statsOk(Adesao.bandStats([...dados, { band: 'baixa', acc: 99 }, { band: 'baixa', acc: 99 }])), false); // ordem quebra
});

ok('HTML do aluno sai sem erro nos dois estados e escapa o recado', () => {
  const pronto = compute(maratonista(), CFG);
  const html = Adesao.studentHtml(pronto, { firstName: 'Rafael', recado: '<img src=x onerror=alert(1)> oi', ribbon: 'Prévia', stats: null });
  assert.ok(html.includes('Minha adesão') && html.includes('cza-cell'));
  assert.ok(!html.includes('<img'));
  // aluno: só o cartão da nota aparece; o resto fica escondido até ele tocar
  assert.ok(html.includes('data-cza-toggle') && html.includes('aria-expanded="false"'));
  assert.ok(html.includes('<div class="cza-more" hidden>'));
  assert.ok(html.indexOf('data-cza-toggle') < html.indexOf('cza-more'));
  assert.ok(!Adesao.studentHtml(pronto, { firstName: 'Rafael', collapsible: false }).includes('data-cza-toggle'));
  // abrir/fechar
  const mais = { hidden: true }, gatilho = { v: '', setAttribute(k, v) { this.v = v; } };
  const host = { querySelector: () => mais };
  Adesao.toggleDetails(host, gatilho);
  assert.equal(mais.hidden, false); assert.equal(gatilho.v, 'true');
  Adesao.toggleDetails(host, gatilho);
  assert.equal(mais.hidden, true); assert.equal(gatilho.v, 'false');
  // coleta começou nesta semana: nenhuma semana fechada tem dado ainda
  const vazio = compute({ now: NOW, student: {}, usage: [], posts: [], activities: [], attendance: [], challenge: {} }, { coletaDesde: dia(3, 0) });
  assert.equal(vazio.status, 'coletando');
  assert.ok(Adesao.studentHtml(vazio, { firstName: 'Ana' }).includes('Estamos conhecendo o seu ritmo'));
});

ok('tempo de estudo: início, perfil e avisos (outros) não contam como estudo nem como dia estudado', () => {
  const entrada = { now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [],
    usage: [uso(1, 0, 20, { outros: 20 }), uso(1, 1, 12, { outros: 9 }), uso(0, 0, 4), uso(2, 0, 4)] };
  const c = compute(entrada, CFG), w = c.weeks[1];
  assert.equal(w.days[0], 0);                          // 20 min só em "outros": zero de estudo
  assert.equal(w.df[0], 20);
  assert.equal(w.days[1], 3);                          // 12 min no total, 9 fora do estudo
  assert.equal(w.activeDays, 1);                       // só a terça (3 min de estudo)
  const txt = Adesao.sDayText(c, 1, 0);
  assert.match(txt, /sem estudo/);
  assert.match(txt, /20 min em outras telas \(não conta como estudo\)/);
});

ok('tempo de estudo reúne pós-aula, atividades, desafio e vocabulário/verbos/chunks', () => {
  const entrada = { now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [],
    usage: [uso(1, 2, 20, { pos: 6, ativ: 5, des: 4, outros: 2 }), uso(0, 0, 4), uso(2, 0, 4)] };
  const c = compute(entrada, CFG), w = c.weeks[1];
  assert.equal(w.days[2], 18);                         // 6 + 5 + 4 + 3 de vocabulário
  assert.equal(w.dv[2], 3);
  assert.equal(w.dd[2], 4);
  assert.equal(w.df[2], 2);
  const txt = Adesao.sDayText(c, 1, 2);
  assert.match(txt, /18 min de estudo \(pós-aula 6 min · atividades 5 min · desafio 4 min · vocabulário, verbos e chunks 3 min\)/);
  assert.match(txt, /Meta do dia batida/);
});

ok('meta de estudo: 10 min por dia, dias que bateram a meta e tipos feitos na semana', () => {
  const entrada = { now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [],
    usage: [
      uso(1, 0, 12, { pos: 6, ativ: 6 }),             // bateu: leitura + exercício
      uso(1, 1, 9, { pos: 9 }),                       // 9 min: não bateu
      uso(1, 2, 10, { ativ: 4 }),                     // exatamente 10 (4 de exercício + 6 de vocabulário): bateu
      uso(1, 4, 15, { outros: 12 }),                  // só 3 min de estudo: não bateu
      uso(0, 0, 4), uso(2, 0, 4)] };
  const g = compute(entrada, CFG).weeks[1].goal;
  assert.equal(g.metaDiaMin, 10);
  assert.equal(g.metaDias, 5);
  assert.equal(g.metaSemanaMin, 50);
  assert.equal(g.hits, 2);
  assert.deepEqual(g.dias.map(d => d.hit), [true, false, true, false, false, false, false]);
  assert.equal(Math.round(g.minutos), 12 + 9 + 10 + 3);
  assert.deepEqual(g.tipos, { leitura: true, vocab: true, exercicio: true });
  assert.equal(g.atingida, false);                    // 2 dias de 5
  // metas configuráveis: 3 dias de 8 min
  const g2 = compute(entrada, { ...CFG, metaDiaMin: 8, metaDiasEstudo: 3 }).weeks[1].goal;
  assert.equal(g2.hits, 3);                           // 12, 9 e 10 min
  assert.equal(g2.atingida, true);
  assert.equal(g2.metaSemanaMin, 24);
});

ok('meta: tipo só conta como feito com o mínimo de minutos no dia; semana atual só olha os dias já passados', () => {
  const entrada = { now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [],
    usage: [uso(3, 0, 10, { pos: 0.5 }), uso(3, 1, 12, { ativ: 12 }), uso(3, 4, 50, { ativ: 50 })] };   // sexta ainda não chegou
  const g = compute(entrada, CFG).weeks[3].goal;
  assert.equal(g.tipos.leitura, false);               // 30 s de pós-aula < 1 min
  assert.equal(g.tipos.exercicio, true);
  assert.equal(g.hits, 2);                            // segunda (vocabulário 9,5 + 0,5) e terça; sexta é futuro
  assert.equal(Math.round(g.minutos), 22);
});

const semMeta = (usage, extra = {}) => compute({ now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [], usage, ...extra }, CFG);

ok('estado do dia: ✕ só para dia que já passou e que o app media; hoje nunca é ✕', () => {
  // hoje = terça 20/10. Sexta 16/10 = 12 min, sábado 17/10 = 4 min, domingo 18/10 = 30 s; segunda 19/10 sem uso.
  const c = semMeta([uso(2, 4, 12, { pos: 12 }), uso(2, 5, 4, { pos: 4 }), uso(2, 6, 1, { pos: 0.5, outros: 0.5 })]);
  assert.equal(c.measureFrom, '2026-09-28');
  const st = k => Adesao.dayStatus(c, k).st;
  assert.equal(st('2026-10-16'), 'hit');
  assert.equal(st('2026-10-17'), 'part');
  assert.equal(st('2026-10-18'), 'x');        // 30 s: menos de 1 minuto de estudo
  assert.equal(st('2026-10-19'), 'x');        // sem nenhum uso
  assert.equal(st('2026-10-20'), 'now');      // hoje sem estudo ainda: o dia corre, não é ✕
  assert.equal(st('2026-10-21'), 'fut');
  assert.equal(st('2026-09-20'), 'pre');      // antes de o app medir: não dá para dizer que não estudou
  // aluno que entrou depois do início da coleta e ainda não deu nenhum sinal (nem aula, nem pós-aula, nem uso):
  // 7 dias de carência depois do cadastro; antes disso os dias são "sem medição", não ✕
  const novo = semMeta([], { student: { createdAt: new Date(2026, 9, 15) } });
  assert.equal(novo.measureFrom, '2026-10-22');
  assert.equal(Adesao.dayStatus(novo, '2026-10-14').st, 'pre');
  assert.equal(Adesao.dayStatus(novo, '2026-10-16').st, 'pre');
  // o 1º uso do app começa a medição naquele dia: antes é "sem medição" e, depois, dia sem estudo é ✕
  const usou = semMeta([uso(2, 5, 6, { pos: 6 })], { student: { createdAt: new Date(2026, 9, 10) } });     // sábado 17/10
  assert.equal(usou.measureFrom, '2026-10-17');
  assert.equal(Adesao.dayStatus(usou, '2026-10-16').st, 'pre');
  assert.equal(Adesao.dayStatus(usou, '2026-10-18').st, 'x');
  // a 1ª aula (pós-aula) vem antes do 1º uso: a medição começa na aula
  const aula = semMeta([uso(2, 5, 6, { pos: 6 })], { student: { createdAt: new Date(2026, 9, 10) }, posts: [post('p1', 2, 3)] });   // aula quinta 15/10
  assert.equal(aula.measureFrom, '2026-10-15');
  assert.equal(Adesao.dayStatus(aula, '2026-10-14').st, 'pre');
  assert.equal(Adesao.dayStatus(aula, '2026-10-16').st, 'x');
  // dia com uso gravado antes da data de início continua contando (existe medição)
  const cedo = semMeta([uso(0, 0, 8, { pos: 8 })], { student: { createdAt: new Date(2026, 9, 15) } });
  assert.equal(Adesao.dayStatus(cedo, '2026-09-28').st, 'part');
});

ok('cartão do Início: anel, frase curta e a semana com os minutos; tudo abre a página', () => {
  // hoje = terça: 6 min (pós-aula 4 + exercício 2); segunda bateu a meta com 12 min
  const c = semMeta([uso(3, 0, 12, { pos: 6, ativ: 6 }), uso(3, 1, 6, { pos: 4, ativ: 2 })]);
  const h = Adesao.goalHomeHtml(c, { firstName: 'Ana' });
  assert.match(h, /Meta de estudo de hoje/);
  assert.match(h, /Quase lá, Ana!/);                              // 60% da meta
  assert.match(h, /Faltam <em>4 minutos<\/em> para a meta de hoje/);
  assert.match(h, />6<\/text>/);                                  // minutos no centro do anel
  assert.match(h, />min<\/text>/);                                // e a unidade, para não parecer dia do mês
  assert.equal((h.match(/class="cza-bb /g) || []).length, 7);
  assert.equal((h.match(/data-cza-open/g) || []).length, 8);      // cartão + 7 bolinhas
  assert.ok(!h.includes('data-cza-go'));                          // sem a lista de atalhos
  assert.match(h, /cza-bb hit" data-cza-open data-cza-k="2026-10-19" aria-label="segunda 19\/10"><span><b>12<small>m<\/small><\/b><\/span><i>Seg<\/i>/);
  assert.match(h, /cza-bb now today" data-cza-open data-cza-k="2026-10-20"[^>]*><span style="--p:60%"><b>6<small>m<\/small><\/b>/);
  assert.match(h, /cza-bb fut" data-cza-open data-cza-k="2026-10-21" disabled/);
  // zerado: o dia anterior sem estudo (medido) leva ✕
  const zero = Adesao.goalHomeHtml(semMeta([]), { firstName: 'Ana' });
  assert.match(zero, /Vamos começar, Ana\?/);
  assert.match(zero, /cza-bb x" data-cza-open data-cza-k="2026-10-19"[^>]*><span>✕<\/span>/);
  // meta batida
  const bateu = semMeta([uso(3, 0, 11, { pos: 11 }), uso(3, 1, 10, { ativ: 10 })]);
  assert.match(Adesao.goalHomeHtml(bateu, { firstName: 'Ana' }), /Meta de hoje batida/);
  assert.match(Adesao.goalMsg(bateu, 'Ana').text, /Faltam <em>3 dias<\/em> para a meta da semana/);
  const semanaOk = compute({ now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [], usage: [uso(3, 0, 11, { pos: 11 }), uso(3, 1, 10, { ativ: 10 })] }, { ...CFG, metaDiasEstudo: 2 });
  assert.match(Adesao.goalMsg(semanaOk, 'Ana').text, /E a meta da semana também/);
});

ok('cartão do Início: nome é escapado e a faixa de prévia aparece', () => {
  const h = Adesao.goalHomeHtml(semMeta([]), { firstName: '<img src=x onerror=alert(1)>', ribbon: 'Prévia: ainda não liberado' });
  assert.ok(!h.includes('<img'));
  assert.match(h, /cza-ribbon/);
});

ok('cartão "Meu estudo" (Progresso): total da semana e só os dias', () => {
  const c = semMeta([uso(3, 0, 12, { pos: 5, ativ: 5 }), uso(3, 1, 14, { pos: 6, ativ: 5 })]);
  const h = Adesao.goalProgressHtml(c);
  assert.match(h, /Meu estudo/);
  assert.match(h, /26 min no app/);
  assert.match(Adesao.goalProgressHtml(compute({ now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [], usage: [uso(3, 0, 12, { pos: 5, ativ: 5 }), uso(3, 1, 14, { pos: 6, ativ: 5 })], metas: { semH: 3 } }, CFG)), /26 min de 3 h/);
  assert.equal((h.match(/class="cza-bb /g) || []).length, 7);
  assert.equal((h.match(/data-cza-open/g) || []).length, 8);
  assert.ok(!/cza-gchart|cza-gbar/.test(h));
});

ok('detalhe do dia: tipos, itens com nome (escapado) e uso fora do estudo', () => {
  const c = semMeta([uso(3, 0, 22, { pos: 5, ativ: 12, des: 3, outros: 1, items: { pos_p1: 5 * 60, act_a1: 8 * 60, act_a2: 4 * 60, vocab_verbs: 60 } })], {
    posts: [{ id: 'p1', title: 'Pós-aula 12/10 · Present <b>perfect</b>', classDate: new Date(2026, 9, 12) }],
    activities: [{ id: 'a1', name: 'Habits & Plans', createdAt: new Date(2026, 9, 19), exTotal: 10, exFeitos: 10 }],
  });
  const h = Adesao.dayDetailHtml(c, '2026-10-19');
  assert.match(h, /Segunda, 19\/10/);
  assert.match(h, /data-cza-close[^>]*aria-label="Fechar o dia"/);          // X para fechar o dia
  assert.match(Adesao.dayDetailHtml(c, '2026-10-18'), /data-cza-close/);
  assert.match(h, /Meta batida ✓/);
  assert.match(h, /21 min <small>de estudo/);
  assert.match(h, /<b>Pós-aula<\/b><em>5 min<\/em>/);
  assert.match(h, /<b>Atividades<\/b><em>12 min<\/em>/);
  assert.match(h, /<b>Desafio da semana<\/b><em>3 min<\/em>/);
  assert.match(h, /<b>Verbos, chunks e vocabulário<\/b><em>1 min<\/em>/);
  assert.match(h, /Habits &amp; Plans<\/span><span>8 min/);       // nome da atividade, escapado
  assert.match(h, /<span>Atividade<\/span><span>4 min/);           // atividade que não veio na lista: nome genérico
  assert.match(h, /Verbos irregulares<\/span><span>1 min/);
  assert.ok(!h.includes('<b>perfect'));
  assert.match(h, /Present &lt;b&gt;perfect&lt;\/b&gt;/);
  assert.match(h, /Mais 1 min em outras telas/);
  assert.match(Adesao.dayDetailHtml(c, '2026-10-18'), /Não estudou nenhum minuto/);
  assert.match(Adesao.dayDetailHtml(c, '2026-09-20'), /ainda não media/);
  assert.equal(Adesao.dayDetailHtml(c, '2026-10-22'), '');
  assert.match(Adesao.dayDetailHtml(c, '2026-10-20'), /Hoje ainda não teve estudo/);
  const pouco = semMeta([uso(2, 6, 1, { pos: 0.5, outros: 0.5 })]);
  assert.match(Adesao.dayDetailHtml(pouco, '2026-10-18'), /Estudou menos de 1 minuto/);
  const parcial = semMeta([uso(2, 5, 4, { pos: 4 })]);
  assert.match(Adesao.dayDetailHtml(parcial, '2026-10-17'), /estudou um pouco/);
  assert.match(Adesao.dayDetailHtml(parcial, '2026-10-17'), /a meta é 10 min/);
});

ok('calendário: mês certo, dias futuros travados e navegação só dentro do período medido', () => {
  const c = semMeta([uso(3, 0, 12, { pos: 12 })]);
  const h = Adesao.calendarHtml(c, '2026-10');
  assert.match(h, /Outubro de 2026/);
  assert.equal((h.match(/data-cza-pick="cal"/g) || []).length, 31);
  assert.equal((h.match(/cza-cc blank/g) || []).length, 3);        // 1º de outubro de 2026 é quinta
  assert.equal((h.match(/cza-cc fut/g) || []).length, 11);         // 21 a 31
  assert.match(h, /cza-cc hit" data-cza-pick="cal" data-cza-k="2026-10-19"[^>]*><em>19<\/em><b>12<small>m<\/small><\/b>/);
  assert.match(h, /cza-cc x" data-cza-pick="cal" data-cza-k="2026-10-18"[^>]*><em>18<\/em><b>✕<\/b>/);
  assert.match(h, /data-cza-month="next" disabled/);               // não passa do mês de hoje
  assert.ok(!/data-cza-month="prev" disabled/.test(h));            // setembro ainda tem dias medidos
  const set = Adesao.calendarHtml(c, '2026-09');
  assert.match(set, /Setembro de 2026/);
  assert.match(set, /data-cza-month="prev" disabled/);             // antes de 28/09 não há medição
  assert.match(set, /cza-cc pre" data-cza-pick="cal" data-cza-k="2026-09-27"/);
});

ok('página de adesão: cartão de hoje e seções fechadas com resumo; "Como essa área funciona" é a última', () => {
  const c = semMeta([uso(3, 0, 12, { pos: 6, ativ: 6 }), uso(3, 1, 6, { pos: 4, ativ: 2 })]);
  const h = Adesao.pageHtml(c, { firstName: 'Ana' });
  assert.match(h, /Meta de estudo de hoje/);
  assert.equal((h.match(/data-cza-go=/g) || []).length, 3);                          // três atalhos no cartão de hoje
  const ids = [...h.matchAll(/data-cza-sec="(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(ids, ['sem', 'cal', 'evo', 'hor', 'nota', 'ace', 'como']);
  assert.equal((h.match(/aria-expanded="false"/g) || []).length, 7);                 // tudo fechado ao abrir
  assert.equal((h.match(/<div class="cza-acb" hidden>/g) || []).length, 7);
  assert.match(h, /<b>Minha semana<\/b><small>1 de 5 dias com meta · 18 min<\/small>/);
  assert.match(h, /<b>Calendário<\/b><small>Outubro · 1 dia com meta batida<\/small>/);
  assert.match(h, /<b>Evolução<\/b><small><em>0 de 3<\/em> semanas com a meta batida<\/small>/);          // 3 semanas fechadas desde 28/09, sem estudo nelas
  assert.match(h, /<b>Horas de estudo<\/b><small>18 min no total · 18 min esta semana<\/small>/);
  // 3 semanas fechadas sem estudo (0), mas segunda e hoje foram estudados: a semana de hoje vale 100 com peso 6/7 de 6 → 14
  assert.match(h, /<b>Minha nota<\/b><small>Adesão <em style="color:#dc2626">14<\/em> · Baixa<\/small>/);
  // medição começou hoje de manhã: ainda faltam dias medidos para a 1ª nota
  const cedo = compute({ now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [], usage: [uso(3, 1, 6, { pos: 6 })] }, { coletaDesde: '2026-10-19' });
  assert.match(Adesao.pageHtml(cedo, {}), /<b>Minha nota<\/b><small>Coletando · a 1ª nota aparece em 22\/10<\/small>/);
  assert.match(h, /<b>Como essa área funciona<\/b>/);
  assert.ok(!h.includes('data-cza-toggle') && !h.includes('data-cza-cal') && !h.includes('data-cza-gtoggle'));
  assert.ok(!h.includes('class="cza-title"'));                                       // o título "Minha adesão" é da página
  assert.match(Adesao.pageHtml(c, {}), /Toque num dia para ver o detalhe/);
  assert.ok(!/6 de 5/.test(Adesao.pageHtml(semMeta([...[0, 1, 2, 3, 4, 5].map(d => uso(2, d, 12, { pos: 12 })), uso(3, 1, 3)]), {})));
});

ok('página de adesão: a explicação (o que conta, tempo, 5 pontos, nota, metas) só existe no fim, em "Como essa área funciona"', () => {
  const c = semMeta([uso(3, 0, 12, { pos: 6, ativ: 6 })]);
  const h = Adesao.pageHtml(c, { firstName: 'Ana' });
  const i = h.indexOf('data-cza-ac="como"');
  assert.ok(i > 0);
  const antes = h.slice(0, i), fim = h.slice(i);
  for (const t of ['O que conta como estudo', 'O que não conta', 'Como o tempo é contado', 'Os 5 pontos da sua adesão', 'Como a nota é calculada', 'Suas metas', 'A linha de meta do gráfico']) {
    assert.ok(fim.includes(t), 'falta no fim: ' + t);
    assert.ok(!antes.includes(t), 'não devia aparecer antes: ' + t);
  }
  assert.match(fim, /pausas de até <b>1 minuto<\/b> contam \(lendo o pós-aula, até <b>3 minutos<\/b>\)/);
  assert.match(fim, /Constância vale <b>25%<\/b>, Atividades <b>25%<\/b>, Pós-aula <b>20%<\/b>, Aulas <b>20%<\/b> e Desafio <b>10%<\/b>/);
  assert.match(fim, /Por dia é a meta do dia \(10 min\)\. Por semana é a meta do dia × 5 dias de estudo\. Por mês é a da semana × 52 ÷ 12/);
  assert.equal((fim.match(/class="cza-rule"/g) || []).length, 5);                    // os 5 pontos, cada um com a meta
  // pesos mexidos no painel (soma diferente de 100): a conta mostrada é a proporção
  const p = compute({ now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [], usage: [] }, { ...CFG, w: { C: 50, At: 50, Pos: 0, Aula: 0, Des: 0 } });
  assert.match(Adesao.pageHtml(p, {}), /Constância vale <b>50%<\/b>, Atividades <b>50%<\/b>, Pós-aula <b>0%<\/b>/);
});

ok('página de adesão: tocar numa bolinha do Início abre a página já com a semana e o dia abertos; open abre outras seções', () => {
  const c = semMeta([uso(3, 0, 12, { pos: 6, ativ: 6 }), uso(3, 1, 6, { pos: 4, ativ: 2 })]);
  const h = Adesao.pageHtml(c, { firstName: 'Ana', sel: '2026-10-19' });
  assert.match(h, /data-cza-sec="sem" aria-expanded="true"/);
  assert.match(h, /cza-bb hit sel" data-cza-pick="week" data-cza-k="2026-10-19"/);
  assert.match(h, /data-cza-box="week"><div class="cza-dy">.*Segunda, 19\/10/);
  assert.equal((h.match(/aria-expanded="true"/g) || []).length, 1);
  const o = Adesao.pageHtml(c, { open: ['evo', 'como'] });
  assert.match(o, /data-cza-sec="evo" aria-expanded="true"/);
  assert.match(o, /data-cza-sec="como" aria-expanded="true"/);
  assert.match(o, /<section class="cza-ac open" data-cza-ac="evo">/);
  assert.equal((o.match(/<div class="cza-acb" hidden>/g) || []).length, 5);
});

ok('antes da primeira nota: cada ponto mostra o motivo (coletando ou não se aplica), sem precisar abrir nada', () => {
  // Aluno com aula, Desafio e pós-aula, mas sem atividades; a medição começou segunda 19/10 (ontem): só 1 dia medido.
  const base = {
    now: NOW, student: {}, usage: [uso(3, 0, 8, { pos: 8, items: { pos_p1: 8 * 60 } })],
    posts: [post('p1', 3, 0)], activities: [],
    attendance: [pres(3, 0)], challenge: { enabled: true, weeks: [dia(3, 0)], completed: [`${dia(3, 0)}-part-1`] },
  };
  const c = compute(base, { coletaDesde: '2026-10-19' });
  assert.equal(c.status, 'coletando');
  assert.equal(c.firstNota, '2026-10-22');            // 3 dias medidos: 19, 20 e 21/10
  assert.equal(c.live.aulasPres, 1); assert.equal(c.live.desFeitas, 1); assert.equal(c.live.desDisp, 2); assert.equal(c.live.atN, 0);
  const h = Adesao.studentHtml(c, { firstName: 'Mateus', collapsible: false });
  assert.match(h, /A nota aparece depois de 3 dias medidos, a partir de 22\/10\. Daí em diante ela se atualiza na hora/);
  assert.match(h, /Esta semana: 1 de 2 dias estudados|Esta semana: 1 dia estudado|Esta semana: 0 de 2 dias estudados/);
  assert.match(h, /Nenhuma atividade foi enviada para você nas últimas semanas/);        // Atividades: não se aplica, com o motivo
  assert.match(h, /Você foi a 1 de 1 aulas nas últimas semanas/);                        // Aulas: coletando, com o número de hoje
  assert.match(h, /Você fez 1 de 2 partes do Desafio nas últimas semanas/);              // Desafio: coletando, com o número de hoje
  assert.match(h, /Até agora: 8 min de leitura por pós-aula/);
  assert.match(h, /A nota aparece depois de 3 dias medidos \(a partir de 22\/10\)/);
  assert.equal((h.match(/<em>coletando<\/em>/g) || []).length, 4);                      // constância, pós-aula, aulas e desafio
  assert.equal((h.match(/<em>não se aplica<\/em>/g) || []).length, 1);                  // só atividades
  // Desafio desligado e sem aulas: o motivo é dito
  const off = compute({ ...base, attendance: [], challenge: { enabled: false } }, { coletaDesde: '2026-10-19' });
  const ho = Adesao.studentHtml(off, { collapsible: false });
  assert.match(ho, /O Desafio não está ligado para você/);
  assert.match(ho, /Não houve aulas previstas para você nas últimas semanas/);
});

ok('página de adesão: "Minha nota" reúne a nota, o recado, o que mudou e o próximo passo (sem "Ver detalhes")', () => {
  const c = compute({ now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [], usage: [uso(3, 0, 12, { pos: 6, ativ: 6 }), uso(3, 1, 6, { pos: 4, ativ: 2 })] }, { coletaDesde: '2026-10-19' });
  const h = Adesao.pageHtml(c, { firstName: 'Ana' });
  assert.ok(!h.includes('Ver detalhes'));
  assert.match(h, /Estamos conhecendo o seu ritmo/);
  assert.match(h, /A nota aparece depois de 3 dias medidos, a partir de 22\/10/);
  assert.match(h, /Recado do seu professor/);
  assert.ok(!h.includes('Seu mapa de estudo'));
  assert.ok(!h.includes('<h4>Sua semana</h4>'));
  // com nota: faixa, o que mudou e o próximo passo
  const ok3 = compute(maratonista(), CFG);
  const g = Adesao.pageHtml(ok3, { firstName: 'Ana', recado: 'Parabéns <b>Ana</b>' });
  assert.match(g, /<b>Minha nota<\/b><small>Adesão <em style="color:#d97706">77<\/em> · Média<\/small>/);
  assert.match(g, /Seu próximo passo/);
  assert.match(g, /Parabéns &lt;b&gt;Ana&lt;\/b&gt;/);                                // recado escapado
  assert.match(g, /<b>Adesão e acertos<\/b>/);
  assert.match(g, /Seus dias da semana/);                                            // fica dentro de Evolução
});

ok('evolução: série por dia, semana e mês; Geral é só estudo no app e as aulas ficam à parte', () => {
  const base = maratonista();
  base.usage.push(uso(3, 1, 12, { pos: 6, ativ: 6 }));                                // terça de hoje
  base.posts.push(post('p3', 3, 1));
  const c = compute(base, CFG);
  assert.deepEqual(c.evo.weeks.map(w => w.key), ['2026-09-28', '2026-10-05', '2026-10-12', '2026-10-19']);
  const w0 = c.evo.weeks[0], w3 = c.evo.weeks[3];
  assert.deepEqual([w0.v.pos, w0.v.act, w0.v.voc, w0.v.des, w0.v.tot], [7, 34, 0, 0, 41]);
  assert.equal(w0.v.aul, 60);                                                         // 1 pós-aula × 60 min (sem duração no cadastro)
  assert.equal(w0.v.tot, w0.v.pos + w0.v.act + w0.v.voc + w0.v.des);                  // as aulas não entram no Geral
  assert.ok(!w0.partial && !w0.pre && w3.partial);
  assert.equal(w3.v.tot, 12);
  // dias: os 14 últimos, até hoje; só o último é o que ainda corre
  assert.equal(c.evo.days.length, 14);
  assert.equal(c.evo.days[0].key, '2026-10-07'); assert.equal(c.evo.days[13].key, '2026-10-20');
  assert.ok(c.evo.days[13].partial && !c.evo.days[12].partial);
  assert.equal(c.evo.days.find(d => d.key === '2026-10-13').v.tot, 41);
  assert.equal(c.evo.days.find(d => d.key === '2026-10-14').v.tot, 0);                // dia sem uso conta 0
  // meses: setembro começou antes da medição (pre) e outubro ainda corre
  assert.deepEqual(c.evo.months.map(m => [m.key, !!m.pre, !!m.partial, m.v.tot]), [['2026-09', true, false, 41], ['2026-10', false, true, 94]]);
  // metas: dia 10, semana 10 × 5 = 50, mês = 50 × 52 ÷ 12 arredondado a 5 min
  assert.deepEqual(c.evo.goal, { d: 10, w: 50, m: 215 });
  // a meta do dia do aluno e os dias de estudo da escola mexem nas três
  assert.deepEqual(compute({ ...base, metas: { diaMin: 20 } }, CFG).evo.goal, { d: 20, w: 100, m: 435 });
  assert.deepEqual(compute(base, { ...CFG, metaDiasEstudo: 3 }).evo.goal, { d: 10, w: 30, m: 130 });
  // aula antes da medição não entra, e a 1ª semana/mês fica marcada como "começou no meio"
  const tarde = compute(base, { coletaDesde: '2026-10-14' });
  assert.deepEqual(tarde.evo.weeks.map(w => [w.key, !!w.pre, w.v.aul]), [['2026-10-12', true, 0], ['2026-10-19', false, 60]]);
  assert.equal(tarde.evo.days.length, 7);                                             // de 14/10 a 20/10
  // coleta que começa hoje: um ponto só
  const hoje = compute(base, { coletaDesde: '2026-10-20' });
  assert.equal(hoje.evo.weeks.length, 1); assert.equal(hoje.evo.days.length, 1);
  // sem posts as aulas ficam em 0
  assert.equal(compute({ ...base, posts: [] }, CFG).evo.weeks[0].v.aul, 0);
});

ok('evolução: linha de meta só na ficha Geral, com acima/abaixo e "meta batida em X de Y"', () => {
  const base = maratonista();                                                          // 41 min nas 3 terças fechadas: abaixo da meta da semana (50)
  base.usage.push(uso(3, 1, 12, { pos: 6, ativ: 6 }));
  const c = compute(base, CFG);
  const st = (o) => ({ mode: 'w', area: 'tot', sel: '', ...o });
  const g = Adesao.evoBodyHtml(c, st());
  assert.match(g, /stroke-dasharray="7 4"/);                                           // a linha tracejada da meta
  assert.match(g, /<rect x="0" y="[\d.]+" width="38" height="16" rx="8" fill="(?:#FEF3C7|var\(--cza-s-FEF3C7,#FEF3C7\))"\/><text x="19" y="[\d.]+" text-anchor="middle"[^>]*>50 min<\/text>/);   // etiqueta fixa no eixo
  assert.match(g, /Meta \(por semana: 10 min × 5 dias\)/);
  assert.match(g, /Estudo no app por semana/);
  assert.match(g, /faltam 38 min para a meta de 50 min/);                              // semana atual, ainda correndo: 12 min de 50
  assert.match(g, /Meta batida em 0 de 3 semanas<\/b> · em média <b>0,8×<\/b> a meta/);
  assert.ok(!g.includes('cza-nudge'));
  assert.match(g, /🎓 Aulas <em>\(fora da meta\)<\/em><span>—<\/span>/);                       // esta semana ainda não teve pós-aula
  // tocar numa semana fechada (índice 0): 41 de 50
  const p0 = Adesao.evoBodyHtml(c, st({ sel: '0' }));
  assert.match(p0, /Semana de 28\/09 a 04\/10/);
  assert.match(p0, /▼ 9 min abaixo da meta \(50 min\)/);
  assert.match(p0, /🎓 Aulas <em>\(fora da meta\)<\/em><span>1 h<\/span>/);                                  // a aula da semana, fora do Geral
  // fichas por área não levam a linha, só a nota de que a meta é do total
  const pos = Adesao.evoBodyHtml(c, st({ area: 'pos' }));
  assert.ok(!pos.includes('stroke-dasharray="7 4"'));
  assert.match(pos, /A meta é do estudo no total\. A linha dela está na ficha <b>Geral<\/b>/);
  assert.match(pos, /Pós-aula por semana/);
  // todas juntas: uma linha por área, sem a meta
  const all = Adesao.evoBodyHtml(c, st({ area: 'all' }));
  assert.equal((all.match(/<polyline/g) || []).length, 5);
  assert.ok(!all.includes('stroke-dasharray="7 4"'));
  // dias e meses
  const dias = Adesao.evoBodyHtml(c, st({ mode: 'd' }));
  assert.match(dias, /Estudo no app por dia \(14 dias\)/); assert.match(dias, /Meta \(por dia\)/);
  assert.match(dias, /Meta batida em 1 de 13 dias<\/b> · em média <b>0,3×<\/b> a meta/);      // só a terça 13/10 (41 min) cai nos 14 dias; hoje ainda corre
  const meses = Adesao.evoBodyHtml(c, st({ mode: 'm' }));
  assert.match(meses, /Estudo no app por mês/);
  assert.match(meses, /Ainda não há mês fechado para comparar com a meta/);           // setembro começou no meio e outubro corre
  // quem está sempre bem acima da meta recebe o convite para subir a própria
  const forte = maratonista();
  for (let s = 0; s < 3; s++) forte.usage[s] = uso(s, 1, 90, { pos: 30, ativ: 60 });
  forte.usage.push(uso(3, 1, 20, { pos: 10, ativ: 10 }));
  const cf = compute(forte, CFG);
  const gf = Adesao.evoBodyHtml(cf, st());
  assert.match(gf, /Meta batida em 3 de 3 semanas<\/b> · em média <b>1,8×<\/b> a meta/);
  assert.match(gf, /cza-nudge[^>]*>🌟 <span>Você está bem acima da meta há um bom tempo\. Que tal subir a sua\?<\/span><button type="button" data-cza-perfil>Ajustar no Perfil ›<\/button>/);
  assert.match(Adesao.evoBodyHtml(cf, st({ sel: '0' })), /▲ 40 min acima da meta \(50 min\)/);
  // só 2 períodos fechados: ainda não é "há um bom tempo"
  const dois = maratonista(); dois.usage.splice(0, 1); dois.usage.push(uso(3, 1, 20, { pos: 10, ativ: 10 }));
  for (let s = 1; s < 3; s++) dois.usage[s - 1] = uso(s, 1, 90, { pos: 30, ativ: 60 });
  assert.ok(!Adesao.evoBodyHtml(compute(dois, CFG), st()).includes('cza-nudge'));
  // 1 ponto só: explica em vez de desenhar
  const um = compute(base, { coletaDesde: '2026-10-20' });
  assert.match(Adesao.evoBodyHtml(um, st()), /O gráfico por semana aparece quando houver pelo menos 2 semanas de dados/);
  assert.match(Adesao.evoBodyHtml(um, st({ mode: 'd' })), /Ainda não há dias suficientes/);
});

ok('evolução: o resumo da seção fechada e o período inicial dependem de quantas semanas já existem', () => {
  const base = maratonista();
  base.usage.push(uso(3, 1, 60, { pos: 30, ativ: 30 }));
  const c = compute(base, CFG);
  assert.match(Adesao.pageHtml(c, {}), /<b>Evolução<\/b><small><em>0 de 3<\/em> semanas com a meta batida<\/small>/);
  assert.match(Adesao.pageHtml(c, {}), /data-cza-evo data-mode="w" data-area="tot" data-sel=""/);     // 4 semanas: começa por semanas
  const cedo = compute(base, { coletaDesde: '2026-10-14' });
  assert.match(Adesao.pageHtml(cedo, {}), /data-cza-evo data-mode="d"/);                              // poucas semanas: começa por dias
  assert.match(Adesao.pageHtml(cedo, {}), /<b>Evolução<\/b><small><em>Meta da semana batida<\/em> \(50 min\)<\/small>/);               // menos de 2 semanas fechadas: mostra a semana em curso
});

ok('toques na página: dia abre o detalhe ali mesmo; atalho e cartão avisam o app', () => {
  const c = semMeta([uso(3, 0, 12, { pos: 12 })]);
  const el = (attrs) => ({ classList: { add() {}, remove() {} }, getAttribute: n => (n in attrs ? attrs[n] : null), ...attrs.props });
  const tap = (sel, attrs) => ({ target: { closest: s => (s === sel ? el(attrs) : null) } });
  const box = { innerHTML: '' }, host = { querySelector: s => (s === '[data-cza-box="week"]' ? box : null), querySelectorAll: () => [] };
  assert.deepEqual(Adesao.pageClick(tap('[data-cza-pick]', { 'data-cza-pick': 'week', 'data-cza-k': '2026-10-19' }), host, c), {});
  assert.match(box.innerHTML, /Segunda, 19\/10/);
  assert.match(box.innerHTML, /12 min/);
  assert.equal(Adesao.pageClick(tap('[data-cza-go]', { 'data-cza-go': 'pos' }), host, c).go, 'pos');
  assert.equal(Adesao.pageClick(tap('[data-cza-open]', { 'data-cza-k': '2026-10-19' }), host, c).open, '2026-10-19');
  assert.equal(Adesao.pageClick(tap('[data-cza-open]', {}), host, c).open, null);
  assert.equal(Adesao.pageClick({ target: { closest: () => null } }, host, c), null);
});

ok('toques na página: a seção abre e fecha; o gráfico troca de período, de ficha e de ponto', () => {
  const base = maratonista();
  base.usage.push(uso(3, 1, 12, { pos: 6, ativ: 6 }));
  const c = compute(base, CFG);
  // seção
  const body = { hidden: true, querySelector: () => null };
  const box = { querySelector: s => (s === '.cza-acb' ? body : null), classList: { on: null, toggle(_, f) { this.on = f; } } };
  const trigger = { v: '', closest: s => (s === '.cza-ac' ? box : null), setAttribute(_, v) { this.v = v; } };
  const tapSec = { target: { closest: s => (s === '[data-cza-sec]' ? trigger : null) } };
  assert.deepEqual(Adesao.pageClick(tapSec, {}, c), {});
  assert.equal(body.hidden, false); assert.equal(trigger.v, 'true'); assert.equal(box.classList.on, true);
  Adesao.pageClick(tapSec, {}, c);
  assert.equal(body.hidden, true); assert.equal(trigger.v, 'false'); assert.equal(box.classList.on, false);
  // gráfico: o estado fica nos atributos do contêiner
  const attrs = { 'data-mode': 'w', 'data-area': 'tot', 'data-sel': '' };
  const evoEl = { innerHTML: '', getAttribute: k => (k in attrs ? attrs[k] : null), setAttribute: (k, v) => { attrs[k] = v; }, querySelector: () => null };
  const host = { querySelector: s => (s === '[data-cza-evo]' ? evoEl : null), querySelectorAll: () => [] };
  const tap = (sel, a) => ({ target: { closest: s => (s === sel ? { getAttribute: k => a[k] } : null) } });
  assert.deepEqual(Adesao.pageClick(tap('[data-cza-evo-mode]', { 'data-cza-evo-mode': 'm' }), host, c), {});
  assert.equal(attrs['data-mode'], 'm');
  assert.match(evoEl.innerHTML, /Estudo no app por mês/);
  Adesao.pageClick(tap('[data-cza-evo-area]', { 'data-cza-evo-area': 'pos' }), host, c);
  assert.equal(attrs['data-area'], 'pos'); assert.equal(attrs['data-sel'], '');
  assert.match(evoEl.innerHTML, /Pós-aula por mês/);
  Adesao.pageClick(tap('[data-cza-evo-mode]', { 'data-cza-evo-mode': 'w' }), host, c);
  Adesao.pageClick(tap('[data-cza-evo-pt]', { 'data-cza-evo-pt': '1' }), host, c);
  assert.equal(attrs['data-sel'], '1');
  assert.match(evoEl.innerHTML, /Semana de 05\/10 a 11\/10/);
  Adesao.pageClick(tap('[data-cza-evo-mode]', { 'data-cza-evo-mode': 'd' }), host, c);          // trocar de período volta para o último ponto
  assert.equal(attrs['data-sel'], '');
  assert.match(evoEl.innerHTML, /Terça, 20\/10/);
  // sem o contêiner do gráfico (página sem ele) o toque não quebra
  assert.deepEqual(Adesao.pageClick(tap('[data-cza-evo-mode]', { 'data-cza-evo-mode': 'd' }), { querySelector: () => null }, c), {});
  // o convite para subir a meta avisa o app
  assert.deepEqual(Adesao.pageClick({ target: { closest: s => (s === '[data-cza-perfil]' ? {} : null) } }, {}, c), { perfil: true });
});

ok('seções: todas as classes novas da página têm estilo no CSS do aluno', () => {
  const css = Adesao.studentCss();
  const base = maratonista(); base.usage.push(uso(3, 1, 12, { pos: 6, ativ: 6 }));
  const h = Adesao.pageHtml(compute(base, CFG), { open: ['sem', 'cal', 'evo', 'hor', 'nota', 'ace', 'como'] }) + Adesao.evoBodyHtml(compute(base, CFG), { mode: 'w', area: 'all', sel: '' });
  const usadas = new Set([...h.matchAll(/class="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/)).filter(k => /^cza-/.test(k)));
  const novas = ['cza-ac', 'cza-ach', 'cza-aci', 'cza-act', 'cza-acb', 'cza-tiles', 'cza-tile', 'cza-evh', 'cza-sg', 'cza-fch', 'cza-fc', 'cza-evw', 'cza-evy', 'cza-evg', 'cza-evr', 'cza-vg', 'cza-brk', 'cza-lgd', 'cza-msum', 'cza-lead', 'cza-sub2'];
  for (const k of novas) { assert.ok(usadas.has(k), 'a página não usa ' + k); assert.ok(css.includes('.' + k), 'sem estilo para .' + k); }
  for (const k of ['cza-trow', 'cza-tic', 'cza-ttx', 'cza-pill', 'cza-gq', 'cza-gmore', 'cza-calbtn']) assert.ok(!css.includes('.' + k), 'sobrou estilo morto: ' + k);
});

ok('horas de estudo: cada pós-aula publicado soma a duração da aula (só desde a medição), mais o estudo no app', () => {
  const posts = [post('p0', 0, 1), post('p2', 2, 1), post('p1', 3, 0), post('pf', 3, 5)];   // 29/09, 13/10, 19/10 e uma aula ainda no futuro (25/10)
  const base = { now: NOW, student: { aulaDuracao: 90 }, usage: [uso(3, 0, 12, { pos: 12 }), uso(2, 2, 30, { ativ: 30 })], posts, activities: [], attendance: [], challenge: { enabled: false } };
  const c = compute(base, CFG);
  const H = c.hours;
  assert.equal(H.dur, 90);
  assert.deepEqual([H.aulas.n, H.aulas.nSem, H.aulas.nMes], [3, 1, 2]);       // futura não conta; 29/09 é de setembro
  assert.deepEqual([H.aulas.min, H.aulas.minSem, H.aulas.minMes], [270, 90, 180]);
  assert.deepEqual([H.app.total, H.app.sem, H.app.mes], [42, 12, 42]);
  assert.deepEqual([H.total, H.sem, H.mes], [312, 102, 222]);
  const h = Adesao.hoursHtml(c);
  assert.match(h, /<b>5 h 12 min<\/b><span>no total/);
  assert.match(h, /3 aulas × 1 h 30 min/);
  assert.match(h, /<div class="cza-sect">Horas de estudo<\/div>/);
  assert.ok(!Adesao.hoursHtml(c, { noTitle: true }).includes('Horas de estudo'));          // dentro da seção o título já é o da linha
  assert.equal((h.match(/Escolha a sua meta no Perfil/g) || []).length, 2);      // sem meta escolhida: só o tempo
  assert.ok(!h.includes('de 3 h'));
  const com = Adesao.hoursHtml(compute({ ...base, metas: { semH: 3, mesH: 12 } }, CFG));
  assert.match(com, /1 h 42 min de 3 h/);
  assert.match(com, /3 h 42 min de 12 h/);
  assert.match(com, /Faltam <b>8 h 18 min<\/b>/);
  assert.ok(!com.includes('Escolha a sua meta no Perfil'));
  // sem duração no cadastro vale 60 min; aula antes da medição não entra
  assert.equal(compute({ ...base, student: {} }, CFG).hours.dur, 60);
  const tarde = compute(base, { coletaDesde: '2026-10-14' });
  assert.equal(tarde.hours.aulas.n, 1);                                         // 29/09 e 13/10 ficam de fora
  // sem pós-aula nenhum: "entra com cada pós-aula" e total só do app
  const sem = compute({ ...base, posts: [] }, CFG);
  assert.equal(sem.hours.total, 42);
  assert.match(Adesao.hoursHtml(sem), /entra com cada pós-aula/);
});

ok('metas do aluno: a meta por dia troca a da escola nas telas dele e não mexe na nota', () => {
  const dados = (metas) => ({ ...maratonista(), metas });
  const sem = compute(dados(undefined), CFG), com = compute(dados({ diaMin: 20, semH: 3, mesH: 12 }), CFG);
  assert.equal(sem.cfg.metaDiaMin, 10);
  assert.equal(com.cfg.metaDiaMin, 20);
  assert.deepEqual(com.metas, { diaMin: 20, semH: 3, mesH: 12 });
  assert.equal(com.index, sem.index);                                           // a nota de adesão é a mesma
  // meta por dia de 20: 6 min hoje faltam 14
  const c = compute({ now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [], usage: [uso(3, 1, 6, { pos: 6 })], metas: { diaMin: 20 } }, CFG);
  assert.match(Adesao.goalMsg(c, 'Ana').short, /Faltam <em>14 minutos<\/em>/);
  assert.equal(Adesao.todayOf(c).hit, false);
  // valores fora do limite ou vazios ficam em aberto
  assert.deepEqual(Adesao.metasOf({ diaMin: 0, semH: 'x', mesH: 700 }), { diaMin: null, semH: null, mesH: null });
  assert.deepEqual(Adesao.metasOf(null), { diaMin: null, semH: null, mesH: null });
  assert.deepEqual(Adesao.metasOf({ diaMin: 600, semH: 0.5, mesH: 500 }), { diaMin: 600, semH: 0.5, mesH: 500 });
});

ok('"Escolha a sua meta no Perfil" avisa o app', () => {
  const tap = { target: { closest: sel => (sel === '[data-cza-perfil]' ? {} : null) } };
  assert.deepEqual(Adesao.pageClick(tap, {}, semMeta([])), { perfil: true });
});

ok('cronômetro de estudo: segundos até 1 min, depois minutos e segundos, depois horas', () => {
  const f = Adesao.fmtTimer;
  assert.equal(f(0), '0 s'); assert.equal(f(5), '5 s'); assert.equal(f(59.9), '59 s');
  assert.equal(f(60), '1:00'); assert.equal(f(65), '1:05'); assert.equal(f(450), '7:30'); assert.equal(f(600), '10:00');
  assert.equal(f(3599), '59:59'); assert.equal(f(3600), '1:00:00'); assert.equal(f(3661), '1:01:01');
  assert.equal(f(-4), '0 s'); assert.equal(f(NaN), '0 s'); assert.equal(f(undefined), '0 s');
});

ok('cronômetro de estudo: vermelho até 75% da meta do dia, amarelo até bater, verde depois', () => {
  const c = Adesao.timerTone;
  assert.equal(c(0, 10), 'r'); assert.equal(c(449, 10), 'r'); assert.equal(c(450, 10), 'y');     // 7:30 com meta de 10 min
  assert.equal(c(599, 10), 'y'); assert.equal(c(600, 10), 'g'); assert.equal(c(5000, 10), 'g');
  assert.equal(c(899, 20), 'r'); assert.equal(c(900, 20), 'y'); assert.equal(c(1200, 20), 'g');  // meta de 20 min do Perfil
  assert.equal(c(449), 'r'); assert.equal(c(450), 'y'); assert.equal(c(600, 0), 'g');            // sem meta, vale a da escola (10)
});

ok('dias com meta acima do necessário: "6 dias com meta (a meta é 5)", nunca "6 de 5"', () => {
  assert.equal(Adesao.goalDaysTxt({ hits: 2, metaDias: 5 }), '2 de 5 dias com meta');
  assert.equal(Adesao.goalDaysTxt({ hits: 5, metaDias: 5 }), '5 de 5 dias com meta');
  assert.equal(Adesao.goalDaysTxt({ hits: 6, metaDias: 5 }), '6 dias com meta (a meta é 5)');
});

ok('liberação: vale o instante de liberarEm, o campo antigo só com a data, e o que vier primeiro', () => {
  const hora = (y, m, d, h, mi = 0) => new Date(y, m - 1, d, h, mi, 0);
  const meta = { liberarEm: '2026-11-05T12:00:00-03:00' };
  const antes = new Date('2026-11-05T14:59:59Z'), depois = new Date('2026-11-05T15:00:00Z');         // 12:00 em Brasília = 15:00 UTC
  assert.equal(Adesao.liberadaAgora(meta, antes), false);
  assert.equal(Adesao.liberadaAgora(meta, depois), true);
  assert.equal(Adesao.liberadaDesde(meta).getTime(), depois.getTime());
  // campo antigo: só a data, vale desde 00:00 do dia
  assert.equal(Adesao.liberadaAgora({ liberadaEm: '2026-11-05' }, hora(2026, 11, 4, 23, 59)), false);
  assert.equal(Adesao.liberadaAgora({ liberadaEm: '2026-11-05' }, hora(2026, 11, 5, 0, 0)), true);
  // os dois: vale o que liberar primeiro
  assert.equal(Adesao.liberadaDesde({ liberarEm: '2026-11-05T12:00:00-03:00', liberadaEm: '2026-11-01' }).getTime(), Adesao.liberadaDesde({ liberadaEm: '2026-11-01' }).getTime());
  // vazio, nulo e lixo: nunca libera
  [null, undefined, {}, { liberarEm: null, liberadaEm: null }, { liberarEm: 'lixo' }, { liberadaEm: '05/11/2026' }].forEach(m => {
    assert.equal(Adesao.liberadaDesde(m), null);
    assert.equal(Adesao.liberadaAgora(m, new Date(2030, 0, 1)), false);
  });
  assert.equal(Adesao.liberadaAgora({ liberarEm: 'lixo', liberadaEm: '2026-11-01' }, hora(2026, 11, 2, 9)), true);   // instante inválido cai no campo antigo
  // texto: com hora quando não é meia-noite
  assert.equal(Adesao.liberadaTxt(hora(2026, 11, 5, 12, 0)), '05/11 às 12:00');
  assert.equal(Adesao.liberadaTxt(hora(2026, 11, 5, 9, 5)), '05/11 às 09:05');
  assert.equal(Adesao.liberadaTxt(hora(2026, 11, 5, 0, 0)), '05/11');
});

ok('apresentação: resumo dos últimos 15 dias fechados (até ontem), a partir do início da medição', () => {
  // hoje = terça 20/10 (não entra: ainda corre). Janela: 05/10 a 19/10 = 15 dias.
  const c = semMeta([uso(1, 0, 12, { pos: 12 }), uso(2, 4, 20, { ativ: 20 }), uso(2, 5, 2, { pos: 2 }), uso(3, 1, 30, { pos: 30 })]);
  const r = Adesao.resumoPeriodo(c, 15);
  assert.deepEqual([r.ini, r.ate, r.dias], ['2026-10-05', '2026-10-19', 15]);
  assert.equal(r.total, 34);                                   // 12 + 20 + 2; os 30 min de hoje ficam de fora
  assert.equal(r.diasEstudados, 2);                            // o dia de 2 min não chega a 3 min (dia estudado)
  assert.ok(Math.abs(r.mediaGeral - 34 / 15) < 1e-9);
  assert.equal(r.mediaEstudados, 16);
  assert.deepEqual(r.melhor, { k: '2026-10-16', m: 20 });
  assert.equal(r.metaDia, 10);
  // a medição começou depois: a janela encurta
  const tarde = compute({ now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [], usage: [uso(2, 4, 20, { ativ: 20 })] }, { coletaDesde: '2026-10-14' });
  const t = Adesao.resumoPeriodo(tarde, 15);
  assert.deepEqual([t.ini, t.dias, t.total], ['2026-10-14', 6, 20]);
  // a medição começa hoje: nenhum dia fechado
  const hoje = compute({ now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [], usage: [uso(3, 1, 9, { pos: 9 })] }, { coletaDesde: '2026-10-20' });
  const h = Adesao.resumoPeriodo(hoje, 15);
  assert.deepEqual([h.dias, h.total, h.mediaGeral, h.mediaEstudados, h.melhor], [0, 0, 0, 0, null]);
  // a meta do dia que o aluno escolheu aparece no resumo
  assert.equal(Adesao.resumoPeriodo(compute({ now: NOW, student: {}, challenge: {}, posts: [], activities: [], attendance: [], usage: [], metas: { diaMin: 20 } }, CFG), 15).metaDia, 20);
});

ok('apresentação: metas sugeridas = total da semana e do mês (app + aulas), um pouquinho abaixo', () => {
  const m = Adesao.metasSugeridas;
  // o exemplo do professor: 10 min por dia e 2 aulas de 1 h por semana → 3 h 10 → meta de 3 h
  let c = m(10, 2, 60);
  assert.deepEqual([c.appSem, c.aulasSemMin, c.totSem, c.sugSem], [70, 120, 190, 180]);
  assert.deepEqual([c.aulasMesN, c.appMes, c.aulasMesMin, c.totMes, c.sugMes], [9, 300, 540, 840, 780]);   // mês: 14 h → 13 h
  // sem aulas: 10 min por dia = 70 min na semana → 1 h
  c = m(10, 0, 60);
  assert.deepEqual([c.totSem, c.sugSem, c.totMes, c.sugMes], [70, 60, 300, 240]);
  // 5 min por dia, sem aulas: 35 min → 30 min (nunca menos que meia hora); mês 150 → 2 h
  c = m(5, 0, 60);
  assert.deepEqual([c.sugSem, c.sugMes], [30, 120]);
  // duração diferente e uma aula só
  c = m(15, 1, 90);
  assert.deepEqual([c.totSem, c.sugSem, c.aulasMesN, c.totMes, c.sugMes], [195, 180, 4, 810, 720]);
  // sempre abaixo do total, em múltiplos de 30 (semana) e de 60 (mês)
  for (let dia = 5; dia <= 60; dia += 5) for (let a = 0; a <= 4; a++) {
    c = m(dia, a, 60);
    assert.ok(c.sugSem <= c.totSem && c.sugSem % 30 === 0 && c.sugMes <= c.totMes && c.sugMes % 60 === 0, `${dia} min, ${a} aulas`);
  }
  // limites das metas do Perfil (semana até 120 h, mês até 500 h, mínimo de 0,5 h) e duração/valores inválidos
  assert.equal(m(600, 7, 600).sugSem, 7200); assert.equal(m(600, 7, 600).sugMes, 30000);
  assert.deepEqual([m(1, 0, 60).sugSem, m(1, 0, 60).sugMes], [30, 60]);
  assert.equal(m(10, 2, 0).totSem, 190); assert.equal(m(10, 2, 'x').totSem, 190);                       // sem duração, vale 60 min
  assert.equal(m(0, 0, 60).dia, 1); assert.equal(m(10, -3, 60).aulasSemMin, 0);
});

// ── Nota ao vivo: não espera a semana fechar, sobe com o que o aluno faz e desce quando o dia vira ──────────────────
// uso em dia calendário qualquer (os helpers acima são presos às semanas de 28/09).
const usoEm = (date, min, extra = {}) => ({
  date,
  secs: {
    total: min * 60, posaula: (extra.pos || 0) * 60, atividade: (extra.ativ || 0) * 60, desafio: (extra.des || 0) * 60,
    vocab: Math.max(0, min - (extra.pos || 0) - (extra.ativ || 0) - (extra.des || 0) - (extra.outros || 0)) * 60,
    outros: (extra.outros || 0) * 60,
  },
  items: extra.items || {}, itemOpens: {}, opens: 1,
});
const keyOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ateAgora = (usage, agora) => usage.filter(u => u.date <= keyOf(agora));          // só o que já aconteceu até "agora"

// O caso real do João Tondato (14/11/2026, sábado): cadastrado na sexta 06/11, 1ª aula na quarta 11/11 (aulas qua e sex),
// estudou nos 4 dias. Antes da correção a nota dele era 0: a semana de 02/11, anterior à 1ª aula, entrava como "sem estudo".
const joaoUso = [
  usoEm('2026-11-11', 16), usoEm('2026-11-12', 19, { pos: 18, items: { pos_p1: 18 * 60 } }), usoEm('2026-11-13', 11), usoEm('2026-11-14', 15),
];
const joao = agora => ({
  now: agora, student: { createdAt: new Date(2026, 10, 6, 17, 17), aulaDuracao: 60 },
  usage: ateAgora(joaoUso, agora),
  posts: [{ id: 'p1', title: 'Pós 11/11', classDate: new Date(2026, 10, 11) }, { id: 'p2', title: 'Pós 13/11', classDate: new Date(2026, 10, 13) }],
  activities: [],
  attendance: [{ key: '2026-11-11', present: true }, { key: '2026-11-13', present: true }],
  challenge: { enabled: true, weeks: ['2026-11-02', '2026-11-09'], completed: ['2026-11-09-part-2'] },
});
const CFG_N = { coletaDesde: '2026-10-21' };

ok('aluno novo (caso João): a medição começa na 1ª aula, não no cadastro, e a nota não fica em 0', () => {
  const c = compute(joao(new Date(2026, 10, 14, 12, 1)), CFG_N);
  assert.equal(c.status, 'ok');
  assert.equal(c.measureFrom, '2026-11-11');                          // cadastro 06/11; 1ª aula (e 1º uso) 11/11
  assert.equal(c.used.length, 0);                                     // nenhuma semana fechada: a nota vem só da semana de hoje
  assert.ok(c.weeks.slice(0, 3).every(w => !w.hasTime && !w.valid));  // 02/11 e antes: dias de espera, não "dias sem estudar"
  assert.deepEqual(c.weeks[2].des, [0, 0]);                           // o Desafio de 02/11 não conta contra ele
  assert.equal(c.cur.nDias, 4); assert.equal(c.cur.ativos, 4);       // qua, qui, sex e sáb (hoje já estudou)
  assert.equal(c.cur.parts.C, 1);                                     // 4 dias de 4 medidos
  assert.equal(c.cur.parts.Aula, 1);
  assert.equal(c.cur.parts.Pos, 0.5);                                 // leu o pós-aula de 11/11 (18 min) e ainda não abriu o de 13/11
  // A parte do Desafio (1 de 2) é da semana em andamento: só conta quando a semana fechar. Sem ela: (25 + 20·.5 + 20) / 65.
  assert.equal(c.cur.parts.Des, null);                                // e os pilares da tela são os que deram a nota
  assert.equal(c.index, 85);
  assert.equal(c.band.k, 'alta');
  assert.equal(c.avgDays, 7);
  assert.deepEqual([c.desFeitas, c.desDisp], [1, 2]);
  // telas: sem "dias em branco" inventados (segunda e terça eram antes de ele começar) e sem texto de "coletando"
  const h = Adesao.pageHtml(c, { firstName: 'João' });
  assert.match(h, /<b>Minha nota<\/b><small>Adesão <em style="color:#15935f">85<\/em> · Alta<\/small>/);
  assert.ok(!h.includes('Dias em branco') && !h.includes('Estamos conhecendo o seu ritmo'));
  assert.equal(Adesao.assistantSummary(c).indice, 85);
});

ok('nota só aparece com 3 dias medidos (um dia só não decide tudo) e depois anda sozinha', () => {
  const quinta = compute(joao(new Date(2026, 10, 12, 12, 0)), CFG_N);       // 11/11 fechado + hoje (12/11) já estudado = 2 dias
  assert.equal(quinta.status, 'coletando');
  assert.equal(quinta.index, null);
  assert.equal(quinta.firstNota, '2026-11-14');                             // 11, 12 e 13
  const sexta = compute(joao(new Date(2026, 10, 13, 12, 0)), CFG_N);        // 11 e 12 fechados + hoje estudado = 3 dias
  assert.equal(sexta.status, 'ok');
  assert.ok(sexta.index >= 85);
  assert.match(Adesao.pageHtml(quinta, {}), /<b>Minha nota<\/b><small>Coletando · a 1ª nota aparece em 14\/11<\/small>/);
  assert.match(Adesao.pageHtml(quinta, {}), /A nota aparece depois de 3 dias medidos, a partir de 14\/11\. Daí em diante ela se atualiza na hora/);
});

ok('cadastrado e sem nenhum sinal: 7 dias de carência; depois, quem some leva nota baixa (e não some da lista)', () => {
  const sem = agora => ({ now: agora, student: { createdAt: new Date(2026, 10, 6, 17, 0) }, usage: [], posts: [], activities: [], attendance: [], challenge: { enabled: false } });
  const a = compute(sem(new Date(2026, 10, 14, 12, 0)), CFG_N);
  assert.equal(a.measureFrom, '2026-11-13');                               // cadastro + 7 dias
  assert.equal(a.status, 'coletando');
  const b = compute(sem(new Date(2026, 10, 17, 12, 0)), CFG_N);            // 13, 14, 15 e 16 sem nenhum uso
  assert.equal(b.status, 'ok');
  assert.equal(b.band.k, 'baixa');
  assert.equal(b.index, 17);                                                // semana de 09/11: 0; a de hoje (só a segunda em branco, ainda compensável): 71 · 6/7 de peso
  const c2 = compute(sem(new Date(2026, 10, 22, 12, 0)), CFG_N);            // sábado seguinte, ainda sem nenhum uso: a conta fica exata e a nota some
  assert.ok(c2.index < b.index && c2.index <= 5);
});

ok('constância é proporcional aos dias medidos: 3 dias de 3 medidos bate a meta, 1 de 3 não', () => {
  const agora = new Date(2026, 10, 14, 9, 0);                              // sábado de manhã; começou na quarta
  const base = usage => ({ now: agora, student: { createdAt: new Date(2026, 10, 2) }, usage, posts: [{ id: 'p1', classDate: new Date(2026, 10, 11) }], activities: [], attendance: [], challenge: { enabled: false } });
  const todos = compute(base([usoEm('2026-11-11', 10), usoEm('2026-11-12', 10), usoEm('2026-11-13', 10)]), CFG_N);
  assert.equal(todos.cur.nDias, 3);                                         // hoje (sáb) ainda sem estudo: não entra
  assert.equal(todos.cur.parts.C, 1);                                       // meta de 5 em 7 dias → 2,14 em 3 dias
  const um = compute(base([usoEm('2026-11-12', 10)]), CFG_N);
  // 1 dia de 3 medidos: ritmo = 1 / (5·3/7) = 0,47, com peso 6/7 (já passou 6 dos 7 dias da semana); dá para compensar com os
  // 2 dias que restam (amanhã e hoje): (1 + 2) / (5·5/7) = 0,84, com peso 1/7. Total 0,52, bem abaixo do 1 de quem estudou os 3.
  assert.ok(Math.abs(um.cur.parts.C - (1 / (5 * 3 / 7) * 6 / 7 + 3 / (5 * 5 / 7) / 7)) < 1e-9);
  assert.ok(um.cur.parts.C < 0.55);
});

// Fechadas as semanas de 28/09 a 12/10 com 5 dias de estudo por semana (constância cheia).
const semanasCheias = () => { const u = []; for (let s = 0; s < 3; s++) for (let d = 0; d < 5; d++) u.push(uso(s, d, 15)); return u; };

ok('hoje ainda está aberto: o que ficou por fazer só pesa quando o dia vira (atividade de hoje)', () => {
  const terca = new Date(2026, 9, 20, 12, 0), quarta = new Date(2026, 9, 21, 0, 30);
  const entrada = (agora, feitos) => ({
    now: agora, student: {}, challenge: { enabled: false }, posts: [], attendance: [],
    usage: [...semanasCheias(), uso(3, 0, 15), uso(3, 1, 3, { ativ: 3, items: feitos ? { act_a1: 180 } : {} })],
    activities: [ativ('a1', 3, 1, 10, feitos)],                              // enviada hoje (terça), 10 exercícios
  });
  const semFazer = compute(entrada(terca, 0), CFG);
  assert.equal(semFazer.index, 100);                                         // atividade de hoje, nada feito: ainda não venceu
  assert.equal(semFazer.cur.parts.At, null);
  const metade = compute(entrada(terca, 4), CFG);
  // 4 de 10, no tempo certo: com ela a semana daria 70 (25·1 + 25·.4), sem ela 100. Vale o maior, e a tela mostra o conjunto que deu a nota.
  assert.equal(metade.cur.parts.At, null);
  assert.equal(metade.cur.total, 100);
  assert.equal(metade.index, 100);
  // virou o dia (quarta 00:30) com 4 de 10 feitos: a atividade venceu. Semana de hoje: (25·1 + 25·.4) / 50 = 70
  const virou = compute(entrada(quarta, 4), CFG);
  assert.equal(virou.cur.parts.At, 0.4);
  assert.equal(virou.cur.total, 70);
  assert.equal(virou.index, 94);                                             // (100·33 + 70·9) / 42 com pesos [4, 11, 18, 9] / 7
  assert.ok(virou.index < metade.index);
});

ok('virou o dia sem estudar: a nota desce (pouco no começo da semana); durante o dia, estudar a mantém ou sobe', () => {
  const base = agora => ({ now: agora, student: {}, challenge: { enabled: false }, posts: [], activities: [], attendance: [], usage: [...semanasCheias(), uso(3, 0, 15)] });
  const terca = compute(base(new Date(2026, 9, 20, 12, 0)), CFG);           // segunda estudada, hoje ainda não: dia aberto
  assert.equal(terca.cur.parts.C, 1);
  assert.equal(terca.index, 100);
  const quarta = compute(base(new Date(2026, 9, 21, 0, 30)), CFG);          // terça fechou em branco: 1 dia de 2 medidos
  // ritmo 1 / (5·2/7) = 0,7 com peso 3/7; chance de compensar (1 + 5) / 5 → 1, com peso 4/7: 0,87
  assert.ok(Math.abs(quarta.cur.parts.C - (0.7 * 3 / 7 + 4 / 7)) < 1e-9);
  assert.equal(quarta.cur.total, 87);
  assert.equal(quarta.index, 97);
  assert.ok(quarta.index < terca.index);
  // estudando na terça à tarde (3 min bastam para o dia contar), a nota volta
  const tardeEstudou = compute({ ...base(new Date(2026, 9, 20, 17, 0)), usage: [...semanasCheias(), uso(3, 0, 15), uso(3, 1, 3)] }, CFG);
  assert.equal(tardeEstudou.index, 100);
});

ok('um dia de descanso no começo da semana não pune quem ainda bate a meta de 5 dias', () => {
  const base = (agora, dias) => ({ now: agora, student: {}, challenge: { enabled: false }, posts: [], activities: [], attendance: [], usage: [...semanasCheias(), ...dias.map(d => uso(3, d, 15))] });
  // terça 00:30, segunda em branco: nada de tombo, vale 5/7 (a semana ainda tem 6 dias para fechar os 5)
  const cedo = compute(base(new Date(2026, 9, 20, 0, 30), []), CFG);
  assert.ok(Math.abs(cedo.cur.parts.C - 5 / 7) < 1e-9);
  // domingo à noite, com terça a sábado estudados (5 dias): meta batida, a segunda de descanso não pesa
  const fim = compute(base(new Date(2026, 9, 25, 23, 30), [1, 2, 3, 4, 5]), CFG);
  assert.equal(fim.cur.parts.C, 1);
  assert.equal(fim.index, 100);
  // mas quem de fato some perde: segunda a quinta em branco (sexta 00:30), a conta já é quase só o ritmo real
  const sumiu = compute(base(new Date(2026, 9, 23, 0, 30), []), CFG);       // e = 5; ritmo 0; chance (0 + 2 + 1) / 5
  assert.ok(Math.abs(sumiu.cur.parts.C - 0.6 * 2 / 7) < 1e-9);
  assert.ok(sumiu.cur.parts.C < cedo.cur.parts.C);
});

ok('pós-aula de hoje lido pela metade: a nota nunca cai por isso; ao virar o dia ele passa a valer', () => {
  const entrada = (agora, min) => ({
    now: agora, student: {}, challenge: { enabled: false }, activities: [], attendance: [],
    posts: [post('pT', 3, 1)],                                               // pós-aula de hoje (terça 20/10)
    usage: [...semanasCheias(), uso(3, 1, min, { pos: min, items: min ? { pos_pT: min * 60 } : {} })],   // segunda 19/10 sem estudo
  });
  const terca = new Date(2026, 9, 20, 12, 0);
  const totais = [0, 1, 3, 5, 8].map(min => compute(entrada(terca, min), CFG));
  const t = totais.map(c => c.cur.total);
  // 0 e 1 min: o dia de hoje não conta (menos de 3 min) e o pós-aula de hoje ainda não venceu: fica a constância compensável (71);
  // 3 min: hoje vira dia estudado (constância 91); 5 min: o pós-aula também fecha 100% (95)
  assert.deepEqual(t, [71, 71, 91, 95, 95]);
  for (let i = 1; i < t.length; i++) assert.ok(t[i] >= t[i - 1], `nota caiu: ${t.join(', ')}`);
  const idx = totais.map(c => c.index);
  for (let i = 1; i < idx.length; i++) assert.ok(idx[i] >= idx[i - 1], `índice caiu: ${idx.join(', ')}`);
  assert.ok(idx[4] > idx[0]);
  // quarta 00:30 com 3 min lidos: o pós-aula venceu (3 de 5 min = 60%) e a nota perde o benefício da dúvida: 91 → 75
  const quarta = compute(entrada(new Date(2026, 9, 21, 0, 30), 3), CFG);
  assert.equal(quarta.cur.total, 75);
  assert.ok(quarta.cur.total < t[2]);
});

ok('Desafio da semana em andamento não derruba a nota; semana fechada sem fazer, sim', () => {
  const sem = [0, 1, 2, 3].map(s => dia(s, 0));
  const feito = [`${dia(0, 0)}-part-1`, `${dia(0, 0)}-part-2`, `${dia(1, 0)}-part-1`, `${dia(1, 0)}-part-2`, `${dia(2, 0)}-part-1`, `${dia(2, 0)}-part-2`];
  const entrada = (agora, extra) => ({ now: agora, student: {}, posts: [], activities: [], attendance: [], challenge: { enabled: true, weeks: sem, completed: feito },
    usage: [...semanasCheias(), ...extra] });
  const terca = compute(entrada(new Date(2026, 9, 20, 12, 0), [uso(3, 0, 15), uso(3, 1, 15)]), CFG);
  assert.equal(terca.cur.parts.Des, null);                                   // semana de 19/10: 2 partes disponíveis, 0 feitas, ainda corre
  assert.equal(terca.index, 100);
  assert.deepEqual([terca.desFeitas, terca.desDisp], [6, 6]);               // só as 3 semanas fechadas entram na contagem
  // segunda 26/10 00:30: a semana de 19/10 fechou (5 dias estudados, Desafio 0 de 2) → (25 + 0) / 35 = 71
  const fechou = compute(entrada(new Date(2026, 9, 26, 0, 30), [0, 1, 2, 3, 4].map(d => uso(3, d, 15))), CFG);
  assert.equal(fechou.used[2].total, 71);
  assert.equal(fechou.index, 85);                                            // (100·6 + 100·13 + 71·20) / 39
});

ok('pesos escorregam: virar a semana quase não muda a nota (sem salto na segunda-feira)', () => {
  // 28/09: 5 dias (100) · 05/10: 2 dias (40) · 12/10: 4 dias (80) · 19/10: segunda a sexta (100)
  const usage = [];
  [[0, [0, 1, 2, 3, 4]], [1, [0, 1]], [2, [0, 1, 2, 3]], [3, [0, 1, 2, 3, 4]]].forEach(([s, ds]) => ds.forEach(d => usage.push(uso(s, d, 15))));
  const base = agora => ({ now: agora, student: {}, challenge: { enabled: false }, posts: [], activities: [], attendance: [], usage });
  const domingo = compute(base(new Date(2026, 9, 25, 23, 30)), CFG);         // fr = 7/7: pesos [0, 1, 2, 3] / 6
  assert.deepEqual(domingo.weeks.map(w => w.total), [100, 40, 80, 100]);
  assert.equal(domingo.index, Math.round((40 * 1 + 80 * 2 + 100 * 3) / 6));  // 83
  const segunda = compute(base(new Date(2026, 9, 26, 0, 30)), CFG);          // semanas deslizam; fr = 1/7: [6, 13, 20] / 7
  assert.equal(segunda.index, Math.round((40 * 6 + 80 * 13 + 100 * 20) / 39));   // 84
  assert.ok(Math.abs(segunda.index - domingo.index) <= 2);
});

// Horas de estudo: aluno com aula presencial (aulaDuracao) e online (aulaDuracaoOnline). A aula online é a que o
// pós-aula marca com o link da gravação (`gravacao`); sem o campo novo no cadastro, toda pós-aula conta aulaDuracao.
const aulasMistas = student => {
  const posts = [
    { ...post('presencial', 0, 1), gravacao: false },   // 29/09
    { ...post('online-1', 1, 1), gravacao: true },      // 06/10
    { ...post('online-2', 2, 1), gravacao: true },      // 13/10
  ];
  return { now: NOW, student, usage: [uso(0, 1, 10)], posts, activities: [], attendance: [], challenge: { enabled: false } };
};
ok('horas: com aulaDuracaoOnline, a aula com gravação conta 1 h e a sem gravação (presencial) conta 2 h', () => {
  const h = compute(aulasMistas({ aulaDuracao: 120, aulaDuracaoOnline: 60 }), CFG).hours;
  assert.equal(h.aulas.n, 3);
  assert.equal(h.aulas.min, 120 + 60 + 60);
  assert.equal(h.aulas.nOn, 2);
  assert.equal(h.aulas.nPres, 1);
  assert.equal(h.aulas.mixed, true);
  assert.equal(h.total, 240 + h.app.total);
});
ok('horas: sem aulaDuracaoOnline toda pós-aula conta a duração do cadastro, com ou sem gravação (como sempre foi)', () => {
  const h = compute(aulasMistas({ aulaDuracao: 120 }), CFG).hours;
  assert.equal(h.aulas.min, 3 * 120);
  assert.equal(h.aulas.mixed, false);
  assert.equal(compute(aulasMistas({}), CFG).hours.aulas.min, 3 * 60);   // cadastro vazio: 60 min
});
ok('horas: o gráfico de Evolução usa a mesma duração de cada aula (1 h online, 2 h presencial)', () => {
  const c = compute(aulasMistas({ aulaDuracao: 120, aulaDuracaoOnline: 60 }), CFG);
  const soma = c.evo.weeks.reduce((t, w) => t + w.v.aul, 0);
  assert.equal(soma, c.hours.aulas.min);
});
ok('horas: o cartão mostra "1 presencial × 2 h + 2 online × 1 h" quando as aulas são mistas', () => {
  const c = compute(aulasMistas({ aulaDuracao: 120, aulaDuracaoOnline: 60 }), CFG);
  assert.ok(Adesao.hoursHtml(c, {}).includes('1 presencial × 2 h + 2 online × 1 h'));
  const todas = compute({ ...aulasMistas({ aulaDuracao: 120 }) }, CFG);
  assert.ok(Adesao.hoursHtml(todas, {}).includes('3 aulas × 2 h'));
});
ok('temGravacao: só a seção "Gravação da aula" com link do YouTube vale; link solto no conteúdo não', () => {
  const t = Adesao.util.temGravacao;
  assert.equal(t('<h2>Gravação da aula</h2><a class="media-btn" href="https://youtu.be/XKOfOPm4V20">🎥 Assistir gravação</a>'), true);
  assert.equal(t('<h2>Gravacao da aula</h2><a href="https://www.youtube.com/watch?v=abc">x</a>'), true);
  assert.equal(t('<p>Veja esse vídeo: <a href="https://youtu.be/abc">clipe</a></p>'), false);
  assert.equal(t('<h2>Vocabulary</h2>'), false);
  assert.equal(t(undefined), false);
});

console.log(`\n${n} testes passaram`);
