/* ───────── Resumo anual (estilo "Wrapped"): a tela do aluno ─────────
 *
 * useResumoAnual   lê a liberação (schools/{escola}.resumo) e o resumo do aluno (students/{uid}/resumo/{ano})
 * ResumoBanner     o cartão do Início
 * ResumoApp        a história em stories (tela cheia) + quiz + a tela de compartilhar (resumo-share.jsx)
 *
 * O cálculo NÃO acontece aqui: o painel do professor (aba "Resumo anual", resumo-calc.js) calcula e grava o documento;
 * o app só mostra. Antes da data de liberação (`resumo.liberarEm`) o aluno não vê nada (o professor vê pelo modo espelho).
 * Nunca aparece o número de alunos nem dados de outros: o documento do aluno já vem sem isso.
 * Tudo aqui começa com Resumo/Rsm/RSM_ (os scripts .jsx dividem o mesmo escopo global do index.html).
 */
const RSM_SHARE_PADRAO = ['aulas', 'minutos', 'palavras', 'chunks', 'gramatica', 'erro', 'constancia', 'melhor', 'evolucao', 'clube', 'ranking', 'top1', 'fim'];
const RSM_CARTOES_PADRAO = ['a', 'b', 'c', 'd', 'e'];

const RSM_CAT = {   // emoji, "que mais ___", título, legenda do número (Top 1)
  fala:       { em: '💬', frase: 'falaram em aula',               tit: 'Talk time',               sub: 'do tempo de fala nas aulas' },
  acerto:     { em: '🎯', frase: 'acertaram exercícios',          tit: 'Exercícios certos',       sub: 'exercícios certos' },
  atividades: { em: '✅', frase: 'responderam exercícios',        tit: 'Exercícios respondidos',  sub: 'exercícios respondidos' },
  aulas:      { em: '🎓', frase: 'fizeram aulas',                 tit: 'Aulas feitas',            sub: 'aulas feitas' },
  presenca:   { em: '📅', frase: 'ficaram aulas seguidas sem faltar', tit: 'Aulas sem faltar', sub: 'aulas seguidas sem faltar' },
  constancia: { em: '🔥', frase: 'estudaram dias seguidos no app', tit: 'Dias seguidos no app', sub: 'dias seguidos estudando no app' },
  minutos:    { em: '⏱️', frase: 'estudaram no app',              tit: 'Tempo de estudo',         sub: 'de estudo no app' },
  desafio:    { em: '🏆', frase: 'pontuaram no Desafio',          tit: 'Desafio',                 sub: 'pontos no Desafio' },
  evolucao:   { em: '📈', frase: 'evoluíram desde que começaram', tit: 'Evolução',                sub: 'pontos de acerto a mais desde que você começou' },
};
const RSM_PERSONA = {   // emoji, nome (2 linhas), descrição, 3 traços
  fala:       ['💬', ['Clube dos', 'Conversadores'], 'Os Conversadores usam o inglês de verdade: arriscam, perguntam, contam histórias e não esperam a frase sair perfeita para falar. É falando que a fluência aparece.', ['Fala sem medo', 'Pergunta muito', 'Aula é seu forte']],
  acerto:     ['🎯', ['Clube dos', 'Detalhistas'], 'Os Detalhistas leem com calma, revisam antes de enviar e transformam cada correção em acerto na próxima. Capricho é a marca de vocês.', ['Olho clínico', 'Poucos erros', 'Revisa tudo']],
  atividades: ['✅', ['Clube do', 'Mão na Massa'], 'Quem é do Mão na Massa não deixa para depois: pratica entre uma aula e outra e chega na próxima com tudo fresco. Quem faz, aprende.', ['Faz tudo', 'Disciplina', 'Entrega sempre']],
  aulas:      ['🎓', ['Clube dos', 'Presentes'], 'Os Presentes aparecem. Semana cheia ou semana calma, a aula acontece, e é essa frequência que sustenta o progresso o ano inteiro.', ['Sempre presente', 'Pontual', 'Compromisso']],
  presenca:   ['📅', ['Clube dos', 'Sem Falta'], 'Quem é Sem Falta aparece aula após aula. Semana cheia ou semana calma, vocês estão lá, e é essa presença seguida que constrói a fluência.', ['Não falta', 'Compromisso', 'Sempre na aula']],
  constancia: ['🔥', ['Clube dos', 'Constantes'], 'Os Constantes sabem que um pouco todo dia vale mais que muito de vez em quando. Vocês fizeram o inglês virar rotina, e isso é raro.', ['Rotina de aço', 'Não some', 'Hábito feito']],
  minutos:    ['⏱️', ['Clube dos', 'Maratonistas'], 'Os Maratonistas vão muito além da aula: abrem o app, voltam no pós-aula, revisam vocabulário. O inglês faz parte do dia de vocês.', ['Sempre no app', 'Tempo bem usado', 'Ritmo forte']],
  desafio:    ['🏆', ['Clube dos', 'Competidores'], 'Os Competidores amam um desafio: encaram as perguntas novas toda semana e voltam para fazer melhor. A disputa é o combustível de vocês.', ['Espírito de jogo', 'Foco total', 'Não desiste']],
  evolucao:   ['📈', ['Clube dos', 'Foguetes'], 'Os Foguetes são quem mais cresceu: o inglês de hoje está bem à frente do inglês de quando começaram. Cada mês, um degrau a mais.', ['Evolução rápida', 'Aprende com o erro', 'Só sobe']],
  none:       ['🌱', ['Clube dos', 'Começos'], 'Todo inglês fluente começou como o seu: um passo de cada vez. Este ano foi o ponto de partida, e o próximo capítulo é todo seu.', ['Em construção', 'Tem potencial', '2027 é seu']],
};
const RSM_FW = [['hello', 8, 16, .22], ['went', 70, 13, .18], ['Luckily', 22, 18, .2], ['Staycation', 55, 15, .24], ['I’d like', 84, 12, .17], ['by the way', 38, 17, .19], ['Until', 10, 14, .18], ['Argue', 63, 19, .16], ['yesterday', 30, 13, .2], ['because', 78, 16, .17], ['How was…?', 48, 12, .19], ['Let’s go!', 15, 15, .22]];
const RSM_DIA = d => { const [a, m, dd] = String(d).split('-'); return dd + '/' + m; };
const rsmFmt = n => Number(n || 0).toLocaleString('pt-BR');
const rsmHms = seg => { const m = Math.round(seg / 60), h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; };
const rsmDlay = i => ({ '--d': `${i * 130}ms` });

/* ───────── visual "tabela periódica + átomo" (Science Highlights) ─────────
 * Cada slide ganha uma camada decorativa (grade, átomo bem suave, etiqueta de elemento no canto e uma fórmula curta no topo).
 * A abertura vira o elemento "En" e o Top 1 vira o "Elemento Nº 1". Aprovado pelo César em 14/11 (mockup cientifico-completo.html, ?tema=AC).
 * A camada vale para a história e para as imagens de compartilhar (RsmSlideItem usa a mesma). Classes novas: rsm-x-*. */
const RSM_SYM = { intro: 'En', aulas: 'Au', minutos: 'Mi', palavras: 'Pa', chunks: 'Ex', gramatica: 'Gr', erro: 'Er', constancia: 'Co', melhor: 'De', evolucao: 'Ev', clube: 'Cl', ranking: 'Rk', top1: 'T1', recado: 'Rc', quizintro: 'Qz', fim: 'Fi' };
const RSM_SYM_CAT = { fala: 'Tk', acerto: 'Ac', atividades: 'At', aulas: 'Au', presenca: 'Pr', constancia: 'Co', minutos: 'Mi', desafio: 'De', evolucao: 'Ev' };
// Fórmulas: brincadeira, mas só com ideias que a pesquisa sustenta. Nos slides que têm cartão de ciência a fórmula não aparece (colidia com o título).
const RSM_FORM = { intro: 'Prática + Feedback + Hábito = Inglês', aulas: 'Fala + Feedback = Fluência', minutos: 'Tempo × Foco = Resultado', palavras: 'Palavra + Revisão espaçada = Memória', chunks: 'Blocos prontos → fala natural', gramatica: 'Regra + Uso = Naturalidade', erro: 'Erro + Feedback = Aprendizado', constancia: 'Dia após dia > Maratona', melhor: 'Foco × Desafio = Pontos', evolucao: 'Acerto ≈ 85% → aprendizado ↑', clube: 'Você = a melhor versão de ontem', ranking: 'Dedicação → Top X%', top1: 'Treino + Coragem = Nº 1', recado: 'Professor + Aluno = Progresso', quizintro: 'Teste > Releitura', q1: 'Teste > Releitura', q2: 'Teste > Releitura', q3: 'Teste > Releitura', fim: 'Hipótese confirmada ✔' };
const rsmPad2 = n => String(n).padStart(2, '0');
const rsmDataResumo = d => d && d.crit && d.crit.ate ? RSM_DIA(d.crit.ate) + '/' + String(d.crit.ate).slice(0, 4) : '';
const rsmPrazoDesafio = d => `Dados${rsmDataResumo(d) ? ' até ' + rsmDataResumo(d) : ' até o cálculo'}. Temporada até 02/01/2027; a posição pode mudar.`;
const rsmEscuro = s => /^#?f{3}(f{3})?$/i.test(String(s.fg || '').replace('#', ''));
function RsmAtomo({ style, color, w }) {
  return <svg className="rsm-x-atom" style={{ width: w, height: w, ...style }} viewBox="-100 -100 200 200" aria-hidden="true">
    <g fill="none" stroke={color} strokeWidth="1.1"><ellipse rx="92" ry="33" /><ellipse rx="92" ry="33" transform="rotate(60)" /><ellipse rx="92" ry="33" transform="rotate(120)" /></g>
    <g fill={color}><circle r="8" /><circle cx="92" r="5.5" /><circle cx="92" r="5.5" transform="rotate(60) scale(-1,1)" /><circle cx="92" r="5.5" transform="rotate(120)" /></g></svg>;
}
function RsmCamada({ s, d, i }) {
  const dark = rsmEscuro(s), id = s.base || s.id, ink = dark ? '#fff' : '#0B1B16';
  const l0 = dark ? 'rgba(255,255,255,.04)' : 'rgba(11,27,22,.05)';
  const grade = `linear-gradient(${l0} 1px,transparent 1px),linear-gradient(90deg,${l0} 1px,transparent 1px)`;
  const cor = dark ? 'rgba(190,242,100,.13)' : 'rgba(6,78,59,.09)';
  const pontos = [[{ right: -150, top: 120 }, 380], [{ left: -160, bottom: 30 }, 360], [{ right: -130, bottom: 110 }, 340]];
  const [pos, w, cc] = id === 'intro' ? [{ left: -90, top: 150 }, 480] : id === 'top1' ? [{ left: -15, top: 100 }, 440, 'rgba(253,224,71,.2)'] : pontos[i % 3];
  return <div className="rsm-x-layer" aria-hidden="true"><div className="rsm-x-grid" style={{ backgroundImage: grade, backgroundSize: '45px 45px' }} />
    <RsmAtomo style={pos} w={w} color={cc || cor} />
    {RSM_SYM[id] ? <div className="rsm-x-tag" style={{ color: ink }}><i>{rsmPad2(i + 1)}</i><b>{RSM_SYM[id]}</b></div> : null}
    {RSM_FORM[id] && !rsmCiencia(id, d) ? <div className="rsm-x-form" style={{ color: ink }}>{RSM_FORM[id]}</div> : null}</div>;
}

/* ───────── o que cada conquista significa, por extenso (Top 1, ranking, clube e cartões de compartilhar) ─────────
 * Pedido do César (05/12/2026): são as telas que as pessoas mais vão compartilhar; cada uma diz o que foi, por que é difícil
 * e exatamente como foi contado (período e base de comparação). */
function rsmPeriodo(d) {
  const c = d.crit || {};
  return (c.estudoDesde ? 'de ' + RSM_DIA(c.estudoDesde) : 'desde outubro') + (c.ate ? ' até ' + RSM_DIA(c.ate) : ' até hoje');
}
function rsmFeito(m, d) {
  const f = d.fala || {}, at = d.atividades || {}, es = d.estudo || {}, ev = d.evolucao || {}, ds = d.desafio || {}, au = d.aulas || {};
  if (m === 'fala') return { fez: 'passou tempo falando em aula', voce: `${f.pct}% da conversa nas aulas foi sua`,
    dificil: 'Esse é um dos objetivos mais difíceis: falar em outro idioma exige coragem, raciocínio rápido e disposição para errar na frente de alguém.',
    como: `média do seu tempo de fala nas ${f.nAulas || au.total} aulas de 2026: ${f.pct}% da conversa foi sua.` };
  if (m === 'acerto') return { fez: 'acertou exercícios', voce: `${rsmFmt(at.certas)} exercícios certos`,
    dificil: 'Não é só fazer: é ler com atenção, revisar e aprender com cada correção, o ano inteiro.',
    como: `${rsmFmt(at.certas)} exercícios certos nas atividades corrigidas de 2026.` };
  if (m === 'atividades') return { fez: 'respondeu exercícios', voce: `${rsmFmt(at.respondidas)} exercícios respondidos`,
    dificil: 'Praticar fora da aula exige disciplina: é escolher estudar quando ninguém está olhando.',
    como: `${rsmFmt(at.respondidas)} exercícios respondidos nas atividades corrigidas de 2026.` };
  if (m === 'aulas') return { fez: 'fez aulas', voce: `${au.total} aulas`,
    dificil: 'Estar presente o ano todo, mesmo nas semanas corridas, é uma das coisas mais raras no aprendizado de um idioma.',
    como: `${au.total} aulas em 2026.` };
  if (m === 'presenca') { const p = d.presenca || {}; return { fez: 'ficou aulas seguidas sem faltar', voce: `${p.sequencia} aulas seguidas sem faltar`,
    dificil: 'Uma única falta zera a contagem: manter essa presença semana após semana é muito raro.',
    como: `sua maior sequência foi de ${p.sequencia} aulas seguidas sem faltar, pelo registro de presença das aulas${p.desde ? ' desde ' + RSM_DIA(p.desde) : ''}.` }; }
  if (m === 'constancia') return { fez: 'estudou dias seguidos no app', voce: `${es.maiorSequencia} dias seguidos`,
    dificil: 'Criar um hábito diário é muito difícil: bastava um dia parado para a contagem voltar ao zero.',
    como: `sua maior sequência foi de ${es.maiorSequencia} dias seguidos no app, ${rsmPeriodo(d)}.` };
  if (m === 'minutos') return { fez: 'passou tempo estudando no app', voce: `${rsmHms(es.minutos * 60)} no app`,
    dificil: 'Estudar por conta própria, sem ninguém cobrando, é um dos maiores sinais de dedicação que existem.',
    como: `${rsmHms(es.minutos * 60)} no app ${rsmPeriodo(d)}. Vale o tempo total: não importa quando cada um começou.` };
  if (m === 'desafio') return { fez: 'pontuou no Desafio semanal', voce: `${rsmFmt(ds.pontos)} pontos no Desafio`,
    dificil: 'O Desafio traz perguntas novas toda semana: ficar no topo pede foco do começo ao fim.',
    como: `${rsmFmt(ds.pontos)} pontos somados em ${ds.semanas} semanas de Desafio. ${rsmPrazoDesafio(d)}` };
  if (m === 'evolucao') return { fez: 'evoluiu desde que começou', voce: `+${ev.ganho} pontos de acerto`,
    dificil: 'Evoluir de verdade é difícil: significa voltar nos erros e melhorar mês após mês.',
    como: `seu acerto nas atividades subiu ${ev.ganho} pontos: de ${ev.de}% em ${ev.deMes} para ${ev.para}% em ${ev.paraMes}.` };
  return null;
}
// como a faixa ("entre os X%") foi calculada: nas categorias de volume vale a média por semana; no resto, o próprio número
function rsmComparacao(m, d) {
  const F = rsmFeito(m, d); if (!F) return '';
  if (m === 'acerto' || m === 'atividades' || m === 'aulas') return `Você: ${F.voce}. Comparamos a média por semana desde que cada aluno começou, para quem entrou depois ter a mesma chance.`;
  if (m === 'minutos') return `Você: ${F.voce}. Comparamos o tempo total no app ${rsmPeriodo(d)}, sem importar quando cada um começou.`;
  if (m === 'presenca') return `Você: ${F.voce}. Comparamos a maior sequência de aulas sem falta de cada aluno.`;
  if (m === 'constancia') return `Você: ${F.voce}. Comparamos a maior sequência de dias seguidos no app, ${rsmPeriodo(d)}.`;
  if (m === 'fala') return `Você: ${F.voce}. Comparamos a média do tempo de fala nas aulas de 2026.`;
  if (m === 'desafio') return `Você: ${F.voce}. Comparamos a soma dos pontos no Desafio em 2026.`;
  return `Você: ${F.voce}. Comparamos quanto o acerto de cada um subiu do primeiro ao último mês.`;
}
function rsmPorqueClube(d) {
  const m = d.principal && d.principal.id;
  if (!m || !RSM_CAT[m] || !rsmFeito(m, d)) return { texto: <>Todo mundo começa em algum ponto. O seu inglês está sendo construído agora, aula por aula.</>, como: '' };
  const F = rsmFeito(m, d), t1 = (d.top1 || []).indexOf(m) >= 0, emp = t1 && d.top1Valores && d.top1Valores[m] && d.top1Valores[m].empate;
  return t1 ? { texto: <>Você entrou neste clube porque, entre todos os alunos da Science English, <b>{emp ? 'está em 1º lugar entre quem mais' : 'foi quem mais'} {F.fez}</b>.</>, como: 'Como contamos: ' + F.como }
    : { texto: <>Você entrou neste clube porque está <b>entre os {d.principal.bucket}% da Science English</b> que mais {RSM_CAT[m].frase}.</>, como: rsmComparacao(m, d) };
}

