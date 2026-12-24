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
  { l: 'Mero IE 3h', d: 'meropenem', p: { inf: 180 }, desc: 'Meropenem em infusão estendida de 3 h' },
  { l: 'Mero IC-like q8h', d: 'meropenem', p: { inf: 480, int: 8 }, desc: 'Meropenem em infusão sem pausa, com troca de bolsa a cada 8 h' },
  { l: 'Vanco ataque', d: 'vancomycin', p: { ld: 2000, ldc: 1, ldInf: 240, dose: 1000, int: 12, inf: 120 }, desc: 'Vancomicina com ataque de 2 g em 4 h e manutenção de 1 g em 2 h a cada 12 h' },
  { l: 'Pipe/Tazo IE', d: 'piptazo', p: { inf: 240 }, desc: 'Piperacilina e tazobactam em infusão estendida de 4 h' },
  { l: 'Amika ODD', d: 'amikacin', p: { dose: 1500, int: 24 }, desc: 'Amicacina em dose fixa de 1.500 mg a cada 24 h' },
  { l: 'Sepse + ARC', d: 'meropenem', p: { gfr: 160, dose: 2000, inf: 180 }, desc: 'Meropenem em sepse com depuração aumentada (ARC) simulada, 2 g em 3 h' },
  { l: 'Vanco renal 20', d: 'vancomycin', p: { gfr: 20, dose: 1000, int: 24, inf: 120 }, desc: 'Vancomicina, 1 g em 2 h a cada 24 h com função renal simulada de 20 mL/min' },
  { l: 'Teico loading', d: 'teicoplanin', p: { ldMgKg: 12, ldc: 5, ldi: 12, doseMgKg: 6, int: 24 }, desc: 'Acúmulo de teicoplanina com 5 ataques de 12 mg/kg a cada 12 h e manutenção de 6 mg/kg a cada 24 h' },
  { l: 'PoliB loading', d: 'polymyxinB', p: { ldMgKg: 2.5, ldc: 1, ldi: 12, doseMgKg: 1.25, int: 12, inf: 60 }, desc: 'Polimixina B com ataque de 2,5 mg/kg e manutenção de 1,25 mg/kg a cada 12 h, em 1 h' },
  { l: 'Levo 750 q24h', d: 'levofloxacin', p: { dose: 750, int: 24, inf: 90 }, desc: 'Levofloxacino, 750 mg a cada 24 h em 90 min' },
  { l: 'Cipro Pseudo', d: 'ciprofloxacin', p: { dose: 400, int: 8, inf: 60 }, desc: 'Ciprofloxacino, 400 mg em 1 h a cada 8 h no exemplo de Pseudomonas' },
  { l: 'Fluco 800 D1', d: 'fluconazole', p: { ld: 800, ldc: 1, ldi: 24, dose: 400, int: 24, inf: 60 }, desc: 'Fluconazol, 800 mg no primeiro dia e depois 400 mg a cada 24 h, em 1 h (Zoltec IV)' }
];

