// @ts-check

/**
 * Drug database — assembles all drug class JSONs into a single map.
 * Also exports SCENARIOS, ADV (adverse effects), and EDU (educational content).
 */

import carbapenems from './carbapenems.json';
import cephalosporins from './cephalosporins.json';
import penicillins from './penicillins.json';
import glycopeptides from './glycopeptides.json';
import aminoglycosides from './aminoglycosides.json';
import lipopeptides from './lipopeptides.json';
import oxazolidinones from './oxazolidinones.json';
import polymyxins from './polymyxins.json';
import nitroimidazoles from './nitroimidazoles.json';
import fluoroquinolones from './fluoroquinolones.json';
import antifungals from './antifungals.json';

/**
 * @typedef {import('../types/contracts.js').Drug} Drug
 * @typedef {import('../types/contracts.js').Scenario} Scenario
 */

export const D = /** @type {Record<string, Drug>} */ ({
  ...carbapenems,
  ...cephalosporins,
  ...penicillins,
  ...glycopeptides,
  ...aminoglycosides,
  ...lipopeptides,
  ...oxazolidinones,
  ...polymyxins,
  ...nitroimidazoles,
  ...fluoroquinolones,
  ...antifungals
});

/** @type {Scenario[]} */
export const SCENARIOS = [
  { l: 'Mero IE 3h', d: 'meropenem', p: { inf: 180 }, desc: 'Meropenem infusão estendida 3h' },
  { l: 'Mero IC-like q8h', d: 'meropenem', p: { inf: 480, int: 8 }, desc: 'Meropenem com infusão contínua-like ao longo do intervalo de 8h' },
  { l: 'Vanco ataque', d: 'vancomycin', p: { ld: 2000, ldc: 1, dose: 1000, int: 12 }, desc: 'Vancomicina 2g de ataque + 1g q12h' },
  { l: 'Pipe/Tazo IE', d: 'piptazo', p: { inf: 240 }, desc: 'Piperacilina-tazobactam infusão estendida 4h' },
  { l: 'Amika ODD', d: 'amikacin', p: { dose: 1500, int: 24 }, desc: 'Amicacina 1500mg q24h em dose única diária' },
  { l: 'Sepse + ARC', d: 'meropenem', p: { gfr: 160, dose: 2000, inf: 180 }, desc: 'Sepse com ARC: meropenem 2g IE 3h' },
  { l: 'DRC G4', d: 'vancomycin', p: { gfr: 20, dose: 1000, int: 24 }, desc: 'Vancomicina 1g q24h em DRC estágio 4' },
  { l: 'Teico loading', d: 'teicoplanin', p: { ldMgKg: 12, ldc: 5, ldi: 12, doseMgKg: 6, int: 24 }, desc: 'Teicoplanina 12mg/kg q12h × 5 doses + 6mg/kg q24h (Hanai 2022)' },
  { l: 'PoliB loading', d: 'polymyxinB', p: { ldMgKg: 2.5, ldc: 1, ldi: 12, doseMgKg: 1.25, int: 12, inf: 60 }, desc: 'Polimixina B loading 2.5mg/kg + 1.25mg/kg q12h em 1h (Tsuji, Pharmacotherapy 2019)' },
  { l: 'Levo 750 q24h', d: 'levofloxacin', p: { dose: 750, int: 24, inf: 90 }, desc: 'Levofloxacino 750mg q24h em 90min' },
  { l: 'Cipro Pseudo', d: 'ciprofloxacin', p: { dose: 400, int: 8, inf: 60 }, desc: 'Ciprofloxacino 400mg q8h em 1h para Pseudomonas' },
  { l: 'Fluco 800 D1', d: 'fluconazole', p: { ld: 800, ldc: 1, ldi: 24, dose: 400, int: 24 }, desc: 'Fluconazol 800mg D1 + 400mg q24h (candidemia)' },
  { l: 'Vori loading', d: 'voriconazole', p: { ldMgKg: 6, ldc: 2, ldi: 12, doseMgKg: 4, int: 12 }, desc: 'Voriconazol 6mg/kg q12h D1 + 4mg/kg q12h' }
];