// tempo no app só aparece quando é bom de mostrar (2 h ou mais, ou na metade de cima da escola): como o app só mede desde outubro,
// um número pequeno pareceria o ano inteiro e desanimaria
const rsmMostraTempo = d => !!(d.estudo && (d.estudo.minutos >= 120 || (d.posicao && d.posicao.minutos && d.posicao.minutos.bucket)));

/* ───────── cartões "🔬 Ciência": uma comparação com pesquisa, feita com os números do próprio aluno ─────────
 * Regras: só aparece quando o resultado é positivo para o aluno (nunca soa como "você está atrás"); sempre com a fonte na tela;
 * nenhum número sem fonte confirmada. Não grava nada: tudo sai do documento do resumo. O selo mostra o símbolo e o ANO do estudo
 * (como o "descoberto em" da tabela periódica). Fontes: Lally et al. 2010 (hábito: média de 66 dias, de 18 a 254, 96 pessoas, ações
 * simples, faltar um dia não atrapalhou); Wilson et al. 2019, Nature Communications (aprende-se mais rápido com ~85% de acertos, em
 * tarefas simples de certo/errado); Cepeda et al. 2006 (estudo espaçado, 317 experimentos); Butterfield & Metcalfe 2001
 * (hipercorreção, perguntas de conhecimentos gerais); Roediger & Karpicke 2006 (efeito do teste; reler aumentava a confiança, mas a
 * memória era pior). Para trocar um texto, mexa só aqui. */
function rsmCiencia(id, d) {
  if (!d) return null;
  if (id === 'constancia') {
    const n = d.estudo && d.estudo.maiorSequencia; if (!n || n < 14) return null;      // abaixo de ~20% do caminho soaria como "falta muito"
    return { tag: n >= 66 ? 'Hábito formado' : 'Hábito: quase lá', sym: 'Hb', year: 2010, col: '#BEF264', bar: Math.min(1, n / 66), barL: [n + ' dias seguidos', '66 dias'],
      body: n >= 66 ? <>Em média, um hábito leva <b>66 dias</b> para virar piloto automático. Você tem <b>{n} dias seguidos</b>: o inglês já faz parte da sua rotina.</> : <>Em média, um hábito leva <b>66 dias</b> para virar piloto automático. Você tem <b>{n} dias seguidos</b>: faltam, em média, só <b>{66 - n}</b>.</>,
      fine: 'Lally et al., 2010 · 96 pessoas · variou de 18 a 254 dias · faltar um dia não atrapalhou.' };
  }
  if (id === 'evolucao') {
    const p = d.evolucao && d.evolucao.para; if (p == null || p < 75) return null;
    const f = p >= 80 && p <= 90 ? 'bem no ponto ideal.' : p < 80 ? 'quase no ponto ideal.' : p <= 95 ? 'um pouco acima: dá para subir a dificuldade.' : 'acima do ponto ideal: hora de desafios maiores.';
    return { tag: 'O ponto ideal', sym: 'Pi', year: 2019, col: '#FDE047',
      body: <>Aprendemos mais rápido quando acertamos cerca de <b>85%</b> e erramos o resto. Você fechou em <b>{p}%</b>: {f}</>,
      fine: 'Wilson et al., Nature Communications, 2019 · vale para tarefas simples de certo ou errado.' };
  }
  if (id === 'palavras') {
    const t = d.palavras && d.palavras.top && d.palavras.top[0]; if (!t || t.n < 3) return null;
    return { tag: 'Repetição espaçada', sym: 'Es', year: 2006, col: '#67E8F9',
      body: <>“{t.en}” apareceu em <b>{t.n} aulas</b>. Rever em dias diferentes fixa mais do que estudar tudo de uma vez: cada volta é um reforço.</>,
      fine: 'Cepeda et al., 2006 · revisão de 317 experimentos.' };
  }
  if (id === 'erro') return d.erro ? { tag: 'Hipercorreção', sym: 'Hc', year: 2001, col: '#F9A8D4',
    body: <>Quanto mais <b>certeza</b> a gente tinha do erro, mais a correção gruda. Por isso errar e ser corrigido também é aprender.</>,
    fine: 'Butterfield & Metcalfe, 2001 · testado com perguntas de conhecimentos gerais.' } : null;
  if (id === 'quizintro') return d.quiz && d.quiz.length ? { tag: 'Efeito do teste', sym: 'Te', year: 2006, col: '#C4B5FD',
    body: <>Reler dá a sensação de aprender; <b>testar</b> dá o aprendizado de verdade. Depois de 1 semana, quem se testou lembrou bem mais do que quem releu.</>,
    fine: 'Roediger & Karpicke, 2006, Psychological Science · testes após 5 min, 2 dias e 1 semana.' } : null;
  return null;
}
function RsmCiencia({ id, d, light, delay }) {
  const c = rsmCiencia(id, d); if (!c) return null;
  return <div className={'rsm-sci rsm-rise' + (light ? ' rsm-lt' : '')} style={rsmDlay(delay || 6)}>
    <div className="rsm-sci-row"><div className="rsm-sbadge" style={{ '--c': c.col }}><i>{c.year}</i><b>{c.sym}</b></div>
      <div className="rsm-sci-tx"><div className="rsm-sg">🔬 {c.tag}</div><p>{c.body}</p></div></div>
    {c.bar != null ? <><div className="rsm-sbar"><i style={{ width: Math.round(c.bar * 100) + '%' }} /><u /></div><div className="rsm-sbl"><span>{c.barL[0]}</span><span>{c.barL[1]}</span></div></> : null}
    <small>{c.fine}</small></div>;
}

