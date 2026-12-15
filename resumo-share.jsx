/* ───────── Resumo anual: compartilhar ─────────
 *
 * RsmSharePage   a tela com 3 abas (Slides, Cartões, 🥇 Top 1), marcação de vários itens e os botões de enviar e salvar
 * Cartões        5 modelos prontos (a Resumão, b Clube, c Jornada, d Pôster de palavras, e Só o ranking) + o cartão dourado do Top 1
 *
 * Cada item é desenhado em 405 × 720 (proporção de um Story) e vira PNG 1080 × 1920 no próprio aparelho (biblioteca html-to-image,
 * carregada só na primeira vez que o aluno compartilha). As imagens são preparadas assim que o item é marcado, ANTES do toque em
 * "Compartilhar": o Safari do iPhone só abre a folha de compartilhar logo depois do toque, não depois de uma espera.
 * Quais slides e cartões existem vem de schools/{escola}.resumo (slides, cartoes); o dado de cada um vem do documento do aluno.
 */
const RSM_CSS_CARDS = `
.rsm-sc{width:405px;height:720px;position:relative;overflow:hidden;color:#fff;padding:32px 28px 24px;display:flex;flex-direction:column}
.rsm-sc>*{position:relative;z-index:2}
.rsm-sc .rsm-gl{position:absolute;z-index:1;border-radius:50%}
.rsm-sc .rsm-brand{display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:900;letter-spacing:1.3px;text-transform:uppercase;opacity:.92}
.rsm-sc .rsm-ft{margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12.5px;font-weight:900;padding-top:12px}
.rsm-sc .rsm-ft span{background:var(--lime);color:#14352A;border-radius:99px;padding:5px 11px}
.rsm-sc h1{font-size:34px;font-weight:900;line-height:1.02;letter-spacing:-1px}
.rsm-sc .rsm-sec{font-size:11px;font-weight:900;letter-spacing:1.3px;text-transform:uppercase;opacity:.85;margin:16px 0 8px}
.rsm-sc .rsm-pill{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.18);border-radius:99px;padding:8px 14px;font-size:14px;font-weight:900;line-height:1.15}
.rsm-talk{margin-top:12px}
.rsm-talk .rsm-th{display:flex;justify-content:space-between;align-items:baseline;font-size:11px;font-weight:900;letter-spacing:1.2px;text-transform:uppercase;margin-bottom:6px;opacity:.92}
.rsm-talk .rsm-th span{letter-spacing:0;text-transform:none;font-size:12px;font-weight:800;opacity:.9}
.rsm-tb{display:flex;height:32px;border-radius:12px;overflow:hidden;font-size:12.5px;font-weight:900;text-align:left}
.rsm-tb i{background:rgba(255,255,255,.2);font-style:normal;display:flex;align-items:center;padding:0 11px;white-space:nowrap}
.rsm-tb u{background:#fff;color:#14352A;text-decoration:none;display:flex;align-items:center;padding:0 10px;white-space:nowrap}
.rsm-sc.rsm-d .rsm-tb i{background:rgba(20,53,42,.18)}
.rsm-sc.rsm-d .rsm-tb u{background:#14352A;color:#BEF264}
.rsm-sc.rsm-a{background:linear-gradient(160deg,#052E22 0%,#15803D 62%,#8BD83F 150%)}
.rsm-sc.rsm-a h1{margin-top:12px}
.rsm-tiles3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}
.rsm-tiles3 div{background:rgba(255,255,255,.14);border-radius:16px;padding:11px 10px}
.rsm-tiles3 b{display:block;font-size:30px;font-weight:900;line-height:1;letter-spacing:-1px}
.rsm-tiles3 span{font-size:11px;font-weight:800;opacity:.9;line-height:1.15;display:block;margin-top:3px}
.rsm-fly{margin-top:10px;font-size:12.5px;font-weight:800;opacity:.92}
.rsm-top5{list-style:none;display:grid;gap:6px}
.rsm-top5 li{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.12);border-radius:13px;padding:6px 12px}
.rsm-top5 li:first-child{background:#fff;color:#14352A}
.rsm-top5 i{font-style:normal;font-weight:900;font-size:17px;width:16px;opacity:.85}
.rsm-top5 b{font-size:16px;font-weight:900;flex:1}
.rsm-top5 em{font-style:normal;font-size:11.5px;font-weight:900;opacity:.85}
.rsm-sc.rsm-a .rsm-mini{margin-top:10px;font-size:12.5px;font-weight:800;opacity:.92}
.rsm-sc.rsm-a .rsm-pill{margin-top:12px}
.rsm-sc.rsm-b{background:linear-gradient(160deg,#6B1480 0%,#C026D3 58%,#F472B6 130%);text-align:center}
.rsm-sc.rsm-b .rsm-brand{text-align:left}
.rsm-sc.rsm-b .rsm-em{font-size:112px;line-height:1;margin-top:22px}
.rsm-sc.rsm-b .rsm-k{font-size:11px;font-weight:900;letter-spacing:1.4px;text-transform:uppercase;opacity:.85;margin-top:14px}
.rsm-sc.rsm-b h2{font-size:36px;font-weight:900;line-height:1;letter-spacing:-1px;margin-top:6px}
.rsm-sc.rsm-b .rsm-d{font-size:14.5px;font-weight:700;line-height:1.35;margin:10px 6px 0;opacity:.95}
.rsm-sc.rsm-b .rsm-tr{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:12px}
.rsm-sc.rsm-b .rsm-tr span{background:#fff;color:#86198F;border-radius:99px;padding:5px 11px;font-size:12px;font-weight:900}
.rsm-sc.rsm-b .rsm-rk{margin:16px auto 0;background:rgba(0,0,0,.25);border-radius:18px;padding:11px 16px;font-size:15px;font-weight:900;line-height:1.2}
.rsm-sc.rsm-b .rsm-rk b{font-size:30px;color:var(--lime);letter-spacing:-1px;margin-right:4px}
.rsm-sc.rsm-b .rsm-g4{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;text-align:left}
.rsm-sc.rsm-b .rsm-g4 div{background:rgba(255,255,255,.15);border-radius:14px;padding:9px 12px}
.rsm-sc.rsm-b .rsm-g4 b{display:block;font-size:17px;font-weight:900;line-height:1.1}
.rsm-sc.rsm-b .rsm-g4 span{font-size:10.5px;font-weight:800;opacity:.88;text-transform:uppercase;letter-spacing:.6px}
.rsm-sc.rsm-c{background:linear-gradient(165deg,#0B1220 0%,#14213D 100%)}
.rsm-sc.rsm-c .rsm-gl{background:#BEF264;opacity:.1;width:260px;height:260px;right:-90px;top:-70px}
.rsm-sc.rsm-c h1{margin-top:12px}
.rsm-sc.rsm-c .rsm-up{display:inline-block;background:var(--lime);color:#14352A;border-radius:99px;padding:3px 10px;font-size:13px;font-weight:900;vertical-align:4px;margin-left:6px;letter-spacing:0}
.rsm-ch svg{width:100%;height:auto;display:block;margin-top:6px}
.rsm-ch .rsm-ln{fill:none;stroke:#BEF264;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
.rsm-ch .rsm-dt{fill:#0F172A;stroke:#BEF264;stroke-width:3.5}
.rsm-ch text{fill:#fff;font-family:inherit;font-weight:900}
.rsm-ch .rsm-v{font-size:12.5px}
.rsm-ch .rsm-m{font-size:10.5px;fill:#94A3B8;font-weight:800}
.rsm-chat{display:grid;gap:7px}
.rsm-chat div{max-width:86%;border-radius:16px;padding:9px 12px;font-size:13.5px;font-weight:800;line-height:1.3}
.rsm-chat small{display:block;font-size:9.5px;font-weight:900;letter-spacing:1px;text-transform:uppercase;opacity:.7;margin-bottom:2px}
.rsm-chat .rsm-o{background:rgba(255,255,255,.12);border-bottom-left-radius:5px}
.rsm-chat .rsm-n{background:var(--brand);margin-left:auto;border-bottom-right-radius:5px}
.rsm-tl{list-style:none;display:grid;gap:7px}
.rsm-tl li{display:flex;gap:10px;align-items:center;font-size:13px;font-weight:800}
.rsm-tl i{flex:none;width:9px;height:9px;border-radius:50%;background:var(--lime);box-shadow:0 0 0 3px rgba(190,242,100,.22)}
.rsm-tl b{width:32px;color:#94A3B8;font-size:11px;letter-spacing:.8px;text-transform:uppercase;font-weight:900}
.rsm-sc.rsm-d{background:linear-gradient(160deg,#D9F99D 0%,#BEF264 45%,#FDE047 120%);color:#14352A}
.rsm-sc.rsm-d .rsm-brand{opacity:.8}
.rsm-sc.rsm-d .rsm-yr{font-size:104px;font-weight:900;line-height:.86;letter-spacing:-5px;margin-top:10px;color:transparent;-webkit-text-stroke:3px #14352A}
.rsm-sc.rsm-d .rsm-sub{font-size:15px;font-weight:900;margin-top:4px;letter-spacing:-.2px}
.rsm-cloud{display:flex;flex-wrap:wrap;gap:6px 9px;align-items:center;justify-content:center;margin:16px 0 8px;line-height:1}
.rsm-cloud span{font-weight:900;letter-spacing:-.5px;display:inline-block}
.rsm-cloud .rsm-p{background:#14352A;color:#BEF264;border-radius:99px;padding:3px 13px}
.rsm-sc.rsm-d .rsm-woy{background:#14352A;color:#fff;border-radius:20px;padding:11px 16px;margin-top:6px}
.rsm-sc.rsm-d .rsm-woy small{display:block;font-size:10px;font-weight:900;letter-spacing:1.3px;text-transform:uppercase;color:#BEF264}
.rsm-sc.rsm-d .rsm-woy b{font-size:30px;font-weight:900;letter-spacing:-1px;line-height:1.1}
.rsm-sc.rsm-d .rsm-woy span{font-size:12.5px;font-weight:700;opacity:.85;margin-left:6px}
.rsm-sc.rsm-d .rsm-fix{margin-top:12px;font-size:13px;font-weight:900}
.rsm-chips3{display:flex;gap:7px;flex-wrap:wrap;margin-top:12px}
.rsm-chips3 span{background:rgba(20,53,42,.14);border-radius:99px;padding:6px 12px;font-size:13px;font-weight:900}
.rsm-sc.rsm-d .rsm-fix s{opacity:.6;text-decoration-color:#E11D48;text-decoration-thickness:2px}
.rsm-sc.rsm-d .rsm-ft span{background:#14352A;color:#BEF264}
.rsm-sc.rsm-e{background:radial-gradient(120% 70% at 50% 35%,#312E81 0%,#14123A 55%,#0A0A1F 100%);text-align:center;align-items:center}
.rsm-sc.rsm-e .rsm-gl{background:#BEF264;opacity:.12;width:340px;height:340px;left:32px;top:200px;filter:blur(40px)}
.rsm-sc.rsm-e .rsm-brand{width:100%}
.rsm-sc.rsm-e .rsm-k{font-size:11.5px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;margin-top:70px;opacity:.85;line-height:1.4}
.rsm-sc.rsm-e .rsm-pre{font-size:19px;font-weight:900;margin-top:14px}
.rsm-sc.rsm-e .rsm-num{display:flex;align-items:flex-start;justify-content:center;font-size:178px;font-weight:900;line-height:.9;letter-spacing:-9px;background:linear-gradient(180deg,#F7FEE7,#BEF264 50%,#FDE047);-webkit-background-clip:text;background-clip:text;color:transparent;margin-top:10px;padding-right:12px}
.rsm-sc.rsm-e .rsm-num i{font-style:normal;font-size:84px;letter-spacing:-3px;margin:16px 0 0 4px}
.rsm-sc.rsm-e .rsm-em{font-size:60px;line-height:1;margin-top:2px}
.rsm-sc.rsm-e .rsm-l{font-size:24px;font-weight:900;line-height:1.12;letter-spacing:-.5px;margin-top:8px;padding:0 6px}
.rsm-sc.rsm-e .rsm-who{margin-top:16px;background:rgba(255,255,255,.14);border-radius:99px;padding:7px 15px;font-size:13px;font-weight:900}
.rsm-sc.rsm-e .rsm-ft{width:100%}
.rsm-sc.rsm-t1{background:radial-gradient(112% 62% at 50% 28%,#8A6212 0%,#3A2605 52%,#120A01 100%);text-align:center;align-items:center}
.rsm-sc.rsm-t1 .rsm-rays{position:absolute;z-index:1;inset:-45%;background:repeating-conic-gradient(from 0deg at 50% 34%,rgba(255,205,60,.17) 0 6deg,transparent 6deg 18deg);-webkit-mask-image:radial-gradient(circle at 50% 34%,#000 0%,transparent 60%);mask-image:radial-gradient(circle at 50% 34%,#000 0%,transparent 60%)}
.rsm-sc .rsm-spk{position:absolute;z-index:3;font-size:20px;line-height:1}
.rsm-sc.rsm-t1 .rsm-brand{width:100%}
.rsm-sc.rsm-t1 .rsm-crown{font-size:58px;line-height:1;margin-top:14px;transform:rotate(-7deg)}
.rsm-sc.rsm-t1 .rsm-one{font-size:172px;font-weight:900;line-height:.86;letter-spacing:-8px;background:linear-gradient(180deg,#FFF6C8 0%,#FFD23F 46%,#C58A0B 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 6px 22px rgba(255,200,40,.5));padding-right:10px}
.rsm-sc.rsm-t1 .rsm-one i{font-style:normal;font-size:68px;letter-spacing:-2px;display:inline-block;vertical-align:top;margin:16px 0 0 4px}
.rsm-sc.rsm-t1 .rsm-lbl{font-size:11.5px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;color:#FFE08A;line-height:1.4;margin-top:8px}
.rsm-sc.rsm-t1 .rsm-cat{font-size:25px;font-weight:900;letter-spacing:-.5px;margin-top:16px;line-height:1.1}
.rsm-sc.rsm-t1 .rsm-val{font-size:80px;font-weight:900;line-height:1;letter-spacing:-3px;color:#FFD23F;margin-top:8px;text-shadow:0 4px 24px rgba(255,200,40,.4)}
.rsm-sc.rsm-t1 .rsm-subv{font-size:15px;font-weight:800;opacity:.94;margin-top:2px}
.rsm-sc.rsm-t1 .rsm-more{font-size:12.5px;font-weight:700;opacity:.78;margin-top:8px}
.rsm-sc.rsm-t1 .rsm-oth{margin-top:14px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center}
.rsm-sc.rsm-t1 .rsm-oth em{font-style:normal;width:100%;font-size:10.5px;font-weight:900;letter-spacing:1.2px;text-transform:uppercase;color:#FFE08A;margin-bottom:1px}
.rsm-sc.rsm-t1 .rsm-oth span{border:1.5px solid rgba(255,210,63,.55);border-radius:99px;padding:4px 10px;color:#fff;font-size:12px;font-weight:900}
.rsm-sc.rsm-t1 .rsm-medal{font-size:76px;line-height:1;margin-top:34px;filter:drop-shadow(0 6px 18px rgba(255,200,40,.45))}
.rsm-sc.rsm-t1 .rsm-ft{width:100%}
.rsm-sc.rsm-t1 .rsm-ft span{background:#FFD23F;color:#2E1E04}
.rsm-img{width:405px;height:720px;position:relative;overflow:hidden}
.rsm-img .rsm-slide{padding:44px 24px}
.rsm-img .rsm-sound,.rsm-img .rsm-shbtn{display:none}
.rsm-sp{position:relative;width:100%;max-width:480px;height:100%;display:flex;flex-direction:column;background:linear-gradient(180deg,#0E1424,#111B33);color:#fff;overflow:hidden}
.rsm-sp-hd{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 18px) 18px 2px;flex:none}
.rsm-sp-hd button{width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.1);font-size:18px;border:0;color:#fff;cursor:pointer;font-family:inherit}
.rsm-sp-hd h2{font-size:19px;font-weight:800;margin:0}
.rsm-sp-hd p{font-size:12px;font-weight:700;opacity:.65;margin:0}
.rsm-sp-tabs{display:flex;gap:6px;padding:8px 18px 0;flex:none}
.rsm-sp-tabs button{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(255,255,255,.08);border-radius:12px;padding:8px 4px;font-size:12.5px;font-weight:800;color:#c9d4e8;border:0;cursor:pointer;font-family:inherit}
.rsm-sp-tabs button i{font-style:normal;font-size:10.5px;background:rgba(255,255,255,.14);border-radius:99px;padding:1px 7px}
.rsm-sp-tabs button.on{background:#BEF264;color:#14352A}
.rsm-sp-tabs button.on i{background:rgba(20,53,42,.18)}
.rsm-sp-car{flex:1 1 auto;min-height:0;display:flex;align-items:center;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;padding:14px calc((100% - var(--sw)) / 2) 6px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.rsm-sp-car::-webkit-scrollbar{display:none}
.rsm-sp-slot{flex:none;width:var(--sw);height:calc(var(--sw) * 720 / 405);scroll-snap-align:center;border-radius:20px;position:relative}
.rsm-sp-cb{position:absolute;inset:0;border-radius:20px;overflow:hidden;box-shadow:0 14px 34px rgba(0,0,0,.45);transition:box-shadow .2s}
.rsm-sp-cb>div{transform:scale(var(--sc));transform-origin:0 0;position:absolute;left:0;top:0;pointer-events:none}
.rsm-sp-slot.sel .rsm-sp-cb{box-shadow:0 0 0 3px #BEF264,0 14px 34px rgba(0,0,0,.45)}
.rsm-sp-chk{position:absolute;top:-9px;right:-9px;z-index:6;width:30px;height:30px;border-radius:50%;border:2.5px solid #fff;background:#1b2540;color:transparent;font-size:16px;font-weight:800;display:flex;align-items:center;justify-content:center;transition:.15s;box-shadow:0 3px 10px rgba(0,0,0,.4);cursor:pointer;font-family:inherit;padding:0}
.rsm-sp-slot.sel .rsm-sp-chk{background:#BEF264;border-color:#BEF264;color:#14352A}
.rsm-sp-dots{display:flex;gap:6px;justify-content:center;margin:6px 0 2px;flex:none;flex-wrap:wrap;padding:0 18px}
.rsm-sp-dots i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.25);transition:.2s}
.rsm-sp-dots i.on{background:#BEF264;width:20px;border-radius:5px}
.rsm-sp-cap{text-align:center;font-size:12.5px;font-weight:800;opacity:.8;min-height:18px;flex:none}
.rsm-sp-sel{display:flex;align-items:center;justify-content:center;gap:12px;margin:8px 18px 0;flex:none}
.rsm-sp-sel button{background:rgba(255,255,255,.1);border-radius:99px;padding:7px 14px;font-size:12.5px;font-weight:800;color:#fff;border:0;cursor:pointer;font-family:inherit}
.rsm-sp-sel button.on{background:#BEF264;color:#14352A}
.rsm-sp-sel span{font-size:12px;font-weight:800;opacity:.75}
.rsm-sp-acts{padding:8px 18px calc(env(safe-area-inset-bottom,0px) + 14px);display:grid;gap:9px;flex:none}
.rsm-sp-go{display:flex;align-items:center;justify-content:center;gap:9px;background:linear-gradient(45deg,#F9CE34,#EE2A7B 55%,#6228D7);border-radius:16px;padding:14px;font-size:16px;font-weight:800;box-shadow:0 6px 0 rgba(0,0,0,.25);color:#fff;border:0;cursor:pointer;font-family:inherit}
.rsm-sp-go:active{transform:translateY(3px);box-shadow:0 3px 0 rgba(0,0,0,.25)}
.rsm-sp-go.off,.rsm-sp-save.off{opacity:.4;pointer-events:none}
.rsm-sp-save{background:rgba(255,255,255,.1);border-radius:14px;padding:11px 6px;font-size:13.5px;font-weight:800;color:#fff;border:0;cursor:pointer;font-family:inherit}
.rsm-sp-fine{text-align:center;font-size:11px;font-weight:700;opacity:.5;margin-top:1px}
.rsm-sc.rsm-t1 .rsm-crown{font-size:50px;margin-top:12px}
.rsm-sc.rsm-t1 .rsm-one{font-size:136px;letter-spacing:-6px}
.rsm-sc.rsm-t1 .rsm-one i{font-size:54px;margin-top:14px}
.rsm-sc.rsm-t1 .rsm-lbl{margin-top:8px}
.rsm-sc.rsm-t1 .rsm-val{font-size:54px}
.rsm-t1txt{position:relative;z-index:3;font-size:18.5px;font-weight:800;line-height:1.36;margin-top:14px}
.rsm-t1txt b{color:#FFE08A}
.rsm-t1hard{position:relative;z-index:3;font-size:14.5px;font-weight:700;line-height:1.42;margin-top:12px;color:#FDE68A}
.rsm-t1how{position:relative;z-index:3;font-size:12.5px;font-weight:600;line-height:1.42;margin-top:14px;background:rgba(0,0,0,.34);border-radius:14px;padding:11px 13px;text-align:left;width:100%}
.rsm-sc.rsm-b .rsm-em{font-size:80px;margin-top:12px}
.rsm-sc.rsm-b h2{font-size:31px}
.rsm-sc.rsm-b .rsm-d{font-size:13px}
.rsm-bq{position:relative;z-index:3;margin-top:12px;background:rgba(0,0,0,.27);border-radius:16px;padding:11px 13px;font-size:13.5px;font-weight:800;line-height:1.38;text-align:left}
.rsm-bq b{color:#BEF264}
.rsm-bq small{display:block;margin-top:6px;font-size:11px;font-weight:600;opacity:.88;line-height:1.4}
.rsm-ecomo{position:relative;z-index:3;margin-top:12px;font-size:11.5px;font-weight:600;line-height:1.4;background:rgba(255,255,255,.1);border-radius:12px;padding:8px 11px}
.rsm-sc.rsm-e .rsm-k{margin-top:36px}
.rsm-sc.rsm-e .rsm-num{font-size:138px}
.rsm-export{position:fixed;left:-10000px;top:0;pointer-events:none}
`;