export const ADV = {
  meropenem: {
    adv: '<b>Efeitos adversos:</b> Diarreia (4-5%), náusea/vômito (1-4%), cefaleia (2-3%), rash (1-3%). <i>C. difficile</i> em uso prolongado. Convulsões são raras (<0.5%) — menor risco vs. imipenem. Hepatotoxicidade transitória (↑ALT) em ~4%.',
    model: '<b>Limitações do modelo:</b> O Vd de 0,25 L/kg representa adultos saudáveis. A expansão do volume extracelular pode alterar a curva.',
    advRef: 'Linden, Drug Saf 2007; Baldwin, J Antimicrob Chemother 2008.'
  },
  imipenem: {
    adv: '<b>Efeitos adversos:</b> <span style="color:var(--rd)">Convulsões (0.4-1.5%)</span> — risco dose-dependente, maior em DRC (TFG<30), lesão SNC e doses >500mg. Náusea/vômito (3-6%), diarreia (3-4%). <i>C. difficile</i>.',
    model: '<b>Limitações do modelo:</b> A massa representa só imipenem. A cilastatina reduz sua degradação renal e não recebe curva própria.',
    advRef: 'Calandra, Am J Med 1988; Norrby, J Antimicrob Chemother 1999.'
  },
  ertapenem: {
    adv: '<b>Efeitos adversos:</b> Diarreia (5-10%), infusional (3-5%), cefaleia (5-7%). Convulsões raras (<0.5%). <span style="color:var(--am)">Hipoalbuminemia pode alterar a fração livre e a depuração. O simulador não individualiza a ligação pela albumina.</span>',
    model: '<b>Limitações do modelo:</b> Ligação aproximada entre 95% e 85%. Os 38% excretados inalterados não reproduzem o aumento observado de 4,4 vezes na exposição livre em disfunção renal importante.',
    advRef: 'Majumdar, AAC 2002; Nix, AAC 2004.'
  },
  cefepime: {
    adv: '<b>Efeitos adversos:</b> <span style="color:var(--rd)">Neurotoxicidade (3-15%): encefalopatia, mioclonias, status epilepticus não-convulsivo (NCSE)</span> — correlaciona-se com vale >20 mg/L e acúmulo por DRC. Rash (1-4%), diarreia (2%), <i>C. difficile</i>. EEG é o padrão-ouro para diagnóstico de NCSE por cefepima.',
    model: '<b>Limitações do modelo:</b> Vd de 18,2 L em 70 kg. A distribuição pode diferir em doença crítica.',
    advRef: 'Payne, Clin Infect Dis 2017 (neurotoxicidade); Fugate, Neurology 2013.'
  },
  ceftazidime: {
    adv: '<b>Efeitos adversos:</b> Rash e prurido (2%), diarreia (1-2%), náusea (<1%). Neurotoxicidade rara em doses muito altas ou DRC grave. Eosinofilia transitória (5%). <i>C. difficile</i> em uso prolongado.',
    model: '<b>Limitações do modelo:</b> O Vd de 0,21 L/kg representa voluntários saudáveis. Em trauma crítico observou-se 0,32 L/kg em média.',
    advRef: 'Richards, J Antimicrob Chemother 1985.'
  },
  ceftazAvi: {
    adv: '<b>Efeitos adversos:</b> Semelhantes à ceftazidima isolada. Diarreia (3-8%), náusea (5-7%), vômito (2-4%), cefaleia (3%). Vigilância para <i>C. difficile</i>. Seroconversão de Coombs direto positivo em até 11% (sem hemólise clínica).',
    model: '<b>Limitações do modelo:</b> A curva principal representa ceftazidima (80% da dose). O critério conjunto avalia também o avibactam livre acima de 1 mg/L por pelo menos 50% do intervalo.',
    advRef: 'Shields, AAC 2017; Mazuski, Clin Infect Dis 2016.'
  },
  ceftriaxone: {
    adv: '<b>Efeitos adversos:</b> Lama biliar/colelitíase (pseudolitíase) por precipitação de sal de cálcio (até 25% em doses altas por >14 dias). <span style="color:var(--rd)">NUNCA coadministrar com soluções contendo cálcio IV em neonatos (precipitação fatal).</span> Diarreia (3%), rash (1-2%), eosinofilia. Anemia hemolítica imunomediada rara.',
    model: '<b>Limitações do modelo:</b> Ligação aproximada entre 95% e 85%. A curva plasmática não mede exposição liquórica.',
    advRef: 'Schaad, Pediatr Infect Dis J 1990; Ito, Int J Clin Pharm 2021.'
  },
  piptazo: {
    adv: '<b>Efeitos adversos:</b> Diarreia (7-11%), <i>C. difficile</i>, náusea (3%). <span style="color:var(--am)">Nefrotoxicidade quando associada a vancomicina</span> — risco ~3× maior de IRA vs. vancomicina isolada ou vancomicina + cefepima (Luther, Clin Infect Dis 2018). Hipocalemia (1-3%), trombocitopenia rara. Reação de Jarisch-Herxheimer em sífilis.',
    model: '<b>Limitações do modelo:</b> Resultado parcial. A curva usa 8/9 da massa da associação e não mede a exposição ao tazobactam.',
    advRef: 'Luther, Clin Infect Dis 2018; Hayashi, Int J Antimicrob Agents 2020.'
  },
  ampicSulb: {
    adv: '<b>Efeitos adversos:</b> Diarreia (6-9%), rash (2-5%), dor no local de infusão. Nefrite intersticial rara. Em doses altas, convulsões são possíveis (classe penicilina). Reação alérgica cruzada com outras penicilinas.',
    model: '<b>Limitações do modelo:</b> Resultado parcial. A curva usa 2/3 da massa da associação e não mede a exposição ao sulbactam.',
    advRef: 'Betrosian, Intensive Care Med 2008; Oliveira, AAC 2020.'
  },
  oxacillin: {
    adv: '<b>Efeitos adversos:</b> <span style="color:var(--am)">Hepatotoxicidade (↑ALT/AST em 1-5%)</span> — mais frequente que outras penicilinas. Nefrite intersticial (rara mas dose-dependente). Flebite no local de infusão. Neutropenia em uso prolongado (>14 dias). Reação alérgica cruzada com penicilinas.',
    model: '<b>Limitações do modelo:</b> A ligação de 93% representa uma hipótese alta. Com 86% de ligação, a fração livre duplicaria. O coeficiente renal de 45% é incerto.',
    advRef: 'Marik, Drug Saf 1998; Nauta, Clin Pharmacol Ther 1974.'
  },
  vancomycin: {
    adv: '<b>Efeitos adversos:</b> <span style="color:var(--rd)">Nefrotoxicidade (5-25%)</span> — correlaciona-se com exposição elevada e uso concomitante com pipe/tazo ou aminoglicosídeos. Síndrome do Homem Vermelho (infusão rápida <60min — libera histamina, não é alergia). Ototoxicidade rara. Neutropenia em uso >14 dias (2%). Trombocitopenia imunomediada.',
    model: '<b>Limitações do modelo:</b> O modelo privilegia a exposição total. A distribuição inicial em múltiplos compartimentos pode alterar o pico.',
    advRef: 'Rybak, Am J Health-Syst Pharm 2020; Lodise, Clin Infect Dis 2009; Luther, Clin Infect Dis 2018.'
  },
  teicoplanin: {
    adv: '<b>Efeitos adversos:</b> Nefrotoxicidade menor que vancomicina (<5%). Ototoxicidade rara. Rash (3-5%), febre (3%), trombocitopenia (2%). Elevação de aminotransferases (2-3%).',
    model: '<b>Limitações do modelo:</b> A meia-vida efetiva de 70 h aproxima a depuração. A meia-vida terminal observada com coleta prolongada é de 100–170 h.',
    advRef: 'Wilson, Clin Pharmacokinet 2000; Hanai, J Antimicrob Chemother 2022.'
  },
  amikacin: {
    adv: '<b>Efeitos adversos:</b> <span style="color:var(--rd)">Nefrotoxicidade (5-15%)</span> — associação com exposição prolongada e acúmulo. Reversível na maioria dos casos. <span style="color:var(--rd)">Ototoxicidade vestibular e coclear</span> — pode ser irreversível, correlaciona-se com AUC cumulativa. Bloqueio neuromuscular em doses muito altas (raro). Monitorar creatinina e audiometria.',
    model: '<b>Limitações do modelo:</b> O pico depende do instante de coleta. A depuração implícita em 70 kg é 81 mL/min, frente a 100 mL/min na população da bula.',
    advRef: 'Taccone, Crit Care Med 2010; Bartal, J Antimicrob Chemother 2003.'
  },
  gentamicin: {
    adv: '<b>Efeitos adversos:</b> <span style="color:var(--rd)">Nefrotoxicidade (5-15%)</span> e <span style="color:var(--rd)">ototoxicidade (vestibular > coclear)</span> — mesmos mecanismos que amicacina. Risco aumenta com duração >5-7 dias, uso concomitante de furosemida ou AINE. Bloqueio neuromuscular (raro, agravado por miastenia gravis).',
    model: '<b>Limitações do modelo:</b> A meia-vida dominante de 2,5 h não representa a liberação renal tardia. A depuração implícita é 1,16 mL/min/kg, frente a 0,73 na monografia.',
    advRef: 'Barclay, AAC 1999; Cosgrove, Clin Infect Dis 2009.'
  },
  daptomycin: {
    adv: '<b>Efeitos adversos:</b> <span style="color:var(--am)">Rabdomiólise/miopatia (2-7%)</span> — monitorar CPK semanalmente, suspender se CPK >5-10× LSN ou sintomático. Neuropatia periférica (rara). Pneumonia eosinofílica (rara, <1%). <span style="color:var(--rd)">Sem indicação para pneumonia</span> — inativada por surfactante pulmonar.',
    model: '<b>Limitações do modelo:</b> Os 52% representam atividade microbiológica recuperada na urina, uma aproximação da fração renal.',
    advRef: 'Dvorchik, J Clin Pharmacol 2003; Dare, Ann Pharmacother 2018 (eosinofílica).'
  },
  linezolid: {
    adv: '<b>Efeitos adversos:</b> <span style="color:var(--am)">Trombocitopenia (2-10%)</span> — dose e tempo-dependente, risco aumenta após 14 dias e com exposição elevada. Neuropatia periférica e óptica em uso >28 dias. Acidose láctica (rara, inibição mitocondrial). <span style="color:var(--am)">Síndrome serotoninérgica com ISRS/IMAO</span> — contraindicação relativa com ISRS.',
    model: '<b>Limitações do modelo:</b> A referência em 70 kg usa Vd de 49 L e depuração de 123 mL/min. Há variabilidade que o modelo linear não capta.',
    advRef: 'Brier, Antimicrob Agents Chemother 2003; Cattaneo, J Antimicrob Chemother 2013.'
  },
  polymyxinB: {
    adv: '<b>Efeitos adversos:</b> <span style="color:var(--rd)">Nefrotoxicidade (20-60%)</span> — principal limitante, mecanismo: lesão tubular direta. Correlaciona-se com AUCss >100 mg·h/L e uso >14 dias. Neurotoxicidade: parestesias faciais/periorais (25-30%), bloqueio neuromuscular (raro). Broncoespasmo e pigmentação cutânea em uso prolongado.',
    model: '<b>Limitações do modelo:</b> Sandri et al. observaram recuperação urinária mediana de 4,04% e associação desprezível entre depuração e função renal. A depuração simulada independe da TFG.',
    advRef: 'Rigatto, Crit Care 2015 (nefrotoxicidade); Tsuji, Pharmacotherapy 2019.'
  },
  metronidazole: {
    adv: '<b>Efeitos adversos:</b> Neuropatia periférica (em uso >4 semanas). Gosto metálico (12%), náusea (5-10%). <span style="color:var(--am)">Reação dissulfiram-like com álcool</span> — evitar álcool durante e até 48h após. Neurotoxicidade central (convulsões, encefalopatia cerebelar) em doses altas ou uso prolongado — geralmente reversível. Neutropenia rara.',
    model: '<b>Limitações do modelo:</b> A curva omite o metabólito hidroxi ativo. A ligação de 15% é ilustrativa e varia entre fontes.',
    advRef: 'Lamp, Clin Pharmacokinet 1999; Kuriyama, J Antimicrob Chemother 2011.'
  },
  levofloxacin: {
    adv: '<b>Efeitos adversos:</b> <span style="color:var(--am)">Tendinopatia/ruptura de tendão de Aquiles</span> (0.1-0.4% — risco 3-4× maior com corticoides, idade >60 anos, transplantados). Prolongamento QTc dose-dependente — evitar com outros prolongadores de QTc. Neuropatia periférica (pode ser irreversível). Disglicemia (hipo e hiperglicemia). Distúrbios psiquiátricos (insônia, confusão). Fotossensibilidade. <span style="color:var(--am)">FDA black box warning (2016): efeitos adversos incapacitantes e potencialmente irreversíveis.</span>',
    model: '<b>Limitações do modelo:</b> O cenário IV repetido de 750 mg usa Vd de 80 L e depuração de 126 mL/min em 70 kg.',
    advRef: 'Fish, Pharmacotherapy 2001; Bidell, Expert Opin Drug Saf 2016 (tendão).'
  },
  ciprofloxacin: {
    adv: '<b>Efeitos adversos:</b> Semelhantes ao levofloxacino: <span style="color:var(--am)">tendinopatia, neuropatia periférica, prolongamento QTc</span>. Adicionalmente: cristalúria em pH urinário alcalino (manter hidratação). Fotossensibilidade (maior que levofloxacino).',
    model: '<b>Limitações do modelo:</b> A depuração de 35 L/h com Vd de 175 L em 70 kg implica meia-vida efetiva de 3,47 h. A terminal da bula IV é de 5–6 h. O pico inicial é aproximado.',
    advRef: 'Forrest, AAC 1993; Lipman, Clin Pharmacokinet 1999.'
  },
  amphoB_lipo: {
    adv: '<b>Efeitos adversos:</b> <span style="color:var(--am)">Nefrotoxicidade (10-25%)</span> — menor que desoxicolato, mas ainda significativa em cursos prolongados. Reações infusionais: febre, calafrios, hipotensão. Hipocalemia (30-40%), hipomagnesemia (15-20%). Hepatotoxicidade rara.',
    model: '<b>Limitações do modelo:</b> Curva total ilustrativa. A encapsulação impede calcular concentração livre por ligação proteica simples. A formulação apresenta cinética não linear.',
    advRef: 'Walsh, AAC 1998; Hamill, Clin Infect Dis 2013; Laniado-Laborín, Rev Iberoam Micol 2009.'
  },
  fluconazole: {
    adv: '<b>Efeitos adversos:</b> Hepatotoxicidade (1-7% — ↑ALT/AST), rara hepatite fulminante. Náusea (4-7%), cefaleia (2-5%), rash (2%). Prolongamento QTc (dose-dependente, principalmente >800mg/dia). <span style="color:var(--am)">Interações por inibição de CYP2C9, CYP2C19 e CYP3A4</span> — interage com varfarina (↑INR), fenitoína, ciclosporina, tacrolimus, opioides, e dezenas de outros fármacos.',
    model: '<b>Limitações do modelo:</b> A fração livre de 89% difere dos 80% recuperados inalterados na urina.',
    advRef: 'Brammer, Eur J Clin Microbiol 1990; Andes, AAC 2003; Rex, CID 1997.'
  },
  voriconazole: {
    adv: '<b>Efeitos adversos:</b> <span style="color:var(--rd)">Distúrbios visuais (30%)</span> — fotopsia, visão turva, percepção alterada de cores (transitório, dose-dependente). Hepatotoxicidade (10-15% — ↑ALT, raro fulminante) — monitorar provas hepáticas. <span style="color:var(--rd)">Neurotoxicidade associada a concentrações elevadas</span> — alucinações, encefalopatia, ataxia. Fotossensibilidade intensa (uso >6 meses: risco de carcinoma espinocelular). Periostite com fluorose em uso >12 meses. Prolongamento QTc.',
    model: '<b>Limitações do modelo:</b> O metabolismo é saturável. A meia-vida de 6 h vem de 200 mg por via oral. A aproximação linear não prevê o acúmulo IV.',
    advRef: 'Pascual, Clin Infect Dis 2008; Patterson, Clin Infect Dis 2016; Dolton, Antimicrob Agents Chemother 2012.'
  }
};

export { default as EDU } from './educContent.js';