/* ───────── estilos (gerados do mockup aprovado; classes e animações com prefixo rsm-) ───────── */
const RSM_CSS = `
:root{--brand:#16A34A;--brand-dark:#064E3B;--lime:#BEF264;--ink:#0B1B16}
@keyframes rsm-scrIn{from{opacity:0;transform:scale(.985)}to{opacity:1;transform:none}}
@keyframes rsm-notifIn{from{opacity:0;transform:translateY(-30px) scale(.96)}to{opacity:1;transform:none}}
@keyframes rsm-pulse{50%{opacity:.25}}
@keyframes rsm-bn{50%{transform:translateY(-3px)}}
@keyframes rsm-bgIn{from{opacity:.0}to{opacity:1}}
.rsm-blob{position:absolute;border-radius:50%;animation:rsm-float 9s ease-in-out infinite}
@keyframes rsm-float{50%{transform:translate(14px,-18px) scale(1.06)}}
.rsm-k{font-size:12.5px;font-weight:900;letter-spacing:1.4px;text-transform:uppercase;opacity:.85;margin-bottom:10px}
.rsm-mega{font-size:88px;font-weight:900;line-height:.9;letter-spacing:-3px}
.rsm-mega span{font-size:46px;letter-spacing:-1px;display:block;margin-top:4px}
.rsm-big{font-size:84px;font-weight:900;line-height:.95;letter-spacing:-3px;white-space:nowrap}
.rsm-big small{font-size:34px;letter-spacing:-.5px;font-weight:900}
.rsm-big small.rsm-bsub{display:block;font-size:30px;line-height:1.15;margin-top:6px}
.rsm-fit{width:100%;flex:none}
.rsm-fit-in{display:flex;flex-direction:column;transform-origin:0 0}
.rsm-h{font-size:30px;font-weight:900;line-height:1.08;letter-spacing:-.6px}
.rsm-p{font-size:17px;font-weight:700;line-height:1.38;margin-top:12px;opacity:.92}
.rsm-rise{opacity:0;animation:rsm-rise .7s cubic-bezier(.2,.9,.3,1) var(--d,0ms) both}
@keyframes rsm-rise{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
.rsm-noanim .rsm-rise{animation:none;opacity:1}
.rsm-pop{opacity:0;animation:rsm-pop .6s cubic-bezier(.2,1.4,.4,1) var(--d,0ms) both}
@keyframes rsm-pop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}
.rsm-noanim .rsm-pop{animation:none;opacity:1}
.rsm-split{display:flex;height:34px;border-radius:12px;overflow:hidden;margin-top:18px;font-size:12.5px;font-weight:900}
.rsm-split div{display:flex;align-items:center;padding:0 12px;white-space:nowrap}
.rsm-split .rsm-a{background:rgba(255,255,255,.22);flex:1}
.rsm-split .rsm-b{background:#fff;color:#4C1D95;flex:none;width:0;animation:rsm-grow 1.2s .9s cubic-bezier(.2,.9,.3,1) forwards;overflow:hidden}
@keyframes rsm-grow{to{width:var(--w)}}
.rsm-legend{display:flex;justify-content:space-between;font-size:12px;font-weight:800;margin-top:7px;opacity:.9}
.rsm-rank{margin-top:16px;display:grid;gap:9px}
.rsm-rank .rsm-row{display:flex;align-items:center;gap:12px;background:rgba(20,53,42,.09);border-radius:16px;padding:10px 12px}
.rsm-rank .rsm-row:first-child{background:#14352A;color:#fff}
.rsm-rank .rsm-n{font-size:26px;font-weight:900;width:26px;text-align:center;opacity:.9}
.rsm-rank .rsm-w{flex:1;min-width:0}
.rsm-rank .rsm-w b{display:block;font-size:19px;font-weight:900;line-height:1.1}
.rsm-rank .rsm-w span{font-size:12.5px;font-weight:700;opacity:.75}
.rsm-rank .rsm-c{font-size:11.5px;font-weight:900;background:rgba(255,255,255,.35);border-radius:99px;padding:3px 8px;white-space:nowrap}
.rsm-rank .rsm-row:first-child .rsm-c{background:rgba(190,242,100,.25);color:#BEF264}
.rsm-say{width:34px;height:34px;border-radius:50%;background:#14352A;color:#BEF264;font-size:14px;flex:none}
.rsm-rank .rsm-row:first-child .rsm-say{background:#BEF264;color:#14352A}
.rsm-chips{display:flex;flex-wrap:wrap;gap:9px;margin-top:18px}
.rsm-chip{background:#fff;color:#06283D;border-radius:18px;padding:10px 14px;font-weight:900;font-size:19px;transform:rotate(var(--r,0deg));box-shadow:0 6px 0 rgba(6,40,61,.18)}
.rsm-chip small{display:block;font-size:11.5px;font-weight:800;opacity:.6;margin-top:1px}
.rsm-bars{margin-top:20px;display:grid;gap:13px}
.rsm-bars .rsm-b{display:grid;gap:5px}
.rsm-bars .rsm-b div{display:flex;justify-content:space-between;font-weight:900;font-size:15px}
.rsm-bars .rsm-b i{display:block;height:13px;border-radius:9px;background:rgba(60,35,0,.14);overflow:hidden}
.rsm-bars .rsm-b i s{display:block;height:100%;width:0;border-radius:9px;background:#3A2500;animation:rsm-grow 1.1s var(--d,0ms) cubic-bezier(.2,.9,.3,1) forwards;text-decoration:none}
.rsm-noanim .rsm-bars .rsm-b i s{animation:none;width:var(--w)}
.rsm-vs{margin-top:20px;display:grid;gap:10px}
.rsm-say-card{border-radius:20px;padding:14px 16px}
.rsm-say-card small{display:block;font-size:11.5px;font-weight:900;letter-spacing:1px;text-transform:uppercase;opacity:.85;margin-bottom:4px}
.rsm-say-card b{font-size:23px;font-weight:900;line-height:1.15}
.rsm-bad{background:rgba(244,63,94,.18);border:2px solid rgba(244,63,94,.55)}
.rsm-bad b{text-decoration:line-through;text-decoration-color:#FB7185;text-decoration-thickness:3px}
.rsm-good{background:rgba(34,197,94,.2);border:2px solid #4ADE80}
.rsm-arrow{text-align:center;font-size:26px;line-height:1;opacity:.8}
.rsm-vids{margin-top:16px;display:grid;gap:10px}
.rsm-vid{display:flex;gap:12px;align-items:center;background:rgba(255,255,255,.12);border-radius:16px;padding:9px}
.rsm-vid .rsm-th{flex:none;width:96px;height:58px;border-radius:11px;background:linear-gradient(135deg,#16A34A,#064E3B);display:flex;align-items:center;justify-content:center;position:relative}
.rsm-vid .rsm-th:after{content:"";border-left:15px solid #fff;border-top:9px solid transparent;border-bottom:9px solid transparent;margin-left:4px}
.rsm-vid .rsm-th.rsm-c2{background:linear-gradient(135deg,#F59E0B,#B45309)}
.rsm-vid .rsm-th.rsm-c3{background:linear-gradient(135deg,#EC4899,#9D174D)}
.rsm-vid b{display:block;font-size:15px;font-weight:900;line-height:1.15}
.rsm-vid span{font-size:12px;font-weight:700;opacity:.8}
.rsm-vid em{margin-left:auto;font-style:normal;font-weight:900;font-size:12px;background:rgba(255,255,255,.2);border-radius:99px;padding:3px 9px;white-space:nowrap}
.rsm-trio{display:flex;gap:9px;margin-top:14px}
.rsm-trio div{flex:1;background:rgba(255,255,255,.14);border-radius:16px;padding:11px 8px;text-align:center}
.rsm-trio b{display:block;font-size:30px;font-weight:900;line-height:1}
.rsm-trio span{font-size:11.5px;font-weight:800;opacity:.85;line-height:1.2;display:block;margin-top:3px}
.rsm-heat{display:grid;grid-template-rows:repeat(7,auto);grid-template-columns:repeat(var(--cols,17),minmax(0,1fr));grid-auto-flow:column;gap:3px;margin-top:18px}
.rsm-heat i{aspect-ratio:1;border-radius:4px;background:rgba(255,255,255,.1);opacity:0;animation:rsm-cell .35s var(--d) both}
.rsm-heat i.rsm-l1{background:#4ADE80;opacity:.5}
.rsm-heat i.rsm-l2{background:#86EFAC}
.rsm-heat i.rsm-l3{background:#BEF264;box-shadow:0 0 8px rgba(190,242,100,.8)}
@keyframes rsm-cell{from{opacity:0;transform:scale(.3)}to{opacity:1;transform:none}}
.rsm-noanim .rsm-heat i{animation:none;opacity:1}
.rsm-noanim .rsm-heat i.rsm-l1{opacity:.5}
.rsm-heat-m{display:flex;justify-content:space-between;font-size:10.5px;font-weight:800;opacity:.7;margin-top:6px;padding:0 2px}
.rsm-tiles{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:16px}
.rsm-tile{background:rgba(60,45,0,.12);border-radius:18px;padding:13px}
.rsm-tile b{display:block;font-size:31px;font-weight:900;line-height:1}
.rsm-tile span{font-size:12px;font-weight:800;opacity:.8}
.rsm-tile b span{font-size:inherit;font-weight:inherit;opacity:1}
.rsm-chart{margin-top:14px}
.rsm-chart svg{width:100%;height:auto;overflow:visible}
.rsm-chart .rsm-ln{fill:none;stroke:#BEF264;stroke-width:5;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;animation:rsm-draw 1.8s .5s ease forwards}
@keyframes rsm-draw{to{stroke-dashoffset:0}}
.rsm-noanim .rsm-chart .rsm-ln{animation:none;stroke-dashoffset:0}
.rsm-chart .rsm-dot{fill:#0F172A;stroke:#BEF264;stroke-width:4;opacity:0;animation:rsm-pop .4s var(--d) both}
.rsm-chart text{fill:#fff;font-weight:900;font-family:inherit}
.rsm-chart .rsm-v{font-size:15px}
.rsm-chart .rsm-m{font-size:12px;fill:#94A3B8;font-weight:800}
.rsm-club{margin-top:20px;background:rgba(255,255,255,.16);border:2px solid rgba(255,255,255,.4);border-radius:30px;padding:22px 20px;text-align:center;backdrop-filter:blur(6px)}
.rsm-club .rsm-em{font-size:76px;line-height:1;animation:rsm-wob 2.6s ease-in-out infinite}
@keyframes rsm-wob{50%{transform:rotate(-8deg) scale(1.06)}}
.rsm-club h2{font-size:27px;font-weight:900;margin-top:8px;line-height:1.05}
.rsm-club p{font-size:14.5px;font-weight:700;margin-top:8px;opacity:.95;line-height:1.35}
.rsm-club .rsm-tr{display:flex;gap:7px;justify-content:center;flex-wrap:wrap;margin-top:12px}
.rsm-club .rsm-tr span{background:#fff;color:#86198F;border-radius:99px;padding:5px 11px;font-size:12.5px;font-weight:900}
.rsm-msg{margin-top:18px;background:rgba(255,255,255,.1);border-radius:24px;padding:20px 18px;position:relative}
.rsm-msg:before{content:"“";position:absolute;top:-14px;left:14px;font-size:70px;color:#BEF264;font-weight:900;line-height:1}
.rsm-msg p{font-size:17.5px;font-weight:700;line-height:1.42}
.rsm-msg .rsm-who{display:flex;align-items:center;gap:10px;margin-top:14px}
.rsm-msg .rsm-av{width:40px;height:40px;border-radius:50%;background:#BEF264;color:#14532D;font-weight:900;display:flex;align-items:center;justify-content:center}
.rsm-msg .rsm-who b{display:block;font-size:14px}
.rsm-msg .rsm-who span{font-size:12px;opacity:.75;font-weight:700}
.rsm-play{display:flex;align-items:center;gap:12px;margin-top:14px;background:#fff;color:#14532D;border-radius:99px;padding:8px 14px 8px 8px;width:100%;text-align:left}
.rsm-play .rsm-pb{width:40px;height:40px;border-radius:50%;background:#16A34A;color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;flex:none}
.rsm-wave{flex:1;display:flex;align-items:center;gap:3px;height:28px}
.rsm-wave i{flex:1;background:#16A34A;border-radius:3px;opacity:.85;animation:rsm-w 1s ease-in-out infinite alternate}
@keyframes rsm-w{from{height:20%}to{height:100%}}
.rsm-play small{font-size:12px;font-weight:900}
.rsm-cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:#fff;color:#14352A;border-radius:99px;padding:14px 26px;font-size:16.5px;font-weight:900;box-shadow:0 6px 0 rgba(0,0,0,.18);margin-top:22px;font-family:inherit;border:0;cursor:pointer}
.rsm-cta:active{transform:translateY(3px);box-shadow:0 3px 0 rgba(0,0,0,.18)}
.rsm-cta.rsm-ghost{background:rgba(255,255,255,.2);color:#fff;box-shadow:none;padding:12px 20px;font-size:14.5px}
.rsm-qh{font-size:27px;font-weight:900;line-height:1.15;letter-spacing:-.4px}
.rsm-opts{display:grid;gap:10px;margin-top:20px}
.rsm-opt{display:flex;align-items:center;gap:12px;text-align:left;font-family:inherit;color:inherit;cursor:pointer;background:rgba(255,255,255,.14);border:2px solid rgba(255,255,255,.25);border-radius:18px;padding:13px 14px;font-size:17px;font-weight:800;line-height:1.2;transition:.2s}
.rsm-opt:not(:disabled):hover{background:rgba(255,255,255,.24)}
.rsm-opt b{flex:none;width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;font-size:14px}
.rsm-opt.rsm-ok{background:#16A34A;border-color:#BBF7D0}
.rsm-opt.rsm-ok b{background:#fff;color:#16A34A}
.rsm-opt.rsm-no{background:rgba(244,63,94,.35);border-color:#FDA4AF}
.rsm-opt.rsm-no b{background:#fff;color:#E11D48}
.rsm-opt.rsm-dim{opacity:.45}
.rsm-fb{margin-top:16px;border-radius:20px;padding:14px 16px;background:#fff;color:#0F172A;animation:rsm-rise .5s both}
.rsm-fb b{font-size:18px;font-weight:900;display:block}
.rsm-fb.rsm-miss b{color:#9A3412}
.rsm-fb.rsm-good b{color:#15803D}
.rsm-fb p{font-size:14px;font-weight:700;color:#475569;margin-top:3px;line-height:1.35}
.rsm-fb .rsm-cta{background:#14352A;color:#fff;margin-top:12px;padding:11px 20px;font-size:15px;box-shadow:none}
.rsm-share{margin-top:16px;border-radius:28px;padding:20px 18px 16px;background:linear-gradient(150deg,#052E22,#15803D 60%,#BEF264 160%);box-shadow:0 18px 40px rgba(0,0,0,.28);position:relative;overflow:hidden}
.rsm-share:before{content:"";position:absolute;right:-50px;top:-50px;width:160px;height:160px;border-radius:50%;background:rgba(190,242,100,.5)}
.rsm-share .rsm-t{position:relative;font-size:12px;font-weight:900;letter-spacing:1.2px;text-transform:uppercase;opacity:.85}
.rsm-share .rsm-y{position:relative;font-size:40px;font-weight:900;line-height:1;letter-spacing:-1.5px;margin:4px 0 12px}
.rsm-share .rsm-g{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.rsm-share .rsm-g div{background:rgba(255,255,255,.14);border-radius:14px;padding:10px 12px}
.rsm-share .rsm-g b{display:block;font-size:26px;font-weight:900;line-height:1}
.rsm-share .rsm-g span{font-size:11.5px;font-weight:800;opacity:.85}
.rsm-share .rsm-f{position:relative;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px;font-size:12.5px;font-weight:900}
.rsm-share .rsm-f span{background:#BEF264;color:#14352A;border-radius:99px;padding:4px 10px}
.rsm-acts{display:flex;gap:10px;margin-top:6px;flex-wrap:wrap}
.rsm-confetti{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1}
.rsm-confetti i{position:absolute;top:-20px;width:9px;height:14px;border-radius:2px;animation:rsm-fall linear forwards}
@keyframes rsm-fall{to{transform:translateY(900px) rotate(720deg)}}
.rsm-rk-pre{font-size:21px;font-weight:900;opacity:.92;margin-top:2px}
.rsm-rk-num{display:flex;align-items:flex-start;font-size:136px;font-weight:900;line-height:.98;letter-spacing:-6px;background:linear-gradient(180deg,#F7FEE7 0%,#BEF264 50%,#FDE047 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 8px 28px rgba(190,242,100,.3))}
.rsm-rk-num i{font-style:normal;font-size:72px;letter-spacing:-2px;margin:14px 0 0 4px}
.rsm-rk-row{display:flex;align-items:center;justify-content:space-between}
.rsm-rk-em{font-size:78px;line-height:1;padding-right:6px;opacity:0;animation:rsm-pop .6s cubic-bezier(.2,1.4,.4,1) var(--d,0ms) both,rsm-wob 2.6s 2.3s ease-in-out infinite}
.rsm-noanim .rsm-rk-em{animation:none;opacity:1}
.rsm-rk-line{font-size:26px;font-weight:900;line-height:1.12;letter-spacing:-.5px;margin-top:2px;opacity:0;animation:rsm-rise .7s cubic-bezier(.2,.9,.3,1) var(--d) both}
.rsm-dots{display:grid;grid-template-columns:repeat(12,1fr);gap:7px;margin-top:30px}
.rsm-dots i{aspect-ratio:1;border-radius:50%;background:rgba(255,255,255,.2);opacity:0;animation:rsm-cell .35s var(--d) both;position:relative}
.rsm-dots i.rsm-in{background:#BEF264}
.rsm-dots i.rsm-me{background:#fff;box-shadow:0 0 0 3px #F472B6,0 0 18px #F472B6;z-index:2}
.rsm-dots i.rsm-me:after{content:"você";position:absolute;top:-25px;left:50%;transform:translateX(-50%);font-size:11px;font-weight:900;font-style:normal;background:#F472B6;color:#fff;border-radius:8px;padding:1px 7px}
.rsm-noanim .rsm-dots i{animation:none;opacity:1}
.rsm-noanim .rsm-rk-line,.rsm-noanim .rsm-rk-num{animation:none;opacity:1}
.rsm-noanim .rsm-chart .rsm-dot{animation:none;opacity:1}
.rsm-noanim .rsm-split .rsm-b{animation:none;width:var(--w)}
.rsm-noanim .rsm-blob{animation:none}
.rsm-lg{display:flex;gap:13px;flex-wrap:wrap;font-size:11.5px;font-weight:800;margin-top:13px;opacity:.9}
.rsm-lg b{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:-1px}
.rsm-hls{display:grid;gap:7px;margin-top:16px}
.rsm-hls div{background:rgba(255,255,255,.1);border-radius:14px;padding:9px 12px;font-size:14px;font-weight:800;line-height:1.25}
.rsm-rt{width:100%;border-collapse:collapse;margin-top:6px;font-size:11.5px}
.rsm-rt td{padding:3px 4px;border-bottom:1px solid #1e2a44}
.rsm-rt td:nth-child(2),.rsm-rt td:nth-child(3){text-align:right;white-space:nowrap}
.rsm-rt tr.rsm-win td{background:rgba(190,242,100,.16);color:#BEF264;font-weight:800}
.rsm-in-wrap{display:flex;flex-direction:column;align-items:flex-start}
.rsm-in-yr{display:flex;font-size:112px;font-weight:900;line-height:.9;letter-spacing:-4px;margin-top:2px}
.rsm-in-yr span{display:inline-block;opacity:0;background:linear-gradient(110deg,#fff 0%,#fff 40%,#D9F99D 50%,#fff 60%,#fff 100%);background-size:320% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:rsm-dropIn .95s cubic-bezier(.2,.9,.3,1) var(--d) both,rsm-shineW 4.2s 2.4s ease-in-out infinite;filter:drop-shadow(0 8px 24px rgba(0,0,0,.25))}
@keyframes rsm-dropIn{0%{opacity:0;transform:translateY(-240px) rotate(-20deg) scale(.7)}55%{opacity:1;transform:translateY(18px) rotate(3deg) scale(1.05)}75%{transform:translateY(-9px) rotate(-1deg)}100%{opacity:1;transform:none}}
@keyframes rsm-shineW{0%{background-position:140% 0}55%,100%{background-position:-40% 0}}
.rsm-in-sub{position:relative;isolation:isolate;display:inline-block;font-size:46px;font-weight:900;letter-spacing:-1px;margin-top:6px}
.rsm-in-sub:after{content:"";position:absolute;left:-2px;right:-2px;bottom:3px;height:14px;border-radius:7px;background:#BEF264;opacity:.6;transform:scaleX(0);transform-origin:left;animation:rsm-hlGrow .8s 2s cubic-bezier(.2,.9,.3,1) forwards;z-index:-1}
@keyframes rsm-hlGrow{to{transform:scaleX(1)}}
.rsm-in-tap{margin-top:30px;font-size:12.5px;font-weight:900;letter-spacing:1.3px;text-transform:uppercase;opacity:0;animation:rsm-riseS .6s 3.2s both}
.rsm-in-tap span{display:inline-block;animation:rsm-nudge 1.3s 3.8s ease-in-out infinite}
@keyframes rsm-nudge{50%{transform:translateX(8px)}}
.rsm-fw{position:absolute;bottom:-50px;left:var(--x);white-space:nowrap;font-weight:900;color:#fff;opacity:0;animation:rsm-floatUp var(--t,14s) linear var(--dl,0s) infinite}
@keyframes rsm-floatUp{0%{transform:translateY(0);opacity:0}12%{opacity:var(--o,.18)}88%{opacity:var(--o,.18)}100%{transform:translateY(-900px);opacity:0}}
.rsm-sweep{position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.16) 50%,transparent 70%);background-size:260% 100%;animation:rsm-sweepL 5.5s ease-in-out infinite}
@keyframes rsm-sweepL{0%{background-position:150% 0}100%{background-position:-60% 0}}
.rsm-t1rays{position:absolute;left:-60%;right:-60%;top:-42%;height:164%;background:repeating-conic-gradient(from 0deg at 50% 50%,rgba(255,205,60,.19) 0 6deg,transparent 6deg 18deg);-webkit-mask-image:radial-gradient(circle at 50% 50%,#000 0,transparent 56%);mask-image:radial-gradient(circle at 50% 50%,#000 0,transparent 56%);animation:rsm-spinR 36s linear infinite}
@keyframes rsm-spinR{to{transform:rotate(360deg)}}
.rsm-t1glow{position:absolute;left:50%;top:39%;width:380px;height:380px;margin:-190px 0 0 -190px;border-radius:50%;background:radial-gradient(circle,rgba(255,215,90,.5),transparent 65%);animation:rsm-glowP 3.2s ease-in-out infinite}
@keyframes rsm-glowP{50%{opacity:.5;transform:scale(1.14)}}
.rsm-t1flash{position:absolute;left:50%;top:39%;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;border:5px solid #FFE08A;opacity:0;animation:rsm-ring 1s 1.55s ease-out both}
@keyframes rsm-ring{0%{opacity:.95;transform:scale(1)}100%{opacity:0;transform:scale(15)}}
.rsm-t1sp{position:absolute;font-size:22px;line-height:1;opacity:0;animation:rsm-twink 2.6s var(--d) ease-in-out infinite}
@keyframes rsm-twink{0%,100%{opacity:0;transform:scale(.4) rotate(0)}50%{opacity:1;transform:scale(1.2) rotate(24deg)}}
.rsm-t1w{display:flex;flex-direction:column;align-items:center;text-align:center;animation:rsm-shakeT .55s 1.55s both}
@keyframes rsm-shakeT{10%,50%,90%{transform:translate(-5px,2px)}30%,70%{transform:translate(5px,-2px)}100%{transform:none}}
.rsm-t1k{font-size:11.5px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;color:#FFE08A;line-height:1.4;opacity:0;animation:rsm-riseS .7s .2s both}
.rsm-t1crown{font-size:64px;line-height:1;margin-top:8px;opacity:0;animation:rsm-crownDrop 1.05s .7s cubic-bezier(.3,1.3,.5,1) both}
@keyframes rsm-crownDrop{0%{opacity:0;transform:translateY(-320px) rotate(-38deg) scale(.6)}60%{opacity:1;transform:translateY(10px) rotate(-3deg) scale(1.08)}100%{opacity:1;transform:translateY(0) rotate(-7deg)}}
.rsm-t1one{font-size:180px;font-weight:900;line-height:.86;letter-spacing:-8px;padding-right:10px;background:linear-gradient(110deg,#FFF6C8 0%,#FFD23F 30%,#fff 46%,#FFD23F 58%,#C58A0B 100%);background-size:270% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 6px 22px rgba(255,200,40,.5));opacity:0;animation:rsm-slam .85s 1.4s cubic-bezier(.2,.9,.3,1) both,rsm-shineG 3.4s 2.7s ease-in-out infinite}
.rsm-t1one i{font-style:normal;font-size:70px;letter-spacing:-2px;display:inline-block;vertical-align:top;margin:16px 0 0 4px}
@keyframes rsm-slam{0%{opacity:0;transform:scale(3.2)}55%{opacity:1;transform:scale(.9)}78%{transform:scale(1.07)}100%{opacity:1;transform:scale(1)}}
@keyframes rsm-shineG{0%{background-position:130% 0}60%,100%{background-position:-30% 0}}
.rsm-t1cat{font-size:25px;font-weight:900;letter-spacing:-.5px;margin-top:14px;line-height:1.1;opacity:0;animation:rsm-riseS .7s 2.3s cubic-bezier(.2,.9,.3,1) both}
.rsm-t1val{font-size:84px;font-weight:900;line-height:1;letter-spacing:-3px;color:#FFD23F;margin-top:6px;text-shadow:0 4px 26px rgba(255,200,40,.5);opacity:0;animation:rsm-popS .6s 2.6s cubic-bezier(.2,1.4,.4,1) both}
.rsm-t1sub{font-size:15px;font-weight:800;margin-top:2px;opacity:0;animation:rsm-fadeS .6s 3.2s both}
.rsm-t1more{font-size:13px;font-weight:700;margin-top:7px;color:#e9d9a8;opacity:0;animation:rsm-fadeS .6s 3.5s both}
.rsm-t1chips{margin-top:16px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center}
.rsm-t1chips em{font-style:normal;width:100%;font-size:10.5px;font-weight:900;letter-spacing:1.2px;text-transform:uppercase;color:#FFE08A;margin-bottom:1px;opacity:0;animation:rsm-fadeS .5s 3.7s both}
.rsm-t1chips span{border:1.5px solid rgba(255,210,63,.55);border-radius:99px;padding:4px 10px;color:#fff;font-size:12.5px;font-weight:900;opacity:0;animation:rsm-popS .5s var(--d) cubic-bezier(.2,1.4,.4,1) both}
.rsm-t1medal{font-size:80px;line-height:1;margin-top:28px;opacity:0;animation:rsm-medalIn .95s 4s cubic-bezier(.2,1.2,.4,1) both}
@keyframes rsm-riseS{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
@keyframes rsm-popS{from{opacity:0;transform:scale(.5)}to{opacity:1;transform:none}}
@keyframes rsm-fadeS{from{opacity:0}to{opacity:.95}}
@keyframes rsm-medalIn{0%{opacity:0;transform:scale(0) rotate(-220deg)}70%{opacity:1;transform:scale(1.2) rotate(12deg)}100%{opacity:1;transform:scale(1) rotate(0)}}
.rsm-noanim .rsm-in-wrap *,.rsm-noanim .rsm-t1w *{animation:none!important;opacity:1!important;transform:none!important}
.rsm-noanim .rsm-t1w{animation:none}
.rsm-noanim .rsm-in-sub:after{animation:none;transform:scaleX(1)}
.rsm-noanim *{animation-duration:0s!important}
.rsm-root{position:fixed;inset:0;z-index:10070;background:#000;display:flex;justify-content:center;font-family:"Nunito",ui-rounded,"Avenir Next Rounded","Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;color:#fff}
.rsm-phone{position:relative;width:100%;max-width:480px;height:100%;overflow:hidden;background:#000;touch-action:manipulation;user-select:none;-webkit-user-select:none}
.rsm-sbg{position:absolute;inset:0;animation:rsm-bgIn .5s ease both}
.rsm-deco{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.rsm-pbars{position:absolute;top:calc(env(safe-area-inset-top,0px) + 14px);left:12px;right:12px;display:flex;gap:3px;z-index:5}
.rsm-pbars i{flex:1;height:3.5px;border-radius:4px;background:rgba(255,255,255,.28);overflow:hidden;position:relative}
.rsm-pbars i b{position:absolute;inset:0;width:0;background:#fff;border-radius:4px}
.rsm-shead{position:absolute;top:calc(env(safe-area-inset-top,0px) + 26px);left:14px;right:10px;display:flex;justify-content:space-between;align-items:center;z-index:5;font-size:12.5px;font-weight:800;letter-spacing:.3px}
.rsm-shead .rsm-x{width:34px;height:34px;border-radius:50%;background:rgba(0,0,0,.22);font-size:15px;color:#fff;font-weight:800;border:0;cursor:pointer;font-family:inherit}
.rsm-slide{position:absolute;inset:0;padding:96px 24px 40px;display:flex;flex-direction:column;justify-content:center;z-index:2;overflow:hidden}
.rsm-slide.hasShare{padding-bottom:88px}
.rsm-hint{position:absolute;bottom:12px;left:0;right:0;text-align:center;font-size:11px;font-weight:800;letter-spacing:.4px;opacity:0;transition:.2s;z-index:6}
.rsm-phone.paused .rsm-hint{opacity:.85}
.rsm-phone.paused .rsm-pbars i b{background:rgba(255,255,255,.55)}
.rsm-shbtn{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 20px);transform:translateX(-50%);z-index:7;display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.2);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1.5px solid rgba(255,255,255,.45);border-radius:99px;padding:10px 20px;font-size:14px;font-weight:800;color:#fff;box-shadow:0 6px 18px rgba(0,0,0,.25);white-space:nowrap;cursor:pointer;font-family:inherit}
.rsm-shbtn:active{transform:translateX(-50%) scale(.96)}
.rsm-blob{position:absolute;border-radius:50%;animation:rsm-float 9s ease-in-out infinite}
@keyframes rsm-bgIn{from{opacity:0}to{opacity:1}}
.rsm-sound{width:34px;height:34px;border-radius:50%;background:#14352A;color:#BEF264;font-size:14px;flex:none;border:0;cursor:pointer}
.rsm-banner{display:flex;width:100%;height:46px;margin:0 0 14px auto;align-items:center;justify-content:center;position:relative;overflow:hidden;border:1px solid rgba(253,224,71,.55);border-radius:14px;cursor:pointer;background:linear-gradient(125deg,#063e33,#0d805c 60%,#a2cb4c);box-shadow:0 6px 18px rgba(6,78,59,.22);font-family:inherit}
.rsm-banner .rsm-yr{position:relative;z-index:2;font-size:20px;font-weight:600;line-height:1;letter-spacing:.4px;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.28)}
.rsm-banner .rsm-orbita{position:absolute;width:190px;height:27px;border:1.5px solid rgba(255,255,255,.48);border-radius:50%;transform:rotate(-17deg);animation:rsmOrbita 4s ease-in-out infinite alternate}
.rsm-banner .rsm-orbita::after{content:"";position:absolute;width:8px;height:8px;border-radius:50%;background:#fff5a0;box-shadow:0 0 10px #fff68c;right:12px;top:0}
.rsm-banner .rsm-brilho{position:absolute;inset:-50%;background:linear-gradient(105deg,transparent 38%,rgba(255,255,255,.4) 50%,transparent 62%);animation:rsmBrilho 3.8s ease-in-out infinite}
@keyframes rsmBrilho{0%,25%{transform:translateX(-55%) rotate(12deg)}75%,100%{transform:translateX(55%) rotate(12deg)}}
@keyframes rsmOrbita{from{transform:rotate(-17deg) scale(.96)}to{transform:rotate(14deg) scale(1.04)}}
@media (prefers-reduced-motion:reduce){.rsm-banner .rsm-brilho,.rsm-banner .rsm-orbita{animation:none}}

.rsm-banner .rsm-b1{width:150px;height:150px;right:-40px;top:-30px;background:rgba(190,242,100,.55)}
.rsm-banner .rsm-b2{width:90px;height:90px;right:30px;bottom:-34px;background:rgba(253,224,71,.7)}
.rsm-sci{margin-top:14px;background:rgba(0,0,0,.24);border:1px solid rgba(255,255,255,.3);border-radius:14px;padding:10px 13px 9px;color:#fff;text-align:left}
.rsm-sci.rsm-lt{background:rgba(255,255,255,.55);border-color:rgba(11,27,22,.28);color:#0B1B16}
.rsm-sci .rsm-sg{font:700 10px ui-monospace,"SF Mono",Menlo,Consolas,monospace;letter-spacing:.08em;text-transform:uppercase;opacity:.9}
.rsm-sci p{font-size:13.5px;font-weight:700;line-height:1.35;margin-top:4px}
.rsm-sci small{display:block;margin-top:6px;font-size:10.5px;line-height:1.3;opacity:.78;font-weight:600}
.rsm-sbar{height:10px;border-radius:99px;background:rgba(255,255,255,.22);margin:9px 0 3px;position:relative}
.rsm-sbar i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:linear-gradient(90deg,#4ADE80,#BEF264)}
.rsm-sbar u{position:absolute;right:0;top:-3px;bottom:-3px;width:3px;border-radius:2px;background:#FDE047}
.rsm-sbl{display:flex;justify-content:space-between;font:700 10.5px ui-monospace,"SF Mono",Menlo,Consolas,monospace;opacity:.88}
.rsm-x-layer{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden}
.rsm-x-grid{position:absolute;inset:0}
.rsm-x-atom{position:absolute;animation:rsm-x-spin 50s linear infinite}
@keyframes rsm-x-spin{to{transform:rotate(360deg)}}
.rsm-x-tag{position:absolute;top:58px;right:20px;width:46px;height:52px;border:2px solid currentColor;border-radius:9px;opacity:.92;background:color-mix(in srgb,currentColor 9%,transparent)}
.rsm-x-tag i{position:absolute;left:5px;top:3px;font:700 9px ui-monospace,"SF Mono",Menlo,Consolas,monospace;font-style:normal}
.rsm-x-tag b{position:absolute;left:0;right:0;bottom:6px;text-align:center;font-size:20px;font-weight:900}
.rsm-x-form{position:absolute;left:24px;top:56px;font:700 11px ui-monospace,"SF Mono",Menlo,Consolas,monospace;border:1px dashed currentColor;border-radius:8px;padding:4px 9px;opacity:.9;background:rgba(0,0,0,.14);max-width:290px}
.rsm-ac .rsm-k{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;letter-spacing:.06em;display:inline-block;align-self:flex-start;background:color-mix(in srgb,currentColor 10%,transparent);border:1px solid color-mix(in srgb,currentColor 38%,transparent);padding:4px 9px;border-radius:7px;text-transform:uppercase;font-size:11px}
.rsm-x-h1{font-size:31px;font-weight:900;line-height:1.08;margin-top:2px}
.rsm-x-el{position:relative;border:3px solid #BEF264;border-radius:16px;background:rgba(190,242,100,.1);width:206px;height:236px;margin:20px 0 18px;box-shadow:0 0 40px rgba(190,242,100,.25)}
.rsm-x-el .n{position:absolute;left:12px;top:10px;font:700 15px ui-monospace,"SF Mono",Menlo,Consolas,monospace;color:#BEF264;font-style:normal}
.rsm-x-el .m{position:absolute;right:12px;top:12px;font:700 11px ui-monospace,"SF Mono",Menlo,Consolas,monospace;opacity:.85;font-style:normal}
.rsm-x-el b{position:absolute;left:0;right:0;top:44px;text-align:center;font-size:104px;font-weight:900;line-height:1;letter-spacing:-.03em}
.rsm-x-el span{position:absolute;left:0;right:0;bottom:46px;text-align:center;font-size:19px;font-weight:800}
.rsm-x-el small{position:absolute;left:0;right:0;bottom:16px;text-align:center;font:400 11px ui-monospace,"SF Mono",Menlo,Consolas,monospace;opacity:.85}
.rsm-x-t1w{display:flex;flex-direction:column;align-items:center;text-align:center}
.rsm-x-gel{position:relative;margin:14px auto 12px;width:228px;height:262px;border:3px solid #FDE047;border-radius:18px;background:linear-gradient(160deg,rgba(253,224,71,.25),rgba(180,120,0,.18));box-shadow:0 0 60px rgba(253,224,71,.5),inset 0 0 30px rgba(253,224,71,.2)}
.rsm-x-gel .crown{position:absolute;left:50%;top:-30px;transform:translateX(-50%);font-size:46px}
.rsm-x-gel .n{position:absolute;left:14px;top:12px;font:700 17px ui-monospace,"SF Mono",Menlo,Consolas,monospace;color:#FDE047;font-style:normal}
.rsm-x-gel .m{position:absolute;right:14px;top:14px;font:700 11px ui-monospace,"SF Mono",Menlo,Consolas,monospace;color:#FDE68A;font-style:normal}
.rsm-x-gel b{position:absolute;left:0;right:0;top:40px;text-align:center;font-size:108px;font-weight:900;line-height:1;background:linear-gradient(180deg,#FFF7B0,#FACC15 55%,#B45309);-webkit-background-clip:text;background-clip:text;color:transparent}
.rsm-x-gel span{position:absolute;left:0;right:0;bottom:50px;text-align:center;font-size:21px;font-weight:900;color:#FEF3C7}
.rsm-x-gel small{position:absolute;left:0;right:0;bottom:16px;text-align:center;font:700 22px ui-monospace,"SF Mono",Menlo,Consolas,monospace;color:#FDE047}
.rsm-x-rib{display:inline-block;background:#FDE047;color:#422006;font-weight:900;font-size:12px;letter-spacing:.08em;padding:7px 14px;border-radius:999px;text-transform:uppercase}
.rsm-ac .rsm-tiles .rsm-tile,.rsm-ac .rsm-g>div{border:2px solid var(--tc,#BEF264)!important;background:color-mix(in srgb,var(--tc,#BEF264) 16%,transparent)!important;border-radius:13px;position:relative;padding-top:26px!important}
.rsm-ac.s-fim .rsm-g>div{padding-top:17px!important}
.rsm-ac.s-fim .rsm-g>div b{font-size:27px!important}
.rsm-ac .rsm-tiles .rsm-tile::before,.rsm-ac .rsm-g>div::before{position:absolute;left:10px;top:7px;font:700 10px ui-monospace,"SF Mono",Menlo,Consolas,monospace;color:var(--tc,#BEF264)}
.rsm-ac .rsm-tiles .rsm-tile::after,.rsm-ac .rsm-g>div::after{position:absolute;right:10px;top:5px;font:900 17px Nunito,sans-serif;color:var(--tc,#BEF264)}
.rsm-ac .rsm-tiles .rsm-tile:nth-child(1),.rsm-ac .rsm-g>div:nth-child(1){--tc:#BEF264}
.rsm-ac .rsm-tiles .rsm-tile:nth-child(2),.rsm-ac .rsm-g>div:nth-child(2){--tc:#FDE047}
.rsm-ac .rsm-tiles .rsm-tile:nth-child(3),.rsm-ac .rsm-g>div:nth-child(3){--tc:#67E8F9}
.rsm-ac .rsm-tiles .rsm-tile:nth-child(4),.rsm-ac .rsm-g>div:nth-child(4){--tc:#F9A8D4}
.rsm-ac.s-melhor .rsm-tile{--tc:#7C2D12!important;background:rgba(255,255,255,.35)!important}
.rsm-ac .rsm-tile:nth-child(1)::before,.rsm-ac .rsm-g>div:nth-child(1)::before{content:"01"}
.rsm-ac .rsm-tile:nth-child(2)::before,.rsm-ac .rsm-g>div:nth-child(2)::before{content:"02"}
.rsm-ac .rsm-tile:nth-child(3)::before,.rsm-ac .rsm-g>div:nth-child(3)::before{content:"03"}
.rsm-ac .rsm-tile:nth-child(4)::before,.rsm-ac .rsm-g>div:nth-child(4)::before{content:"04"}
.rsm-ac.s-melhor .rsm-tile:nth-child(1)::after{content:"Pe"}.rsm-ac.s-melhor .rsm-tile:nth-child(2)::after{content:"Me"}.rsm-ac.s-melhor .rsm-tile:nth-child(3)::after{content:"Pt"}.rsm-ac.s-melhor .rsm-tile:nth-child(4)::after{content:"Rk"}
.rsm-ac.s-fim .rsm-g>div:nth-child(1)::after{content:"Au"}.rsm-ac.s-fim .rsm-g>div:nth-child(2)::after{content:"Pa"}.rsm-ac.s-fim .rsm-g>div:nth-child(3)::after{content:"Ac"}.rsm-ac.s-fim .rsm-g>div:nth-child(4)::after{content:"Di"}
.rsm-ac.s-fim .rsm-g>div.rsm-g-pr::after{content:"Pr"}
.rsm-sci-row{display:flex;gap:11px;align-items:flex-start}
.rsm-sci-tx{flex:1;min-width:0}
.rsm-sbadge{flex:none;position:relative;width:50px;height:56px;border:2px solid var(--c,#BEF264);border-radius:10px;background:color-mix(in srgb,var(--c,#BEF264) 15%,transparent);color:var(--c,#BEF264);margin-top:2px}
.rsm-sbadge i{position:absolute;left:5px;top:3px;font:700 9px ui-monospace,"SF Mono",Menlo,Consolas,monospace;font-style:normal}
.rsm-sbadge b{position:absolute;left:0;right:0;bottom:6px;text-align:center;font-size:23px;font-weight:900}
.rsm-sci.rsm-lt .rsm-sbadge{color:#14532D;border-color:#14532D;background:rgba(20,83,45,.1)}
.rsm-nav{position:absolute;bottom:calc(env(safe-area-inset-bottom,0px) + 24px);z-index:6;width:42px;height:42px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.22);color:#fff;font:800 24px/1 Nunito,sans-serif;display:grid;place-items:center;padding:0 0 3px}
.rsm-ant{left:14px}.rsm-prox{right:14px}
.rsm-t1n .rsm-x-gel{width:160px;height:170px;margin:16px auto 12px}
.rsm-t1n .rsm-x-gel .crown{font-size:34px;top:-23px}
.rsm-t1n .rsm-x-gel .n{font-size:13px;left:10px;top:9px}
.rsm-t1n .rsm-x-gel .m{font-size:10px;right:10px;top:11px}
.rsm-t1n .rsm-x-gel b{font-size:66px;top:28px}
.rsm-t1n .rsm-x-gel span{font-size:14px;bottom:36px;padding:0 6px;line-height:1.1}
.rsm-t1n .rsm-x-gel small{font-size:15px;bottom:11px}
.rsm-t1de{font-size:11px;font-weight:900;letter-spacing:1.2px;text-transform:uppercase;color:#FFE08A;background:rgba(0,0,0,.3);border-radius:99px;padding:4px 11px}
.rsm-t1par{font-size:23px;font-weight:900;color:#FDE047;line-height:1.1}
.rsm-t1msg{font-size:15.5px;font-weight:700;line-height:1.35;margin-top:6px}
.rsm-t1msg b{color:#FEF3C7;font-weight:900;text-decoration:underline;text-decoration-color:#FDE047;text-underline-offset:3px}
.rsm-t1dif{font-size:12.5px;line-height:1.4;margin-top:8px;color:#FDE68A;font-weight:700}
.rsm-t1como{margin-top:9px;font-size:11.5px;line-height:1.4;background:rgba(0,0,0,.3);border:1px solid rgba(253,224,71,.35);border-radius:12px;padding:8px 11px;text-align:left;font-weight:600;width:100%}
.rsm-t1n .rsm-t1chips{margin-top:9px}
.rsm-rk-como{font-size:12px;font-weight:700;line-height:1.4;margin-top:8px;background:rgba(0,0,0,.25);border-radius:12px;padding:8px 11px}
.rsm-ac.s-ranking .rsm-dots{margin-top:14px}
.rsm-ac.s-clube .rsm-club{padding-top:16px;padding-bottom:14px}
.rsm-ac.s-clube .rsm-club .rsm-em{font-size:58px}
.rsm-ac.s-clube .rsm-club h2{font-size:24px}
.rsm-ac.s-clube .rsm-club p{font-size:13px}
.rsm-porque{margin-top:11px;background:rgba(0,0,0,.26);border-radius:14px;padding:10px 12px;font-size:13px;font-weight:700;line-height:1.4;text-align:left}
.rsm-porque b{color:#FDE047}
.rsm-porque small{display:block;margin-top:6px;font-size:11px;font-weight:600;opacity:.85;line-height:1.4}
.rsm-bloco{margin-top:10px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:10px 13px}
.rsm-bloco small{display:block;font-size:11px;font-weight:900;letter-spacing:.8px;text-transform:uppercase;color:#BEF264}
.rsm-bloco p{font-size:12.5px;font-weight:700;margin-top:4px;opacity:.92}
.rsm-seq{display:flex;align-items:center;gap:12px;margin-top:2px}
.rsm-seq b{font-size:58px;font-weight:900;line-height:1;letter-spacing:-2px}
.rsm-seq span{font-size:16px;font-weight:900;line-height:1.15}
.rsm-duo{display:flex;gap:18px;margin-top:4px}
.rsm-duo b{display:block;font-size:28px;font-weight:900;line-height:1}
.rsm-duo span{font-size:11.5px;font-weight:800;opacity:.9;line-height:1.2;display:block}
.rsm-ac .rsm-heat-p{margin-top:8px;gap:2px;max-width:62%}
.rsm-ac.s-constancia .rsm-sci{margin-top:9px}
.rsm-roll{width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;background:#064E3B}
@media (prefers-reduced-motion: reduce){ .rsm-t1rays,.rsm-t1glow,.rsm-t1sp,.rsm-fw,.rsm-sweep,.rsm-blob{animation:none!important} }
`;
function rsmInjectCss() {
  if (document.getElementById('rsm-css')) return;
  const st = document.createElement('style'); st.id = 'rsm-css'; st.textContent = RSM_CSS + (typeof RSM_CSS_CARDS === 'string' ? RSM_CSS_CARDS : '');
  document.head.appendChild(st);
}