export const ADV = {
  meropenem: {
    adv: '<b>Efeitos adversos:</b> Diarreia, náusea, vômitos, cefaleia e erupções cutâneas. Também podem ocorrer colite por <i>C. difficile</i>, convulsões e elevação de enzimas hepáticas.',
    model: '<b>Limitações do modelo:</b> O Vd de 0,25 L/kg representa adultos saudáveis. A expansão do volume extracelular pode alterar a curva.',
    advRef: 'Ficha técnica do meropenem, §4.8.'
  },
  imipenem: {
    adv: '<b>Efeitos adversos:</b> Convulsões, com maior risco em disfunção renal ou doença neurológica. Náusea, vômitos, diarreia e infecção por <i>C. difficile</i>.',
    model: '<b>Limitações do modelo:</b> A massa representa só imipenem. A cilastatina reduz sua degradação renal e não recebe curva própria.',
    advRef: 'Bula de Primaxin IV, §§5–6.'
  },
  ertapenem: {
    adv: '<b>Efeitos adversos:</b> Diarreia, reações no local de infusão, cefaleia e convulsões.',
    model: '<b>Limitações do modelo:</b> Ligação aproximada entre 95% e 85%. Os 38% excretados inalterados não reproduzem o aumento observado de 4,4 vezes na exposição livre em disfunção renal importante.',
    advRef: 'Bula de Invanz, §§5–6.'
  },
  cefepime: {
    adv: '<b>Efeitos adversos:</b> Encefalopatia, mioclonias e crises não convulsivas. Vales acima de 20 mg/L foram associados a maior risco de neurotoxicidade. Também podem ocorrer erupções cutâneas e diarreia por <i>C. difficile</i>.',
    model: '<b>Limitações do modelo:</b> Vd de 18,2 L em 70 kg. A distribuição pode diferir em doença crítica.',
    advRef: 'Bula da cefepima, §§5–6. Revisão sistemática de 2022 sobre neurotoxicidade.'
  },
  ceftazidime: {
    adv: '<b>Efeitos adversos:</b> Erupções cutâneas, prurido, diarreia, náusea, eosinofilia e colite por <i>C. difficile</i>. A disfunção renal pode favorecer acúmulo e neurotoxicidade.',
    model: '<b>Limitações do modelo:</b> O Vd de 0,21 L/kg representa voluntários saudáveis. Em trauma crítico observou-se 0,32 L/kg em média.',
    advRef: 'Ficha técnica de ceftazidima, §§4.4 e 4.8.'
  },
  ceftazAvi: {
    adv: '<b>Efeitos adversos:</b> Diarreia, náusea, vômitos, cefaleia e infecção por <i>C. difficile</i>. A frequência de conversão do teste de Coombs direto variou conforme a infecção nos ensaios clínicos.',
    model: '<b>Limitações do modelo:</b> A curva principal representa os 80% de ceftazidima. A curva do avibactam usa os outros 20%. A mudança da MIC da associação afeta só a comparação da ceftazidima.',
    advRef: 'Bula de AVYCAZ, §§5–6.'
  },
  ceftriaxone: {
    adv: '<b>Efeitos adversos:</b> Lama biliar, diarreia, erupções cutâneas, eosinofilia e, raramente, anemia hemolítica imunomediada. Em neonatos, a precipitação com cálcio IV pode ser fatal.',
    model: '<b>Limitações do modelo:</b> Ligação aproximada entre 95% e 85%. A curva plasmática não mede exposição liquórica.',
    advRef: 'Bula da ceftriaxona, advertências e reações adversas.'
  },
  piptazo: {
    adv: '<b>Efeitos adversos:</b> Diarreia, infecção por <i>C. difficile</i>, náusea, hipocalemia e trombocitopenia. Estudos observacionais associaram o uso com vancomicina a maior chance de lesão renal aguda. O ensaio ACORN comparou piperacilina/tazobactam com cefepima e não encontrou diferença significativa no desfecho de lesão renal ou morte.',
    model: '<b>Limitações do modelo:</b> Resultado parcial. A curva usa 8/9 da massa da associação e não mede a exposição ao tazobactam.',
    advRef: 'Bula de Zosyn. <a href="https://pubmed.ncbi.nlm.nih.gov/29088001/">Luther, Critical Care Medicine, 2018</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/37837651/">ACORN, JAMA, 2023</a>.'
  },
  ampicSulb: {
    adv: '<b>Efeitos adversos:</b> Diarreia, erupções cutâneas, dor no local de infusão, nefrite intersticial, convulsões e reações de hipersensibilidade.',
    model: '<b>Limitações do modelo:</b> Resultado parcial. A curva usa 2/3 da massa da associação e não mede a exposição ao sulbactam.',
    advRef: 'Bula de Unasyn, advertências e reações adversas.'
  },
  oxacillin: {
    adv: '<b>Efeitos adversos:</b> Hepatotoxicidade, nefrite intersticial, flebite no local de infusão, neutropenia em uso prolongado e reação alérgica cruzada com outras penicilinas.',
    model: '<b>Limitações do modelo:</b> A ligação de 93% é uma aproximação. Os estudos não sustentam um coeficiente único de correção renal.',
    advRef: 'Bula IV da oxacilina, reações adversas renais.'
  },
  vancomycin: {
    adv: '<b>Efeitos adversos:</b> Nefrotoxicidade associada a maior exposição. Infusões rápidas podem causar rubor, prurido e hipotensão. Também podem ocorrer ototoxicidade, neutropenia e trombocitopenia.',
    model: '<b>Limitações do modelo:</b> O modelo privilegia a exposição total. A distribuição inicial em múltiplos compartimentos pode alterar o pico.',
    advRef: 'Vancocina CP, bula brasileira, §§8–9. Rybak, American Journal of Health-System Pharmacy, 2020.'
  },
  teicoplanin: {
    adv: '<b>Efeitos adversos:</b> Nefrotoxicidade, ototoxicidade, erupções cutâneas, febre, trombocitopenia e elevação das aminotransferases. A frequência de lesão renal varia com o esquema e a população.',
    model: '<b>Limitações do modelo:</b> A meia-vida efetiva de 70 h aproxima a depuração. A meia-vida terminal observada com coleta prolongada é de 100–170 h.',
    advRef: 'Monografia de teicoplanina, §4.8. Hanai, Journal of Antimicrobial Chemotherapy, 2022.'
  },
  amikacin: {
    adv: '<b>Efeitos adversos:</b> Nefrotoxicidade associada a exposição prolongada e acúmulo. A ototoxicidade vestibular e coclear pode ser irreversível. Também pode ocorrer bloqueio neuromuscular.',
    model: '<b>Limitações do modelo:</b> O pico depende do instante de coleta. A depuração implícita em 70 kg é 81 mL/min, frente a 100 mL/min na população da bula.',
    advRef: 'Bula IV de amicacina, advertências e reações adversas.'
  },
  gentamicin: {
    adv: '<b>Efeitos adversos:</b> Nefrotoxicidade, ototoxicidade vestibular e coclear e bloqueio neuromuscular. A exposição prolongada e outros fármacos nefrotóxicos podem aumentar o risco renal.',
    model: '<b>Limitações do modelo:</b> A meia-vida dominante de 2,5 h não representa a liberação renal tardia. A depuração implícita é 1,16 mL/min/kg, frente a 0,73 na monografia.',
    advRef: 'Ficha técnica de gentamicina, §§4.4–4.8.'
  },
  daptomycin: {
    adv: '<b>Efeitos adversos:</b> Miopatia, elevação da creatina fosfoquinase (CPK), rabdomiólise, neuropatia periférica e pneumonia eosinofílica. O surfactante pulmonar inativa a daptomicina.',
    model: '<b>Limitações do modelo:</b> Os 52% representam atividade microbiológica recuperada na urina, uma aproximação da fração renal.',
    advRef: '<a href="https://accordfarma.com.br/bulas/Daptomicina_Bula_Profissional_04.2023.pdf#page=22">Daptomicina, bula brasileira</a> · Bula dos EUA, §§5.2–5.4.'
  },
  linezolid: {
    adv: '<b>Efeitos adversos:</b> Trombocitopenia, especialmente em tratamentos prolongados. Neuropatia periférica e óptica, acidose láctica e síndrome serotoninérgica em associação com agentes serotoninérgicos.',
    model: '<b>Limitações do modelo:</b> A referência em 70 kg usa Vd de 49 L e depuração de 123 mL/min. Há variabilidade que o modelo linear não capta.',
    advRef: 'Bula de Zyvox, §§5–6.'
  },
  polymyxinB: {
    adv: '<b>Efeitos adversos:</b> Nefrotoxicidade, parestesias faciais, bloqueio neuromuscular, broncoespasmo e pigmentação cutânea. O risco renal pode aumentar com a exposição.',
    model: '<b>Limitações do modelo:</b> Sandri et al. observaram recuperação urinária mediana de 4,04% e associação desprezível entre depuração e função renal. A depuração simulada independe da TFG.',
    advRef: 'Consenso internacional de polimixinas, 2019.'
  },
  metronidazole: {
    adv: '<b>Efeitos adversos:</b> Gosto metálico, náusea, neuropatia periférica, convulsões, encefalopatia e neutropenia. As bulas descrevem possível interação com álcool e divergem no período de precaução.',
    model: '<b>Limitações do modelo:</b> A curva omite o metabólito hidroxi ativo. A ligação de 15% é ilustrativa e varia entre fontes.',
    advRef: '<a href="https://uploads.consultaremedios.com.br/drug_leaflet/pro/Bula-Flagyl-Injetavel-Profissional-Consulta-Remedios.pdf#page=3">Flagyl IV, bula brasileira, advertências</a> · Monografia britânica, §§4.4–4.5.'
  },
  levofloxacin: {
    adv: '<b>Efeitos adversos:</b> Tendinopatia e ruptura de tendão, prolongamento do QT, neuropatia periférica, alterações glicêmicas, insônia, confusão e fotossensibilidade. Alguns efeitos podem ser incapacitantes ou irreversíveis.',
    model: '<b>Limitações do modelo:</b> O cenário IV repetido de 750 mg usa Vd de 80 L e depuração de 126 mL/min em 70 kg.',
    advRef: 'Bula IV de levofloxacino, §§5–6.'
  },
  ciprofloxacin: {
    adv: '<b>Efeitos adversos:</b> Tendinopatia, neuropatia periférica, prolongamento do QT, cristalúria e fotossensibilidade.',
    model: '<b>Limitações do modelo:</b> A depuração de 35 L/h com Vd de 175 L em 70 kg implica meia-vida efetiva de 3,47 h. A terminal da bula IV é de 5–6 h. O pico inicial é aproximado.',
    advRef: 'Ficha técnica de ciprofloxacino, §§4.4 e 4.8.'
  },
  amphoB_lipo: {
    adv: '<b>Efeitos adversos:</b> Nefrotoxicidade, hipocalemia, hipomagnesemia e alterações hepáticas. Podem ocorrer febre, calafrios e hipotensão durante a infusão.',
    model: '<b>Limitações do modelo:</b> Curva total ilustrativa. A encapsulação impede calcular concentração livre por ligação proteica simples. A formulação apresenta cinética não linear.',
    advRef: 'Bula da anfotericina B lipossomal, reações adversas.'
  },
  fluconazole: {
    adv: '<b>Efeitos adversos:</b> Hepatotoxicidade, náusea, cefaleia, erupções cutâneas e prolongamento do QT. A inibição de CYP2C9, CYP2C19 e CYP3A4 favorece interações medicamentosas.',
    model: '<b>Limitações do modelo:</b> A fração livre de 89% difere dos 80% recuperados inalterados na urina.',
    advRef: 'Zoltec, bula brasileira, §§5–6 e 9.'
  }
};

export { default as EDU } from './educContent.js';