/* ───────── gerar as imagens no aparelho ───────── */
let _rsmLib = null;
function rsmLib() {
  if (window.htmlToImage) return Promise.resolve(window.htmlToImage);
  if (_rsmLib) return _rsmLib;
  _rsmLib = new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js';
    s.onload = () => (window.htmlToImage ? ok(window.htmlToImage) : no(new Error('lib')));
    s.onerror = () => { _rsmLib = null; no(new Error('lib')); };
    document.head.appendChild(s);
  });
  return _rsmLib;
}
// A folha de fontes do Google é de outro domínio e o html-to-image não consegue lê-la sozinho: sem isto a imagem sai na fonte
// padrão do aparelho (mais larga, o texto quebra e se sobrepõe). Baixamos só o bloco "latin" (cobre os acentos do português),
// embutimos em base64 e entregamos pronto em `fontEmbedCSS`. Fica em cache depois da primeira vez.
let _rsmFontCss = null;
async function rsmFontCss() {
  if (_rsmFontCss !== null) return _rsmFontCss;
  try {
    const link = [...document.querySelectorAll('link[rel="stylesheet"]')].find(l => /fonts\.googleapis\.com/.test(l.href));
    if (!link) return (_rsmFontCss = '');
    const css = await (await fetch(link.href)).text();
    const blocos = css.split('/* ').filter(b => /^latin \*\//.test(b));
    let out = '';
    for (const b of blocos) {
      const m = b.match(/url\((https:[^)]+)\)/); if (!m) continue;
      const blob = await (await fetch(m[1])).blob();
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
      out += b.replace(/^latin \*\//, '').replace(m[1], data);
    }
    _rsmFontCss = out;
  } catch (e) { _rsmFontCss = ''; }
  return _rsmFontCss;
}
async function rsmPng(node, nome) {
  const lib = await rsmLib(), fontCss = await rsmFontCss(), opts = { pixelRatio: 1080 / 405, backgroundColor: '#000' };
  if (fontCss) opts.fontEmbedCSS = fontCss;
  let url;
  try { await lib.toPng(node, opts); url = await lib.toPng(node, opts); }       // a 1ª chamada "aquece" o Safari (imagens e fontes)
  catch (e) { const o2 = { ...opts, skipFonts: true }; await lib.toPng(node, o2); url = await lib.toPng(node, o2); }
  const blob = await (await fetch(url)).blob();
  return new File([blob], nome, { type: 'image/png' });
}
const rsmAviso = msg => { try { if (typeof showToast === 'function') showToast(msg); else alert(msg); } catch (e) {} };

/* ───────── pedaços dos cartões ───────── */
const rsmFoot = () => <div className="rsm-ft"><b>🎓 Science English</b><span>#SciEnglish2026</span></div>;
function RsmTalkBar({ d }) {
  if (!d.fala) return null;
  return <div className="rsm-talk"><div className="rsm-th"><b>Talk time</b><span>{d.fala.seg ? rsmHms(d.fala.seg) + ' de fala' : ''}</span></div>
    <div className="rsm-tb"><i style={{ width: (100 - d.fala.pct) + '%' }}>César {100 - d.fala.pct}%</i><u style={{ width: d.fala.pct + '%' }}>Eu {d.fala.pct}%</u></div></div>;
}
const rsmRankLine = d => {
  if (!d.principal) return '🌱 Meu 2026 foi só o começo';
  const c = RSM_CAT[d.principal.id], t1 = (d.top1 || []).indexOf(d.principal.id) >= 0;
  return t1 ? `🥇 Nº 1 · ${c.tit} de toda a escola` : `${c.em} Top ${d.principal.bucket}% · que mais ${c.frase}`;
};
const rsmCardOk = (id, d) => {
  if (id === 'a') return !!(d.aulas && d.aulas.total) && !!(d.palavras || d.atividades);
  if (id === 'b') return true;
  if (id === 'c') return !!(d.evolucao || d.erro);
  if (id === 'd') return !!(d.palavras || d.expressoes);
  if (id === 'e') return true;
  return false;
};
const RSM_CARTAO_NOME = { a: 'Resumão', b: 'Clube', c: 'Jornada', d: 'Pôster de palavras', e: 'Só o ranking' };

function RsmCard({ id, d, metrica }) {
  const nome = (d.aluno && d.aluno.primeiroNome) || 'Aluno';
  const est = d.estudo, at = d.atividades, pal = d.palavras;
  const ajuste = d.estimativaCompartilhar || {};
  const aulasCompartilhar = d.aulas ? d.aulas.total + (Number(ajuste.aulasAcrescimo) || 0) : 0;
  const exerciciosCompartilhar = at ? at.respondidas + (Number(ajuste.exerciciosAcrescimo) || 0) : 0;
  const m = d.principal, P = RSM_PERSONA[d.clube] || RSM_PERSONA.none;
  if (id === 'a') {
    const tiles = [];
    if (d.aulas) tiles.push([aulasCompartilhar, 'aulas ao vivo']);
    if (ajuste.exerciciosAcrescimo && at && at.respondidas) tiles.push([rsmFmt(exerciciosCompartilhar), 'exercícios respondidos']);
    if (rsmMostraTempo(d)) tiles.push([Math.max(1, Math.round(est.minutos / 60)) + 'h', 'no app desde outubro']);
    if (d.presenca) tiles.splice(ajuste.exerciciosAcrescimo ? 2 : 1, 0, [d.presenca.sequencia, 'aulas sem faltar']);
    if (pal) tiles.push([pal.total, 'palavras novas']);
    if (!ajuste.exerciciosAcrescimo && at && at.respondidas) tiles.push([rsmFmt(at.respondidas), 'exercícios respondidos']);
    const mini = [at && at.acertoPct != null ? `🎯 ${at.acertoPct}% de acerto` : '', d.presenca ? `📅 ${d.presenca.sequencia} aulas sem faltar` : '', est ? `🔥 ${est.maiorSequencia} dias seguidos no app` : '', at && at.certas && !ajuste.exerciciosAcrescimo ? `✅ ${rsmFmt(at.certas)} exercícios certos` : ''].filter(Boolean).join(' · ');
    return <div className="rsm-sc rsm-a"><div className="rsm-gl" style={{ background: '#BEF264', opacity: .28, width: 230, height: 230, right: -80, top: -60 }} />
      <div className="rsm-brand"><span>{nome} · 2026</span><span>Meu ano em inglês</span></div>
      <h1>Meu ano em<br />inglês ✨</h1>
      <div className="rsm-tiles3">{tiles.slice(0, 3).map((t, i) => <div key={i}><b>{t[0]}</b><span>{t[1]}</span></div>)}</div>
      <RsmTalkBar d={d} />
      {pal && pal.top.length ? <><div className="rsm-sec">Minhas palavras do ano</div><ol className="rsm-top5">{pal.top.slice(0, 5).map((w, i) => <li key={w.en}><i>{i + 1}</i><b>{w.en}</b><em>{w.n}×</em></li>)}</ol></> : null}
      {mini ? <div className="rsm-mini">{mini}</div> : null}
      <div className="rsm-pill">{rsmRankLine(d)}</div>{rsmFoot()}</div>;
  }
  if (id === 'b') {
    const g4 = [];
    if (est && est.diaFavorito) g4.push([est.diaFavorito, 'dia favorito']);
    if (d.presenca) g4.unshift([d.presenca.sequencia + ' aulas', 'seguidas sem faltar']);
    if (est) g4.push([est.maiorSequencia + ' dias', 'seguidos no app']);
    if (pal && pal.top[0]) g4.push([pal.top[0].en, 'palavra do ano']);
    if (d.desafio && d.desafio.melhor) g4.push([rsmFmt(d.desafio.melhor.pontos) + ' pts', 'melhor semana']);
    return <div className="rsm-sc rsm-b"><div className="rsm-gl" style={{ background: '#F9A8D4', opacity: .35, width: 250, height: 250, left: -90, top: -80 }} />
      <div className="rsm-brand"><span>{nome} · 2026</span><span>Meu clube</span></div>
      <div className="rsm-em">{P[0]}</div><div className="rsm-k">Meu clube em 2026</div><h2>{P[1][0]}<br />{P[1][1]}</h2>
      <div className="rsm-d">{P[2]}</div><div className="rsm-tr">{P[3].map(t => <span key={t}>{t}</span>)}</div>
      {(() => { const q = rsmPorqueClube(d); return <div className="rsm-bq">{q.texto}{q.como ? <small>📏 {q.como}</small> : null}</div>; })()}
      {g4.length >= 2 ? <div className="rsm-g4">{g4.slice(0, 2).map((x, i) => <div key={i}><b>{x[0]}</b><span>{x[1]}</span></div>)}</div> : null}{rsmFoot()}</div>;
  }
  if (id === 'c') {
    const ev = d.evolucao, pts = ev ? ev.meses.map((x, i, a) => [26 + i * ((320 - 52) / Math.max(1, a.length - 1)), 112 - (x.v - 50) * 2.2]) : [];
    const marcos = [];
    if (d.aulas && d.aulas.desde) marcos.push([ajuste.aulasAcrescimo ? 'Jan' : ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'][parseInt(d.aulas.desde.slice(5, 7), 10) - 1], '1ª aula do ano']);
    if (pal) marcos.push(['Ano', `${pal.total} palavras novas`]);
    if (d.desafio && d.desafio.melhor) marcos.push(['Ano', `Melhor semana: ${rsmFmt(d.desafio.melhor.pontos)} pts`]);
    if (at && at.acertoPct != null) marcos.push(['Ano', `${at.acertoPct}% de acerto 🎯`]);
    if (d.fala) marcos.push(['Ano', `💬 Talk time: ${d.fala.pct}%${d.fala.seg ? ' (' + rsmHms(d.fala.seg) + ' de fala)' : ''}`]);
    return <div className="rsm-sc rsm-c"><div className="rsm-gl" />
      <div className="rsm-brand"><span>{nome} · 2026</span><span>Minha jornada</span></div>
      {ev ? <><h1>De {ev.deMes}<br />a {ev.paraMes} <span className="rsm-up">+{ev.ganho} pts</span></h1><div className="rsm-sec">Meu acerto nas atividades</div>
        <div className="rsm-ch"><svg viewBox="0 0 320 140"><path className="rsm-ln" d={'M' + pts.map(p => p.join(',')).join(' L')} />{pts.map((p, i) => <g key={i}><circle className="rsm-dt" cx={p[0]} cy={p[1]} r="6" /><text className="rsm-v" x={p[0]} y={p[1] - 13} textAnchor="middle">{ev.meses[i].v}%</text><text className="rsm-m" x={p[0]} y="136" textAnchor="middle">{ev.meses[i].m}</text></g>)}</svg></div></>
        : <h1>Meu ano<br />em inglês</h1>}
      {d.erro ? <><div className="rsm-sec">Um erro que virou aprendizado</div><div className="rsm-chat"><div className="rsm-o"><small>Antes</small>{d.erro.de}</div><div className="rsm-n"><small>O certo</small>{d.erro.para}</div></div></> : null}
      <div className="rsm-sec">Marcos do ano</div>
      <ul className="rsm-tl">{marcos.slice(0, 5).map((x, i) => <li key={i}><b>{x[0]}</b><i></i>{x[1]}</li>)}</ul>{rsmFoot()}</div>;
  }
  if (id === 'd') {
    const palavras = (pal ? pal.top.map(w => w.en) : []).concat(d.expressoes ? d.expressoes.top.map(c => c.chunk) : []).slice(0, 12);
    const tam = [54, 40, 40, 34, 38, 34, 29, 32, 30, 34, 27, 28];
    return <div className="rsm-sc rsm-d"><div className="rsm-brand"><span>{nome} · 2026</span><span>Minhas palavras</span></div>
      <div className="rsm-yr">2026</div><div className="rsm-sub">{pal ? `${pal.total} palavras novas` : 'Um ano de inglês'}{d.aulas ? `, ${aulasCompartilhar} aulas e um inglês bem melhor.` : '.'}</div>
      <div className="rsm-cloud">{palavras.map((w, i) => <span key={w + i} className={i % 3 === 1 ? 'rsm-p' : ''} style={{ fontSize: Math.round(tam[i % tam.length] * .9), transform: `rotate(${[-3, 2, -1, 3, -2][i % 5]}deg)` }}>{w}</span>)}</div>
      {pal && pal.top[0] ? <div className="rsm-woy"><small>Palavra do ano</small><b>{pal.top[0].en}</b><span>{pal.top[0].n}× nas aulas</span></div> : null}
      {d.erro ? <div className="rsm-fix">Adeus <s>{d.erro.de}</s> → olá <b>{d.erro.para}</b> ✓</div> : null}
      <div className="rsm-chips3">{d.fala ? <span>💬 {d.fala.pct}% talk time</span> : (d.aulas ? <span>🎓 {aulasCompartilhar} aulas</span> : null)}{d.presenca ? <span>📅 {d.presenca.sequencia} sem faltar</span> : est ? <span>🔥 {est.maiorSequencia} dias no app</span> : null}{at && at.acertoPct != null ? <span>🎯 {at.acertoPct}%</span> : null}</div>{rsmFoot()}</div>;
  }
  if (id === 'e') {
    const C = m ? RSM_CAT[m.id] : null, t1 = m && (d.top1 || []).indexOf(m.id) >= 0;
    return <div className="rsm-sc rsm-e"><div className="rsm-gl" />
      <div className="rsm-brand"><span>{nome} · 2026</span><span>Science English</span></div>
      {m ? <><div className="rsm-k">Entre TODOS os alunos<br />da Science English</div><div className="rsm-pre">{t1 ? 'Eu fui o' : 'Eu fiquei entre os'}</div>
        <div className="rsm-num">{t1 ? <>Nº&nbsp;1</> : <>{m.bucket}<i>%</i></>}</div><div className="rsm-em">{C.em}</div><div className="rsm-l">{t1 ? 'em ' + C.tit : 'que mais ' + C.frase}</div>
        <div className="rsm-ecomo">📏 {t1 ? 'Como contamos: ' + ((rsmFeito(m.id, d) || {}).como || '') : rsmComparacao(m.id, d)}</div></>
        : <><div className="rsm-k">Meu 2026 em inglês</div><div className="rsm-em" style={{ fontSize: 96, marginTop: 70 }}>🌱</div><div className="rsm-l" style={{ fontSize: 30, marginTop: 14 }}>Foi só o começo.</div>
          {d.presenca ? <div className="rsm-pre" style={{ fontWeight: 800, opacity: .9, lineHeight: 1.35, marginTop: 12 }}>{d.presenca.sequencia} aulas seguidas sem faltar.<br />Meta de 2027: mais!</div> : null}</>}
      <div className="rsm-who">{nome} · 2026 em inglês</div>
      {d.fala ? <div className="rsm-who" style={{ marginTop: 8, background: 'rgba(190,242,100,.2)' }}>💬 Talk time: {d.fala.pct}% da fala nas aulas</div> : null}{rsmFoot()}</div>;
  }
  if (id === 't1') {
    const C = RSM_CAT[metrica], v = (d.top1Valores && d.top1Valores[metrica]) || { n: 0 }, outros = (d.top1 || []).filter(x => x !== metrica && RSM_CAT[x]);
    return <div className="rsm-sc rsm-t1"><div className="rsm-rays" />
      <span className="rsm-spk" style={{ left: 34, top: 150 }}>✨</span><span className="rsm-spk" style={{ right: 38, top: 120, fontSize: 26 }}>✨</span><span className="rsm-spk" style={{ left: 62, top: 300, fontSize: 16 }}>✨</span><span className="rsm-spk" style={{ right: 54, top: 310, fontSize: 18 }}>✨</span>
      <div className="rsm-brand"><span>{nome} · 2026</span><span>Campeão</span></div>
      <div className="rsm-crown">👑</div><div className="rsm-one">1<i>º</i></div>
      <div className="rsm-lbl">Entre TODOS os alunos<br />da Science English</div>
      <div className="rsm-cat">{C.em} Nº 1 em {C.tit}</div>
      <div className="rsm-val">{(v.pre || '') + rsmFmt(v.n) + (v.suf || '')}</div>
      {(() => { const F = rsmFeito(metrica, d) || {}; return <><div className="rsm-t1txt">Parabéns, {nome}! Entre todos os alunos da Science English, {metrica === 'desafio' ? 'até o momento você está em 1º lugar entre quem mais' : v.empate ? 'você está em 1º lugar entre quem mais' : 'você foi quem mais'} <b>{F.fez}</b>.</div>
        <div className="rsm-t1hard">{F.dificil}</div><div className="rsm-t1how">📏 <b>Como contamos:</b> {F.como}</div></>; })()}
      {outros.length ? <div className="rsm-oth"><em>Também Nº 1 em</em>{outros.map(o => <span key={o}>{RSM_CAT[o].em} {RSM_CAT[o].tit}</span>)}</div> : null}{rsmFoot()}</div>;
  }
  return null;
}
function RsmSlideItem({ slide, d, cfg, i }) {
  return <div className={'rsm-img rsm-noanim rsm-ac s-' + (slide.base || slide.id)} style={{ background: slide.bg, color: slide.fg }}>
    <div className="rsm-deco">{slide.deco()}</div>
    <RsmCamada s={slide} d={d} i={i || 0} />
    <div className="rsm-slide">{slide.body({ d, still: true, ans: [null, null, null], onAnswer() {}, next() {}, share() {}, replay() {}, skipQuiz() {} })}</div></div>;
}

/* ───────── a tela ───────── */
function RsmSharePage({ d, cfg, slides, shareIds, cartoes, pick, mirror, student, ano, onBack, onClose }) {
  const porId = React.useMemo(() => {
    const o = {}; slides.forEach(s => { o[s.id] = s; });
    const extra = Number((d.estimativaCompartilhar || {}).aulasAcrescimo) || 0;
    if (extra && d.aulas) {
      const outro = { ...d, aulas: { ...d.aulas, total: d.aulas.total + extra } };
      resumoSlides(outro, cfg).forEach(s => { if ((s.id === 'aulas' || s.id === 'fim') && o[s.id]) o[s.id] = s; });
    }
    return o;
  }, [slides, d, cfg]);
  const slideKeys = shareIds.map(id => 's:' + id);
  const cardKeys = (cartoes || []).filter(id => RSM_CARTAO_NOME[id] && rsmCardOk(id, d)).map(id => 'c:' + id);
  const topKeys = ((cfg.slides || RSM_SHARE_PADRAO).indexOf('top1') >= 0 ? (d.top1 || []) : []).filter(m => RSM_CAT[m]).map(m => 't:' + m);
  const abas = [['slides', 'Slides', slideKeys], ['cards', 'Cartões', cardKeys], ['top1', '🥇 Top 1', topKeys]].filter(a => a[2].length);
  const inicial = pick === 'top1' ? 'top1' : (slideKeys.length ? 'slides' : (cardKeys.length ? 'cards' : 'top1'));
  const [aba, setAba] = React.useState(inicial);
  const keys = (abas.find(a => a[0] === aba) || abas[0] || [0, 0, []])[2];
  const [sel, setSel] = React.useState(() => new Set(pick === 'top1' ? topKeys : (slideKeys.indexOf('s:' + pick) >= 0 ? ['s:' + pick] : (keys.length ? [keys[0]] : []))));
  const [idx, setIdx] = React.useState(0);
  const [prep, setPrep] = React.useState({});              // chave → 'preparando' | 'pronto' | 'erro'
  const files = React.useRef({}), car = React.useRef(null), nodes = React.useRef({}), rodando = React.useRef(false);
  const [W, setW] = React.useState(typeof window !== 'undefined' ? window.innerWidth : 390);
  React.useEffect(() => { const f = () => setW(window.innerWidth); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  const sw = Math.round(Math.max(210, Math.min(280, Math.min(W, 480) * .68, (typeof window !== 'undefined' ? window.innerHeight : 800) * .42 * 405 / 720 * 1.0))), sc = sw / 405;

  const item = k => {
    if (k.startsWith('s:')) return porId[k.slice(2)] ? <RsmSlideItem slide={porId[k.slice(2)]} d={d} cfg={cfg} i={Math.max(0, slides.findIndex(slide => slide.id === k.slice(2)))} /> : null;
    if (k.startsWith('c:')) return <RsmCard id={k.slice(2)} d={d} />;
    return <RsmCard id="t1" d={d} metrica={k.slice(2)} />;
  };
  const rotulo = k => k.startsWith('s:') ? (porId[k.slice(2)] || {}).nome : k.startsWith('c:') ? RSM_CARTAO_NOME[k.slice(2)] : '🥇 Top 1 · ' + RSM_CAT[k.slice(2)].tit;

  // prepara os PNGs dos itens marcados, um de cada vez, antes do toque em "Compartilhar"
  React.useEffect(() => {
    const falta = [...sel].filter(k => !files.current[k] && prep[k] !== 'erro');
    if (!falta.length || rodando.current) return undefined;
    rodando.current = true; let vivo = true;
    (async () => {
      for (const k of falta) {
        if (!vivo) break;
        setPrep(p => ({ ...p, [k]: 'preparando' }));
        await new Promise(r => setTimeout(r, 120));      // deixa o item oculto desenhar
        try { const n = nodes.current[k]; files.current[k] = await rsmPng(n, `resumo-2026-${k.replace(':', '-')}.png`); if (vivo) setPrep(p => ({ ...p, [k]: 'pronto' })); }
        catch (e) { if (vivo) setPrep(p => ({ ...p, [k]: 'erro' })); }
      }
      rodando.current = false; if (vivo) setPrep(p => ({ ...p }));
    })();
    return () => { vivo = false; rodando.current = false; };
  }, [sel, prep.__k]);

  const marcar = k => setSel(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const todos = keys.length > 0 && keys.every(k => sel.has(k));
  const ix = Math.max(0, Math.min(idx, keys.length - 1));      // ao trocar de aba o idx antigo pode passar do fim da lista nova
  const n = sel.size, pronto =[...sel].every(k => prep[k] === 'pronto'), comErro = [...sel].some(k => prep[k] === 'erro');
  const onScroll = () => { const el = car.current; if (el) setIdx(Math.max(0, Math.min(keys.length - 1, Math.round(el.scrollLeft / (sw + 14))))); };
  React.useEffect(() => { if (car.current) { const pi = keys.indexOf('s:' + pick); car.current.scrollLeft = pi > 0 ? pi * (sw + 14) : 0; setIdx(Math.max(0, pi)); } }, [aba]);

  const contar = async () => { if (mirror || !student || !student.uid) return; try { const fb = await getFB(); await fb.updateDoc(fb.doc(fb.db, 'students', student.uid, 'resumo', String(ano)), { compartilhou: fb.increment(n) }); } catch (e) {} };
  const lista = () => [...sel].map(k => files.current[k]).filter(Boolean);
  const enviar = async () => {
    const fs = lista(); if (!fs.length) return;
    try {
      if (navigator.canShare && navigator.canShare({ files: fs })) { await navigator.share({ files: fs, title: 'Meu Science Highlights 2026', text: '#SciEnglish2026' }); contar(); }
      else { salvar(); rsmAviso('Este aparelho não abre o compartilhar com imagens: salvei na galeria/downloads para você postar.'); }
    } catch (e) { if (e && e.name !== 'AbortError') rsmAviso('Não consegui abrir o compartilhar. Use "Salvar imagens".'); }
  };
  const salvar = () => {
    lista().forEach((f, i) => setTimeout(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }, i * 350));
    contar();
  };

  if (!abas.length) return <div className="rsm-sp"><div className="rsm-sp-hd"><button onClick={onBack} aria-label="Voltar">‹</button><div><h2>Compartilhar meu 2026</h2><p>Ainda não há nada para compartilhar.</p></div></div></div>;
  return (
    <div className="rsm-sp" style={{ '--sw': sw + 'px', '--sc': sc }}>
      <div className="rsm-sp-hd"><button onClick={onBack} aria-label="Voltar">‹</button><div><h2>Compartilhar meu 2026</h2><p>Marque o que você quer mandar</p></div></div>
      <div className="rsm-sp-tabs">{abas.map(a => <button key={a[0]} className={a[0] === aba ? 'on' : ''} onClick={() => { setIdx(0); setAba(a[0]); }}>{a[1]}<i>{(a[2].filter(k => sel.has(k)).length ? a[2].filter(k => sel.has(k)).length + '/' : '') + a[2].length}</i></button>)}</div>
      <div className="rsm-sp-car" ref={car} onScroll={onScroll} key={aba}>
        {keys.map(k => <div key={k} className={'rsm-sp-slot' + (sel.has(k) ? ' sel' : '')}><div className="rsm-sp-cb">{item(k)}</div><button className="rsm-sp-chk" onClick={() => marcar(k)} aria-label="Marcar este item">✓</button></div>)}
      </div>
      <div className="rsm-sp-dots">{keys.map((k, i) => <i key={k} className={i === ix ? 'on' : ''} />)}</div>
      <div className="rsm-sp-cap">{keys.length ? `${ix + 1} de ${keys.length} · ${rotulo(keys[ix]) || ''}` : ''}</div>
      <div className="rsm-sp-sel"><button className={todos ? 'on' : ''} onClick={() => setSel(s => { const x = new Set(s); todos ? keys.forEach(k => x.delete(k)) : keys.forEach(k => x.add(k)); return x; })}>{todos ? '✓ Todos desta aba' : '☐ Selecionar todos desta aba'}</button><span>{n === 0 ? 'Marque uma imagem' : `${n} marcada${n > 1 ? 's' : ''} no total`}</span></div>
      <div className="rsm-sp-acts">
        <button className={'rsm-sp-go' + (n === 0 || !pronto ? ' off' : '')} onClick={enviar}>{n === 0 ? 'Escolha uma imagem' : !pronto ? (comErro ? 'Não consegui preparar' : 'Preparando…') : n === 1 ? '📤 Compartilhar' : `📤 Compartilhar ${n} imagens`}</button>
        <button className={'rsm-sp-save' + (n === 0 || !pronto ? ' off' : '')} onClick={salvar}>{n <= 1 ? '⬇️ Salvar imagem' : `⬇️ Salvar ${n} imagens`}</button>
        <div className="rsm-sp-fine">As imagens são criadas no seu celular. Nada é publicado sem você escolher.</div>
      </div>
      {/* itens marcados, em tamanho real e fora da tela: é daqui que saem os PNGs */}
      <div className="rsm-export" aria-hidden="true">{[...sel].map(k => <div key={k} ref={e => { if (e) nodes.current[k] = e.firstChild; }}>{item(k)}</div>)}</div>
    </div>
  );
}