/* ───────── dados: liberação + documento do aluno ───────── */
// Prévia do painel (👁 Ver, admin/resumo-admin.js): o painel calcula com os dados de agora e deixa o resumo no localStorage (mesmo
// site), sem gravar nada no banco. Só vale no modo espelho (professor logado) e com ?previa=1.
function rsmLerPrevia(uid, mirror) {
  if (!mirror || !uid) return null;
  try {
    if (new URLSearchParams(window.location.search).get('previa') !== '1') return null;
    const p = JSON.parse(localStorage.getItem('czk-previa-resumo:' + uid) || 'null');
    return p && p.doc && p.cfg ? p : null;
  } catch (e) { return null; }
}
function useResumoAnual(student, mirror) {
  const previa = React.useMemo(() => rsmLerPrevia(student && student.uid, mirror), [student && student.uid, mirror]);
  const cfg = previa ? previa.cfg : (student && student.escolaResumo ? student.escolaResumo : null);
  const ano = Number(cfg && cfg.ano) || 2026;
  const quando = cfg && cfg.liberarEm ? new Date(cfg.liberarEm) : null;
  const quandoMs = quando && !isNaN(quando) ? quando.getTime() : 0;
  const [, setRel] = React.useState(0);
  const liberado = !!(quandoMs && quandoMs <= Date.now());
  // Um mês civil após a liberação, mantendo o horário de Brasília.
  const fim = quandoMs ? new Date(quandoMs - 3 * 3600000) : null;
  if (fim) { const dia = fim.getUTCDate(); fim.setUTCDate(1); fim.setUTCMonth(fim.getUTCMonth() + 1); const ultimo = new Date(Date.UTC(fim.getUTCFullYear(), fim.getUTCMonth() + 1, 0)).getUTCDate(); fim.setUTCDate(Math.min(dia, ultimo)); }
  const fimMs = fim ? fim.getTime() + 3 * 3600000 : 0;
  const visivel = !!(student && student.uid && cfg && (mirror || (liberado && Date.now() < fimMs)));
  React.useEffect(() => {
    if (!fimMs || !liberado || mirror || Date.now() >= fimMs) return undefined;
    const espera = fimMs - Date.now();
    const t = setTimeout(() => setRel(n => n + 1), Math.min(espera + 100, 2147000000));
    return () => clearTimeout(t);
  });
  const [doc, setDoc2] = React.useState(undefined);   // undefined = ainda lendo, null = não existe
  // data de liberação chegando com o app aberto: abre sozinho, sem o aluno precisar fechar e abrir de novo
  React.useEffect(() => {
    if (!quandoMs || liberado) return undefined;
    const ms = quandoMs - Date.now();
    if (ms <= 0 || ms > 2147000000) return undefined;
    const t = setTimeout(() => setRel(n => n + 1), ms + 800);
    return () => clearTimeout(t);
  }, [quandoMs, liberado]);
  React.useEffect(() => {
    if (!visivel) return undefined;
    if (previa) { setDoc2(previa.doc); return undefined; }
    let cancelado = false;
    (async () => {
      try {
        const fb = await getFB();
        const s = await fb.getDoc(fb.doc(fb.db, 'students', student.uid, 'resumo', String(ano)));
        if (!cancelado) setDoc2(s.exists() && !s.data().bloqueado ? s.data() : null);   // bloqueado = o professor tirou o aluno de quem recebe
      } catch (e) { if (!cancelado) setDoc2(null); }
    })();
    return () => { cancelado = true; };
  }, [visivel, student && student.uid, ano, previa]);
  const slidesCfg = cfg && Array.isArray(cfg.slides) ? cfg.slides : RSM_SHARE_PADRAO;
  const cartoesCfg = cfg && Array.isArray(cfg.cartoes) ? cfg.cartoes : RSM_CARTOES_PADRAO;
  return { cfg, ano, liberado, visivel, doc: visivel ? doc : undefined, pronto: !!(visivel && doc), slidesCfg, cartoesCfg };
}

/* ───────── pedaços visuais ───────── */
const rsmBlob = (c, w, x, y, o, dl) => <i key={c + x + y} className="rsm-blob" style={{ width: w, height: w, left: x, top: y, background: c, opacity: o, animationDelay: (dl || 0) + 's' }} />;

function rsmReduzMovimento() {
  try { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}
function RsmCount({ n, delay = 0, dur = 1300, from = 0, pre = '', suf = '', still }) {
  // "still" = imagem de compartilhar; quem pediu menos movimento no aparelho também vê o número final direto
  const parado = still || rsmReduzMovimento();
  const [v, setV] = React.useState(parado ? n : from);
  React.useEffect(() => {
    if (parado) { setV(n); return undefined; }
    let raf, t;
    t = setTimeout(() => {
      const t0 = performance.now();
      const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); setV(Math.round(from + (n - from) * e)); if (k < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => { clearTimeout(t); cancelAnimationFrame(raf); };
  }, [n, delay, dur, from, parado]);
  return <>{pre}{rsmFmt(v)}{suf}</>;
}

function rsmConfetti(host, o) {
  if (!host) return;
  o = o || {};
  const cols = o.cols || ['#BEF264', '#FDE047', '#fff', '#F472B6', '#38BDF8', '#FB923C'], n = o.n || 46, t0 = o.start || 0;
  const box = document.createElement('div'); box.className = 'rsm-confetti';
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 100 + '%'; c.style.background = cols[i % cols.length];
    c.style.animationDuration = (2.4 + Math.random() * 2.2) + 's'; c.style.animationDelay = (t0 + Math.random() * .9) + 's';
    box.appendChild(c);
  }
  host.appendChild(box); setTimeout(() => box.remove(), 6500 + t0 * 1000);
}
function rsmFala(texto) {
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(texto); u.lang = 'en-US'; u.rate = .9; speechSynthesis.speak(u); } catch (e) {}
}

// Divide a altura da tela do slide (pedido do César, 05/12/2026): o conteúdo começa logo abaixo do cabeçalho, cresce até
// caber (no máximo `max`) e o que sobra se espalha entre os blocos. Em tela pequena encolhe em vez de cortar.
// Usa transform (e não zoom) porque assim as medidas são iguais em todo navegador.
function rsmDividirTela(tela, miolo, max) {
  const caixa = miolo && miolo.parentNode, slide = caixa && caixa.parentNode;
  if (!tela || !slide || !slide.clientHeight) return;
  const area = slide.getBoundingClientRect(), esc = area.height / slide.clientHeight || 1;
  const medir = (seletor, f) => [...tela.querySelectorAll(seletor)].map(e => f(e.getBoundingClientRect()) / esc);
  const topo = Math.max(60, ...medir('.rsm-shead,.rsm-x-tag,.rsm-x-form', b => b.bottom - area.top)) + 14;
  const baixo = Math.max(16, ...medir('.rsm-shbtn,.rsm-nav', b => area.bottom - b.top)) + 12;
  slide.style.justifyContent = 'flex-start'; slide.style.paddingTop = topo + 'px'; slide.style.paddingBottom = baixo + 'px';
  const livre = slide.clientHeight - topo - baixo;
  miolo.style.rowGap = '0px'; miolo.style.paddingTop = '0px';
  const estoura = () => [...miolo.querySelectorAll('*')].some(e => e.offsetWidth > miolo.clientWidth + 1)
    || [...miolo.querySelectorAll('.rsm-big,.rsm-h,.rsm-x-h1,.rsm-qh')].some(e => e.scrollWidth > e.clientWidth + 1)
    || [...miolo.querySelectorAll('.rsm-rk-row')].some(e => [...e.children].reduce((t, f) => t + f.offsetWidth, 0) > e.clientWidth + 1)
    || (k > 1 && [...miolo.querySelectorAll('.rsm-acts')].some(e => [...e.children].some(f => f.offsetTop !== e.children[0].offsetTop)));
  let k = max;
  for (;;) {
    miolo.style.width = (100 / k) + '%'; miolo.style.transform = 'scale(' + k + ')';
    if ((miolo.offsetHeight * k <= livre && !estoura()) || k <= .72) break;
    k = Math.round((k - .02) * 100) / 100;
  }
  let sobra = Math.max(0, livre / k - miolo.offsetHeight);
  const blocos = [...miolo.children].filter(e => e.offsetHeight > 0 && getComputedStyle(e).position !== 'absolute').length;
  const vao = blocos > 1 ? Math.min(24, sobra * .75 / (blocos - 1)) : 0;
  miolo.style.rowGap = vao + 'px';
  sobra -= vao * Math.max(0, blocos - 1);
  miolo.style.paddingTop = Math.max(Math.min(sobra / 2, 40), sobra * .4) + 'px';      // slide com pouco conteúdo fica perto do meio
  caixa.style.height = (miolo.offsetHeight * k) + 'px';
}

/* ───────── os slides ───────── */
// Cada slide: { id, nome, dur (ms; null = espera o toque), bg, fg, deco, fx, quiz, body(ctx) }.
// ctx = { still (imagem de compartilhar: sem animação), ans, onAnswer, next, d, nome }.
function resumoSlides(d, cfg) {
  const nome = (d.aluno && d.aluno.primeiroNome) || 'Aluno';
  const L = [], oculto = new Set(d.ocultar || []);
  const add = s => { if (!oculto.has(s.base || s.id)) L.push(s); };
  const cat = d.principal ? RSM_CAT[d.principal.id] : null;
  const top1 = d.top1 || [];

  add({ id: 'intro', nome: 'Abertura', dur: 8000, bg: 'linear-gradient(165deg,#052E22 0%,#0F6B3A 55%,#7FD13B 130%)', fg: '#fff',
    deco: () => <><div className="rsm-sweep" />{rsmBlob('#BEF264', 260, '-70px', '60%', .35)}{rsmBlob('#FDE047', 150, '62%', '8%', .35, 2)}
      {RSM_FW.map((w, i) => <span key={i} className="rsm-fw" style={{ '--x': w[1] + '%', '--t': w[2] + 's', '--dl': -(i * 1.7).toFixed(1) + 's', '--o': w[3], fontSize: [22, 30, 26, 34, 20, 24][i % 6] }}>{w[0]}</span>)}</>,
    fx: { cols: ['#BEF264', '#FDE047', '#fff', '#86EFAC'], n: 44, start: 1.5 },
    body: () => <div className="rsm-in-wrap">
      <div className="rsm-k rsm-rise">Science Highlights apresenta</div>
      <div className="rsm-x-el rsm-pop" style={{ '--d': '300ms' }}><i className="n">2026</i><i className="m">{nome}</i><b>En</b><span>English</span><small>{d.aulas ? d.aulas.total : 0} aulas · {d.palavras ? d.palavras.total : 0} palavras</small></div>
      <h1 className="rsm-x-h1 rsm-rise" style={rsmDlay(3)}>A tabela periódica do seu ano</h1>
      <p className="rsm-p rsm-rise" style={rsmDlay(4)}>{d.recente
        ? <>{nome}, faz pouco tempo que a gente tem aula{d.recente.desde ? ' (começamos em ' + RSM_DIA(d.recente.desde) + ')' : ''}, mas olha o que já aconteceu.</>
        : <>{nome}, separei os seus elementos do ano.</>}</p>
      <div className="rsm-in-tap">Toque para avançar <span>›</span></div></div> });

  if (d.aulas && d.aulas.total >= 1) add({ id: 'aulas', nome: 'Aulas e talk time', dur: 7500, bg: 'linear-gradient(160deg,#4C1D95,#7C3AED 70%,#A78BFA)', fg: '#fff',
    deco: () => <>{rsmBlob('#C4B5FD', 230, '60%', '-40px', .35)}{rsmBlob('#F0ABFC', 170, '-50px', '72%', .3, 1.5)}</>,
    body: c => <>
      <div className="rsm-k rsm-rise">Ao vivo com o César</div>
      <div className="rsm-big rsm-rise" style={rsmDlay(1)}><RsmCount n={d.aulas.total} still={c.still} /> <small>aulas</small></div>
      {d.fala ? <>
        <p className="rsm-p rsm-rise" style={rsmDlay(2)}>Em <b>{d.fala.pct}%</b> do tempo de fala, quem estava falando era <b>você</b>.</p>
        <div className="rsm-split rsm-rise" style={rsmDlay(3)}><div className="rsm-a">César {100 - d.fala.pct}%</div><div className="rsm-b" style={{ '--w': d.fala.pct + '%' }}>Você</div></div>
        <div className="rsm-legend rsm-rise" style={rsmDlay(4)}><span>&nbsp;</span><span>{d.fala.pct}%{d.fala.seg ? ' · ' + rsmHms(d.fala.seg) + ' de fala' : ''}</span></div></>
        : <p className="rsm-p rsm-rise" style={rsmDlay(2)}>Cada aula foi um passo a mais.{' '}🚶</p>}</> });

  if (rsmMostraTempo(d)) add({ id: 'minutos', nome: 'Minutos no app', dur: 7000, bg: 'linear-gradient(160deg,#BE123C,#F43F5E 60%,#FB923C)', fg: '#fff',
    deco: () => <>{rsmBlob('#FDBA74', 240, '-80px', '-50px', .4)}{rsmBlob('#FDE047', 120, '68%', '70%', .35, 1)}</>,
    body: c => <>
      <div className="rsm-k rsm-rise">Fora da aula, no app · {rsmPeriodo(d)}</div>
      <div className="rsm-big rsm-rise" style={rsmDlay(1)}><RsmCount n={d.estudo.minutos} still={c.still} /><small className="rsm-bsub">minutos estudando</small></div>
      <p className="rsm-p rsm-rise" style={{ ...rsmDlay(2), fontSize: 13, opacity: .85, marginTop: 6 }}>Dentro do app, contados desde {d.crit && d.crit.estudoDesde ? RSM_DIA(d.crit.estudoDesde) : 'outubro'}, quando ele começou a medir o tempo.</p>
      <p className="rsm-p rsm-rise" style={rsmDlay(3)}>Dá <b>{rsmHms(d.estudo.minutos * 60)}</b>.{d.estudo.minutos >= 44 ? <> É como assistir a <b>{rsmFmt(Math.round(d.estudo.minutos / 22))} episódios de Friends</b> 📺 — só que aprendendo.</> : null}</p>
      {d.estudo.metaDias > 0 ? <p className="rsm-p rsm-rise" style={rsmDlay(4)}>Você bateu a sua meta diária em <b>{d.estudo.metaDias} dias</b>. 💪</p> : null}</> });

  if (d.palavras) add({ id: 'palavras', nome: 'Palavras novas', dur: 10000, bg: 'linear-gradient(160deg,#BEF264,#A3E635 70%,#84CC16)', fg: '#14352A',
    deco: () => <>{rsmBlob('#FDE047', 220, '62%', '-60px', .55)}{rsmBlob('#ffffff', 150, '-60px', '80%', .35, 2)}</>,
    body: c => <>
      <div className="rsm-k rsm-rise">Palavras novas</div>
      <div className="rsm-big rsm-rise" style={{ ...rsmDlay(1), fontSize: rsmCiencia('palavras', d) ? 54 : 76 }}><RsmCount n={d.palavras.total} still={c.still} /> <small>palavras</small></div>
      {d.palavras.top.length ? <p className="rsm-p rsm-rise" style={{ ...rsmDlay(2), marginTop: 6 }}>As que mais voltaram nas suas aulas:</p> : null}
      <div className="rsm-rank">{d.palavras.top.slice(0, rsmCiencia('palavras', d) ? 4 : 5).map((w, i) => <div key={w.en} className="rsm-row rsm-rise" style={rsmDlay(3 + i)}><span className="rsm-n">{i + 1}</span><div className="rsm-w"><b>{w.en}</b><span>{w.pt}</span></div><span className="rsm-c">{w.n}×</span><button className="rsm-sound" aria-label="Ouvir" onClick={() => rsmFala(w.en)}>🔊</button></div>)}</div>
      <RsmCiencia id="palavras" d={d} light delay={8} /></> });

  if (d.expressoes) add({ id: 'chunks', nome: 'Expressões', dur: 7000, bg: 'linear-gradient(160deg,#0369A1,#0EA5E9 65%,#7DD3FC)', fg: '#fff',
    deco: () => <>{rsmBlob('#BAE6FD', 230, '-60px', '-30px', .4)}{rsmBlob('#BEF264', 140, '64%', '74%', .4, 1)}</>,
    body: () => <>
      <div className="rsm-k rsm-rise">Frases que passaram pelas suas aulas</div>
      <h2 className="rsm-h rsm-rise" style={rsmDlay(1)}>Expressões que você viu em aula.</h2>
      <div className="rsm-chips">{d.expressoes.top.map((c, i) => <div key={c.chunk} className="rsm-chip rsm-pop" style={{ '--d': (2 + i) * 150 + 'ms', '--r': [-3, 2, -2, 3][i] + 'deg' }}>{c.chunk}<small>{c.pt} · {c.n}×</small></div>)}</div>
      <p className="rsm-p rsm-rise" style={rsmDlay(7)}>Total: <b>{d.expressoes.total} expressões</b> nas suas aulas.</p></> });

  if (d.gramatica) add({ id: 'gramatica', nome: 'Gramática', dur: 8000, bg: 'linear-gradient(160deg,#FDE047,#FBBF24 70%,#F59E0B)', fg: '#3A2500',
    deco: () => <>{rsmBlob('#fff', 230, '60%', '-50px', .45)}{rsmBlob('#FB923C', 150, '-50px', '76%', .35, 1.2)}</>,
    body: () => <>
      <div className="rsm-k rsm-rise">Gramática</div>
      <div className="rsm-k rsm-rise" style={{ ...rsmDlay(1), opacity: .7, marginBottom: 2 }}>Seu tema do ano</div>
      <h2 className="rsm-h rsm-rise" style={{ ...rsmDlay(2), fontSize: 44, letterSpacing: '-1.5px' }}>{d.gramatica[0].tema}</h2>
      <div className="rsm-bars">{d.gramatica.map((g, i) => <div key={g.tema} className="rsm-b rsm-rise" style={rsmDlay(4 + i)}><div><span>{g.tema}</span><span>{g.pct}%</span></div><i><s style={{ '--w': Math.min(100, g.pct * 2.2) + '%', '--d': ((4 + i) * 130 + 300) + 'ms' }} /></i></div>)}</div></> });

  if (d.erro) add({ id: 'erro', nome: 'Erro superado', dur: 8500, bg: 'linear-gradient(165deg,#07130F,#0B2A20 80%,#14532D)', fg: '#fff',
    deco: () => <>{rsmBlob('#16A34A', 260, '55%', '-90px', .35)}{rsmBlob('#BEF264', 120, '-40px', '78%', .25, 1)}</>,
    body: () => <>
      <div className="rsm-k rsm-rise">Um erro que virou aprendizado</div>
      <h2 className="rsm-h rsm-rise" style={rsmDlay(1)}>Em {d.erro.mes}, saiu assim na aula…</h2>
      <div className="rsm-vs">
        <div className="rsm-say-card rsm-bad rsm-rise" style={rsmDlay(2)}><small>❌ Antes</small><b>{d.erro.de}</b></div>
        <div className="rsm-arrow rsm-rise" style={rsmDlay(3)}>⬇</div>
        <div className="rsm-say-card rsm-good rsm-rise" style={rsmDlay(4)}><small>✅ O certo</small><b>{d.erro.para}</b></div></div>
      {d.erro.explica ? <p className="rsm-p rsm-rise" style={{ ...rsmDlay(5), fontSize: 14 }}>{d.erro.explica}</p> : <p className="rsm-p rsm-rise" style={rsmDlay(5)}>Agora você já sabe. 🎯</p>}
      <RsmCiencia id="erro" d={d} delay={6} /></> });

  const pres = d.presenca && d.presenca.sequencia >= 3 ? d.presenca : null, noApp = d.estudo && d.estudo.dias >= 3 ? d.estudo : null;
  if (pres || noApp) add({ id: 'constancia', nome: 'Constância', dur: 8500, bg: 'linear-gradient(160deg,#052E22,#065F46)', fg: '#fff',
    deco: () => <>{rsmBlob('#16A34A', 250, '58%', '-80px', .4)}{rsmBlob('#BEF264', 110, '-30px', '82%', .25, 1)}</>,
    body: c => {
      let cells = [];
      if (noApp) {
        const dias = new Set(noApp.mapa || []), ini = (noApp.mapa && noApp.mapa[0]) || noApp.desde;
        // semanas (seg–dom) do primeiro dia estudado até o último; no máximo 17 colunas para caber na tela
        const wd = new Date(ini + 'T12:00:00-03:00').getUTCDay(), cur = new Date(new Date(ini + 'T12:00:00-03:00').getTime() - ((wd + 6) % 7) * 86400000);
        const last = new Date(((noApp.mapa && noApp.mapa[noApp.mapa.length - 1]) || ini) + 'T12:00:00-03:00').getTime();
        const total = Math.min(17 * 7, Math.ceil((last - cur.getTime()) / 86400000) + 1);
        for (let i = 0; i < Math.max(7, Math.ceil(total / 7) * 7); i++) { const key = new Date(cur.getTime() + i * 86400000 - 3 * 3600000).toISOString().slice(0, 10); cells.push(dias.has(key)); }
      }
      return <>
        <div className="rsm-k rsm-rise">Constância</div>
        {pres ? <div className="rsm-bloco rsm-rise" style={rsmDlay(1)}><small>📅 Nas aulas{pres.desde ? ' · desde ' + RSM_DIA(pres.desde) : ''}</small>
          <div className="rsm-seq"><b><RsmCount n={pres.sequencia} still={c.still} /></b><span>aulas seguidas<br />sem faltar</span></div>
          <p>Foi a sua maior sequência{d.exAluno ? '.' : pres.atual >= pres.sequencia ? ', e ela continua valendo.' : pres.atual > 0 ? `. Agora você está com ${pres.atual}.` : '.'}</p></div> : null}
        {noApp ? <div className="rsm-bloco rsm-rise" style={rsmDlay(3)}><small>📱 No app · {rsmPeriodo(d)}</small>
          <div className="rsm-duo"><div><b><RsmCount n={noApp.dias} still={c.still} /></b><span>dias estudando</span></div><div><b>{noApp.maiorSequencia}</b><span>dias seguidos<br />(maior sequência)</span></div></div>
          <div className="rsm-heat rsm-heat-p" style={{ '--cols': Math.max(14, Math.ceil(cells.length / 7)) }}>{cells.map((on, i) => <i key={i} className={on ? 'rsm-l3' : ''} style={{ '--d': (Math.floor(i / 7) * 55 + i % 7 * 8) + 'ms' }} />)}</div></div> : null}
        <RsmCiencia id="constancia" d={d} delay={5} /></>;
    } });

  add({ id: 'melhor', nome: 'Desafio', dur: 8000, bg: 'linear-gradient(160deg,#FDE047,#FACC15 70%,#F59E0B)', fg: '#3A2500',
    deco: () => <>{rsmBlob('#fff', 240, '-70px', '-40px', .5)}{rsmBlob('#FB923C', 150, '62%', '78%', .35, 1.3)}</>,
    body: c => {
      // Resumos anteriores à atualização podem ter os pontos, mas não os detalhes novos.
      const x = d.desafioDetalhes || (d.desafio ? { disponivel: true, participou: true, semanas: d.desafio.semanas, pontos: d.desafio.pontos, perguntas: null, media: null, posicao: null } : null);
      return <>
        <div className="rsm-k rsm-rise">Seu Desafio em 2026</div>
        <div className="rsm-rise" style={{ ...rsmDlay(1), fontSize: 64, lineHeight: 1 }}>🏆</div>
        {!x || !x.disponivel ? <><h2 className="rsm-h">Seus dados do Desafio</h2><p className="rsm-p">Ainda não conseguimos reunir seus resultados. O professor pode atualizar seus dados.</p></> : !x.participou ?
          <><h2 className="rsm-h">Vamos jogar no próximo?</h2><p className="rsm-p">Poxa, você ainda não teve resultados no Desafio. Por isso, não tenho dados para mostrar. Que tal participar da próxima vez?</p></> : <>
          <h2 className="rsm-h rsm-rise" style={{ ...rsmDlay(2), fontSize: 30 }}>Sua jornada no Desafio</h2>
          <div className="rsm-tiles">
            <div className="rsm-tile"><b>{x.perguntas == null ? '—' : rsmFmt(x.perguntas)}</b><span>perguntas respondidas</span></div>
            <div className="rsm-tile"><b>{x.media == null ? '—' : String(x.media).replace('.', ',')}</b><span>pontos por pergunta, em média</span></div>
            <div className="rsm-tile"><b>{rsmFmt(x.pontos)}</b><span>pontos no total</span></div>
            <div className="rsm-tile"><b>{x.posicao ? x.posicao + 'º' : '—'}</b><span>lugar no ranking</span></div>
          </div>
          <p className="rsm-p" style={{ fontSize: 15, marginTop: 8 }}>{x.semanas < 4 ? 'Você participou pouco, mas mandou bem! Que tal dar mais atenção ao Desafio no próximo ano?' : 'Que dedicação! Continue encarando os desafios e aprendendo a cada pergunta.'}</p>
          <p style={{ fontSize: 11, marginTop: 5 }}>{rsmPrazoDesafio(d)}{x.perguntas == null ? ' Algumas respostas não estão disponíveis para calcular a média.' : ''}</p>
        </>}
      </>;
    } });

  if (d.evolucao) add({ id: 'evolucao', nome: 'Evolução', dur: 8000, bg: 'linear-gradient(165deg,#0F172A,#1E293B)', fg: '#fff',
    deco: () => <>{rsmBlob('#BEF264', 220, '62%', '-70px', .14)}{rsmBlob('#38BDF8', 180, '-60px', '74%', .16, 1)}</>,
    body: () => {
      const pts = d.evolucao.meses.map((m, i, a) => [34 + i * ((320 - 68) / Math.max(1, a.length - 1)), 176 - (m.v - 50) * 2.9]);
      return <>
        <div className="rsm-k rsm-rise">Evolução</div>
        <h2 className="rsm-h rsm-rise" style={rsmDlay(1)}>Seu acerto subiu <b style={{ color: '#BEF264' }}>{d.evolucao.ganho} pontos</b>.</h2>
        <p className="rsm-p rsm-rise" style={{ ...rsmDlay(2), marginTop: 6 }}>De {d.evolucao.de}% em {d.evolucao.deMes} para {d.evolucao.para}% em {d.evolucao.paraMes}.</p>
        <div className="rsm-chart rsm-rise" style={rsmDlay(3)}><svg viewBox="0 0 320 210">
          {d.evolucao.para >= 75 ? <g><line x1="16" x2="306" y1="74.5" y2="74.5" stroke="#FDE047" strokeWidth="2" strokeDasharray="6 6" opacity=".9" /><text x="16" y="66" fill="#FDE047" fontSize="11" fontWeight="800">ideal ≈ 85%</text></g> : null}
          <path className="rsm-ln" pathLength="1" d={'M' + pts.map(p => p.join(',')).join(' L')} />
          {pts.map((p, i) => <g key={i}><circle className="rsm-dot" style={{ '--d': (700 + i * 430) + 'ms' }} cx={p[0]} cy={p[1]} r="8" /><text className="rsm-v" x={p[0]} y={p[1] - 18} textAnchor="middle">{d.evolucao.meses[i].v}%</text><text className="rsm-m" x={p[0]} y="205" textAnchor="middle">{d.evolucao.meses[i].m}</text></g>)}</svg></div>
        <RsmCiencia id="evolucao" d={d} delay={5} /></>;
    } });

  const P = RSM_PERSONA[d.clube] || RSM_PERSONA.none;
  add({ id: 'clube', nome: 'Clube', dur: 8000, bg: 'linear-gradient(160deg,#86198F,#C026D3 60%,#F472B6)', fg: '#fff',
    deco: () => <>{rsmBlob('#F9A8D4', 240, '-80px', '-40px', .4)}{rsmBlob('#FDE047', 130, '66%', '76%', .3, 1.2)}</>,
    body: () => <>
      <div className="rsm-k rsm-rise">Seu clube</div>
      <div className="rsm-club rsm-pop" style={{ '--d': '200ms' }}><div className="rsm-em">{P[0]}</div><h2>{P[1][0]}<br />{P[1][1]}</h2><p>{P[2]}</p><div className="rsm-tr">{P[3].map(t => <span key={t}>{t}</span>)}</div>
        {(() => { const q = rsmPorqueClube(d); return <div className="rsm-porque">{q.texto}{q.como ? <small>📏 {q.como}</small> : null}</div>; })()}</div></> });

  if (d.principal && cat) add({ id: 'ranking', nome: 'Entre todos os alunos', dur: 16000, bg: 'linear-gradient(165deg,#0B1020 0%,#1B1B4B 55%,#312E81 100%)', fg: '#fff',
    deco: () => <>{rsmBlob('#BEF264', 280, '48%', '-120px', .16)}{rsmBlob('#F472B6', 210, '-100px', '68%', .2, 1.3)}</>,
    body: c => {
      const cut = Math.max(1, Math.ceil(d.principal.bucket / 100 * 24)), me = Math.min(24, Math.max(1, d.principal.rank));
      const outros = (d.secundarias || []).filter(s => RSM_CAT[s.id]);
      return <>
        <div className="rsm-k rsm-rise">Entre TODOS os alunos da Science English</div>
        <div className="rsm-rk-pre rsm-rise" style={rsmDlay(2)}>Parabéns, {nome}! Você ficou entre os</div>
        <div className="rsm-rk-row"><div className="rsm-rk-num rsm-pop" style={{ '--d': '1000ms' }}><span><RsmCount n={d.principal.bucket} from={100} delay={1000} dur={1500} still={c.still} /></span><i>%</i></div><div className="rsm-rk-em" style={{ '--d': '1700ms' }}>{cat.em}</div></div>
        <div className="rsm-rk-line rsm-rise" style={{ '--d': '2000ms' }}>que mais {cat.frase}</div>
        <div className="rsm-rk-como rsm-rise" style={{ '--d': '2300ms' }}>📏 {rsmComparacao(d.principal.id, d)}</div>
        <div className="rsm-dots">{Array.from({ length: 24 }, (_, i) => <i key={i} className={i + 1 === me ? 'rsm-me' : i + 1 <= cut ? 'rsm-in' : ''} style={{ '--d': (2000 + i * 40) + 'ms' }} />)}</div>
        <div className="rsm-lg rsm-rise" style={{ '--d': '2900ms' }}><span><b style={{ background: '#fff', boxShadow: '0 0 0 2px #F472B6' }} />você</span><span><b style={{ background: '#BEF264' }} />seu grupo</span><span><b style={{ background: 'rgba(255,255,255,.25)' }} />demais alunos</span></div>
        {outros.length ? <div className="rsm-hls rsm-rise" style={{ '--d': '3200ms' }}>{outros.map(o => <div key={o.id}>{RSM_CAT[o.id].em} Também entre os <b>{o.bucket}%</b> que mais {RSM_CAT[o.id].frase}</div>)}</div> : null}</>;
    } });

  // um story para CADA categoria em que o aluno foi Nº 1, cada um com a própria mensagem (pedido do César, 05/12/2026)
  const campeao = top1.filter(x => RSM_CAT[x]);
  campeao.forEach((m, n) => {
    const C = RSM_CAT[m], v = (d.top1Valores && d.top1Valores[m]) || { n: 0 };
    add({ id: n ? 'top1-' + (n + 1) : 'top1', base: 'top1', nome: campeao.length > 1 ? 'Top 1 · ' + C.tit : 'Top 1', dur: 14000, bg: 'radial-gradient(112% 62% at 50% 30%,#8A6212 0%,#3A2605 54%,#120A01 100%)', fg: '#fff',
      deco: () => <><div className="rsm-t1rays" /><div className="rsm-t1glow" /><div className="rsm-t1flash" />
        {[['8%', '12%', .4], ['86%', '10%', 1.1], ['14%', '46%', 1.8], ['82%', '50%', .7], ['50%', '4%', 1.5], ['26%', '72%', 2.2], ['72%', '76%', .2]].map((s, i) => <span key={i} className="rsm-t1sp" style={{ left: s[0], top: s[1], '--d': s[2] + 's' }}>✨</span>)}</>,
      fx: { cols: ['#FFD23F', '#FFF6C8', '#C58A0B', '#ffffff', '#FDE047'], n: 70, start: 1.55 },
      body: c => { const F = rsmFeito(m, d) || {}; return <div className="rsm-x-t1w rsm-t1n">
        {campeao.length > 1 ? <div className="rsm-t1de rsm-rise">Conquista {n + 1} de {campeao.length}</div> : null}
        <div className="rsm-x-gel rsm-pop" style={{ '--d': '300ms' }}><div className="crown">👑</div><i className="n">{rsmPad2(n + 1)}</i><i className="m">Nº 1</i><b>{RSM_SYM_CAT[m]}</b><span>{C.tit}</span><small><RsmCount n={v.n} pre={v.pre || ''} suf={v.suf || ''} delay={900} dur={1500} still={c.still} /></small></div>
        <div className="rsm-t1par rsm-rise" style={rsmDlay(4)}>Parabéns, {nome}! 🎉</div>
        <p className="rsm-t1msg rsm-rise" style={rsmDlay(5)}>Entre todos os alunos da Science English, {m === 'desafio' ? 'até o momento você está em 1º lugar entre quem mais' : v.empate ? 'você está em 1º lugar entre quem mais' : 'você foi quem mais'} <b>{F.fez}</b>.</p>
        <p className="rsm-t1dif rsm-rise" style={rsmDlay(7)}>{F.dificil}</p>
        <div className="rsm-t1como rsm-rise" style={rsmDlay(9)}>📏 <b>Como contamos:</b> {F.como}</div></div>; } });
  });

  if (d.recado) add({ id: 'recado', nome: 'Recado do César', dur: null, bg: 'linear-gradient(160deg,#052E22,#14532D 70%,#166534)', fg: '#fff',
    deco: () => <>{rsmBlob('#BEF264', 200, '60%', '-60px', .22)}{rsmBlob('#22C55E', 160, '-60px', '78%', .25, 1)}</>,
    body: c => <>
      <div className="rsm-k rsm-rise">Um recado do professor</div>
      <div className="rsm-msg rsm-rise" style={rsmDlay(1)}><p>{d.recado}</p><div className="rsm-who"><div className="rsm-av">C</div><div><b>César</b><span>seu professor</span></div></div></div>
      {d.recadoAudio ? <audio controls src={d.recadoAudio} style={{ width: '100%', marginTop: 14 }} /> : null}
      <button className="rsm-cta rsm-rise" style={{ ...rsmDlay(3), alignSelf: 'flex-start' }} onClick={c.next}>Continuar ›</button></> });

  if (d.quiz && d.quiz.length) {
    add({ id: 'quizintro', nome: 'Quiz', dur: null, bg: 'linear-gradient(160deg,#312E81,#4338CA 65%,#7C3AED)', fg: '#fff',
      deco: () => <>{rsmBlob('#A5B4FC', 230, '-70px', '-30px', .35)}{rsmBlob('#F0ABFC', 150, '62%', '76%', .3, 1)}</>,
      body: c => <>
        <div className="rsm-k rsm-rise">Agora é com você</div>
        <div className="rsm-rise" style={{ ...rsmDlay(1), fontSize: 70, lineHeight: 1 }}>🎯</div>
        <h2 className="rsm-h rsm-rise" style={{ ...rsmDlay(2), fontSize: 36, marginTop: 8 }}>{d.quiz.length} perguntinhas pra provar que você aprendeu.</h2>
        <p className="rsm-p rsm-rise" style={rsmDlay(3)}>São fáceis, prometo — e saem do que você mesmo estudou.</p>
        <RsmCiencia id="quizintro" d={d} delay={4} />
        <div className="rsm-acts"><button className="rsm-cta rsm-rise" style={rsmDlay(4)} onClick={c.next}>Bora! ›</button><button className="rsm-cta rsm-ghost rsm-rise" style={{ ...rsmDlay(5), marginTop: 22 }} onClick={c.skipQuiz}>Pular</button></div></> });
    d.quiz.forEach((q, n) => add({ id: 'q' + (n + 1), nome: 'Quiz · pergunta ' + (n + 1), dur: null, quiz: n, bg: 'linear-gradient(160deg,#312E81,#4338CA 65%,#7C3AED)', fg: '#fff',
      deco: () => <>{rsmBlob(n % 2 ? '#F0ABFC' : '#A5B4FC', 200, n % 2 ? '-60px' : '62%', n % 2 ? '72%' : '-60px', .3)}</>,
      body: c => { const a = c.ans[n]; return <>
        <div className="rsm-k rsm-rise">Pergunta {n + 1} de {d.quiz.length}</div>
        <h2 className="rsm-qh rsm-rise" style={rsmDlay(1)}>{q.q}</h2>
        <div className="rsm-opts">{q.opcoes.map((t, i) => <button key={i} className={'rsm-opt rsm-rise' + (a != null ? (i === q.certa ? ' rsm-ok' : i === a ? ' rsm-no' : ' rsm-dim') : '')} style={rsmDlay(2 + i)} disabled={a != null} onClick={() => c.onAnswer(n, i)}><b>{'ABC'[i]}</b><span>{t}</span></button>)}</div>
        {a != null ? <div className={'rsm-fb ' + (a === q.certa ? 'rsm-good' : 'rsm-miss')}><b>{a === q.certa ? 'Isso! 🎉' : 'Quase! A certa era “' + q.opcoes[q.certa] + '”'}</b><p>{q.porque}</p><button className="rsm-cta" onClick={c.next}>{n < d.quiz.length - 1 ? 'Próxima ›' : 'Ver resultado ›'}</button></div> : null}</>; } }));
  }

  add({ id: 'fim', nome: 'Resultado', dur: null, bg: 'linear-gradient(160deg,#14532D,#16A34A 60%,#BEF264)', fg: '#fff', confetti: true,
    deco: () => <>{rsmBlob('#FDE047', 200, '-60px', '-30px', .3)}{rsmBlob('#fff', 150, '66%', '80%', .25, 1)}</>,
    body: c => {
      const quiz = d.quiz || [], acertos = quiz.filter((q, i) => c.ans[i] === q.certa).length, respondeu = c.ans.some(a => a != null);
      const t = !quiz.length || !respondeu ? ['Seu 2026 em inglês 🎉', d.recente ? 'Faz pouco tempo, e já deu tudo isso. 2027 promete! 🚀' : 'Obrigado por esse ano.'] : [['Bom começo! 🌱', 'Que tal rever o resumo e tentar de novo?'], ['Bom começo! 🌱', 'Que tal rever o resumo e tentar de novo?'], ['Muito bem! 👏', 'Falta pouco pra gabaritar.'], ['Perfeito! 🏆', 'Você aprendeu mesmo.']][Math.min(3, acertos)];
      const ind = d.principal && top1.length ? (top1.length > 1 ? `🥇 Nº 1 em ${top1.length} categorias` : `🥇 Nº 1 · ${RSM_CAT[top1[0]].tit}`) : d.principal ? `${RSM_CAT[d.principal.id].em} Top ${d.principal.bucket}% · ${RSM_CAT[d.principal.id].tit}` : '🌱 Clube dos Começos';
      return <>
        <div className="rsm-k rsm-rise">Resultado</div>
        <h2 className="rsm-h rsm-rise" style={{ ...rsmDlay(1), fontSize: 34 }}>{quiz.length && respondeu ? `${acertos}/${quiz.length} · ` : ''}{t[0]}</h2>
        <p className="rsm-p rsm-rise" style={{ ...rsmDlay(2), marginTop: 4 }}>{t[1]}</p>
        <div className="rsm-share rsm-rise" style={rsmDlay(3)}><div className="rsm-t">{nome} · Science English</div><div className="rsm-y">2026 em inglês</div>
          <div className="rsm-g">
            <div><b>{d.aulas ? d.aulas.total : 0}</b><span>aulas ao vivo</span></div>
            {d.palavras ? <div><b>{d.palavras.total}</b><span>palavras novas</span></div> : null}
            {d.atividades && d.atividades.acertoPct != null ? <div><b>{d.atividades.acertoPct}%</b><span>de acerto</span></div> : null}
            {d.presenca ? <div className="rsm-g-pr"><b>{d.presenca.sequencia}</b><span>aulas sem faltar</span></div> : d.estudo ? <div><b>{d.estudo.maiorSequencia}</b><span>dias seguidos no app</span></div> : null}</div>
          <div className="rsm-f">{ind}<span>#SciEnglish2026</span></div></div>
        {!c.still ? <div className="rsm-acts" style={{ marginTop: 14 }}><button className="rsm-cta rsm-rise" style={{ ...rsmDlay(4), marginTop: 0 }} onClick={c.share}>📤 Compartilhar</button><button className="rsm-cta rsm-ghost rsm-rise" style={{ ...rsmDlay(5), marginTop: 0 }} onClick={c.replay}>↺ Ver de novo</button></div> : null}</>;
    } });

  return L;
}
const rsmCompartilhavel = (s, d, cfg, lista) => lista.indexOf(s.base || s.id) >= 0 && s.id !== 'intro' && !s.quiz && s.id !== 'quizintro' && s.id !== 'recado';

/* ───────── o player em stories ───────── */
function RsmStory({ d, cfg, slides, startId, shareIds, mirror, student, ano, onClose, onShare }) {
  const [i, setI] = React.useState(() => Math.max(0, slides.findIndex(s => s.id === startId)));
  const [ans, setAns] = React.useState([null, null, null]);
  const [tick, setTick] = React.useState(0);       // muda ao rever: refaz as animações
  const host = React.useRef(null), bars = React.useRef([]), toque = React.useRef(null);
  const s = slides[i];
  const go = React.useCallback(j => { setI(Math.max(0, Math.min(slides.length - 1, j))); }, [slides.length]);
  const next = React.useCallback(() => { if (i < slides.length - 1) go(i + 1); }, [i, slides.length, go]);
  const prev = React.useCallback(() => go(i - 1), [i, go]);

  // barras de progresso: o aluno passa os slides no ritmo dele (sem avanço automático, pedido do César em 05/12/2026)
  React.useEffect(() => { bars.current.forEach((b, k) => { if (b) b.style.width = k <= i ? '100%' : '0%'; }); }, [i, tick]);

  // confete ao entrar no slide
  React.useEffect(() => { const fx = s.fx || (s.confetti ? {} : null); if (fx) rsmConfetti(host.current, fx); }, [i, tick]);

  // resultado: grava o placar do quiz (uma vez por abertura do "fim"; o espelho nunca grava)
  React.useEffect(() => {
    if (s.id !== 'fim' || mirror || !d.quiz || !ans.some(a => a != null)) return;
    const acertos = d.quiz.filter((q, k) => ans[k] === q.certa).length;
    (async () => { try { const fb = await getFB(); await fb.updateDoc(fb.doc(fb.db, 'students', student.uid, 'resumo', String(ano)), { quizAcertos: acertos }); } catch (e) {} })();
  }, [s.id]);

  const isUI = t => !!(t.closest && t.closest('button,a,audio,[data-nonav]'));
  const onDown = e => { toque.current = isUI(e.target) ? null : { x: e.clientX, y: e.clientY }; };
  const onUp = e => {
    const t = toque.current; toque.current = null; if (!t) return;
    const dx = e.clientX - t.x, dy = e.clientY - t.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { dx < 0 ? next() : prev(); return; }   // deslizar
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) { const b = host.current.getBoundingClientRect(); ((e.clientX - b.left) / b.width < .3) ? prev() : next(); }   // tocar
  };
  React.useEffect(() => {
    const k = e => { if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); next(); } else if (e.key === 'ArrowLeft') prev(); else if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [next, prev, onClose]);

  const ctx = {
    d, still: false, ans,
    onAnswer: (n, k) => setAns(a => { const b = a.slice(); b[n] = k; return b; }),
    next, share: () => onShare('fim'),
    skipQuiz: () => { setAns([null, null, null]); go(slides.length - 1); },
    replay: () => { setAns([null, null, null]); setTick(t => t + 1); go(0); },
  };
  const compartilha = shareIds.indexOf(s.id) >= 0 && s.id !== 'fim';
  const answered = s.quiz != null && ans[s.quiz] != null;
  // divide a tela a cada slide; de novo quando a fonte carrega, quando a tela muda de tamanho e depois que os números terminam de contar
  const miolo = React.useRef(null);
  const dividir = () => rsmDividirTela(host.current, miolo.current, s.quiz != null ? 1.2 : 1.34);
  React.useLayoutEffect(() => {
    let vivo = true; const de = () => { if (vivo) dividir(); };
    de();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(de);
    const t = setTimeout(de, 2400), ro = window.ResizeObserver ? new ResizeObserver(de) : null;
    if (ro) ro.observe(host.current); else window.addEventListener('resize', de);
    return () => { vivo = false; clearTimeout(t); if (ro) ro.disconnect(); else window.removeEventListener('resize', de); };
  }, [i, tick, answered, slides]);

  return (
    <div className={'rsm-phone rsm-ac s-' + (s.base || s.id)} ref={host} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { toque.current = null; }} onContextMenu={e => e.preventDefault()} style={{ color: s.fg }}>
      <div className="rsm-sbg" key={'bg' + s.id + tick} style={{ background: s.bg }} />
      <div className="rsm-deco" key={'dc' + s.id + tick}>{s.deco()}</div>
      <RsmCamada s={s} d={d} i={i} />
      <div className="rsm-pbars">{slides.map((x, k) => <i key={x.id}><b ref={n => { bars.current[k] = n; }} style={{ width: k < i ? '100%' : '0%' }} /></i>)}</div>
      <div className="rsm-shead"><span>✨ Science Highlights · 2026</span><button className="rsm-x" aria-label="Fechar" onClick={onClose}>✕</button></div>
      <div className={'rsm-slide' + (compartilha ? ' hasShare' : '') + (answered ? ' rsm-noanim' : '')} key={s.id + tick}><div className="rsm-fit"><div className="rsm-fit-in" ref={miolo}>{s.body(ctx)}</div></div></div>
      {i > 0 && s.id !== 'fim' ? <button className="rsm-nav rsm-ant" aria-label="Anterior" onClick={prev}>‹</button> : null}
      {i < slides.length - 1 && s.quiz == null && s.id !== 'quizintro' ? <button className="rsm-nav rsm-prox" aria-label="Próximo" onClick={next}>›</button> : null}
      {compartilha ? <button className="rsm-shbtn" onClick={() => onShare(s.id)}>📤 Compartilhar</button> : null}
    </div>
  );
}

/* ───────── a tela inteira: história ⇄ compartilhar ───────── */
function ResumoApp({ resumo, student, mirror, startId, startShare, onClose }) {
  const d = resumo.doc, cfg = resumo.cfg || {};
  rsmInjectCss();
  const slides = React.useMemo(() => resumoSlides(d, cfg), [d]);
  const shareIds = React.useMemo(() => slides.filter(s => rsmCompartilhavel(s, d, cfg, resumo.slidesCfg)).map(s => s.id), [slides, resumo.slidesCfg]);
  const [view, setView] = React.useState(startShare ? 'share' : 'story');
  const [pick, setPick] = React.useState(startShare || null);
  // registra que viu (uma vez; o espelho nunca grava)
  React.useEffect(() => {
    if (mirror || d.vistoEm || !student || !student.uid) return;
    (async () => { try { const fb = await getFB(); await fb.updateDoc(fb.doc(fb.db, 'students', student.uid, 'resumo', String(resumo.ano)), { vistoEm: fb.serverTimestamp() }); } catch (e) {} })();
  }, []);
  const abreCompartilhar = id => { setPick(id); setView('share'); };
  return (
    <div className="rsm-root" role="dialog" aria-modal="true" aria-label="Seu resumo de 2026">
      {view === 'story' || typeof RsmSharePage !== 'function'
        ? <RsmStory d={d} cfg={cfg} slides={slides} startId={startId} shareIds={shareIds} mirror={mirror} student={student} ano={resumo.ano} onClose={onClose} onShare={abreCompartilhar} />
        : <RsmSharePage d={d} cfg={cfg} slides={slides} shareIds={shareIds} cartoes={resumo.cartoesCfg} pick={pick} mirror={mirror} student={student} ano={resumo.ano} onBack={() => setView('story')} onClose={onClose} />}
    </div>
  );
}

/* ───────── o cartão do Início ───────── */
function ResumoBanner({ resumo, nome, onOpen, jaAberto }) {
  rsmInjectCss();
  if (!resumo || !resumo.pronto) return null;
  return (
    <button className="rsm-banner" onClick={onOpen} aria-label="Abrir Science Highlights 2026">
      <i className="rsm-brilho" aria-hidden="true" /><i className="rsm-orbita" aria-hidden="true" />
      <span className="rsm-yr">Highlights 2026</span>
    </button>
  );
}
