// Content is paired with the individual sources linked in each drug record.
const EDU = {
  _tmic: {
    title: 'fT>MIC',
    why: '<p>O índice mede a fração do último intervalo completo de manutenção em que a concentração livre ultrapassa a MIC. Os limiares experimentais de classe diferem da referência de 100% para programas de individualização em pacientes agudamente enfermos, uma sugestão condicional de certeza muito baixa.</p>',
    ref: '<a href="https://doi.org/10.1002/phar.2842">Consenso de infusão prolongada, 2023</a> · <a href="https://doi.org/10.1002/phar.70181">Consenso de individualização, 2026</a>'
  },
  _auc: {
    title: 'Exposição em 24 horas',
    why: '<p>A área sob a curva integra a exposição no tempo. A razão com a MIC também depende do microrganismo. A AUC livre considera apenas a fração não ligada. A média diária no equilíbrio pode diferir das últimas 24 horas simuladas.</p>'
  },
  _trough: {
    title: 'Vale',
    why: '<p>O vale é estimado imediatamente antes da próxima dose. A comparação com faixas de concentrações medidas é ilustrativa e não confirma que houve equilíbrio.</p>'
  },
  _cmax: {
    title: 'Pico total',
    why: '<p>A razão entre o pico total e a MIC depende do momento de amostragem. O máximo da curva pode ocorrer durante o ataque e diferir do pico de manutenção.</p>'
  },
  meropenem: {
    extra: '<p class="edu-tip">O limiar experimental de 40% difere de manter a concentração livre acima da MIC pelo intervalo inteiro. Manter a concentração acima de quatro vezes a MIC é um terceiro critério, mais exigente.</p>'
  },
  imipenem: {
    extra: '<p class="edu-tip">O volume usado aproxima os volumes de equilíbrio de 0,23 L/kg e por área de 0,28 L/kg observados em voluntários com cilastatina.</p>'
  },
  ertapenem: {
    extra: '<p class="edu-tip">A interpolação linear vai de 95% de ligação a 100 mg/L até 85% a 300 mg/L. Fora desse intervalo, mantém os extremos. É uma aproximação didática da saturação.</p>'
  },
  cefepime: {
    extra: '<p class="edu-tip">Na faixa experimental de 60–70%, o estudo de infecções não urinárias por P. aeruginosa distinguiu resultados acima de 60% daqueles iguais ou inferiores a 60%.</p>'
  },
  ceftazidime: {
    extra: '<p class="edu-tip">A ligação proteica de cerca de 10% deixa aproximadamente 90% da concentração total disponível como fração livre.</p>'
  },
  ceftazAvi: {
    extra: '<p class="edu-tip">Uma apresentação de 2,5 g contém 2 g de ceftazidima e 0,5 g de avibactam. O critério conjunto exige que ambos atinjam suas metas. Para o avibactam, o Vss de 22,2 L e a depuração de 13,1 L/h implicam meia-vida efetiva de 1,17 h, distinta da terminal de 2,71 h. Em 70 kg, Vss de 17 L e depuração de 6,86 L/h implicam meia-vida efetiva de 1,72 h, diferente da terminal de 2,76 h.</p>'
  },
  ceftriaxone: {
    extra: '<p class="edu-tip">O modelo interpola a ligação de 95% a 25 mg/L até 85% a 300 mg/L e mantém os extremos fora da faixa. A fração livre varia com a concentração.</p>'
  },
  piptazo: {
    extra: '<p class="edu-tip">O limiar crítico do tazobactam depende da enzima. No BLING III (JAMA, 2024), a mortalidade em 90 dias foi 24,9% com infusão contínua e 26,8% com intermitente de piperacilina/tazobactam ou meropenem. A diferença não foi estatisticamente significativa (p = 0,08).</p>'
  },
  ampicSulb: {
    extra: '<p class="edu-tip">A bula da associação descreve ligação de 28% para ampicilina e 38% para sulbactam. No estudo de microdiálise, os cortes para ampicilina foram >50% e >70%. Em A. baumannii resistente a carbapenêmicos, a atividade do sulbactam é decisiva.</p>'
  },
  oxacillin: {
    extra: '<p class="edu-tip">O estudo populacional em infecções estafilocócicas comparou 50% e 100% do intervalo. A distribuição e a ligação variaram entre pacientes.</p>'
  },
  vancomycin: {
    extra: '<p class="edu-tip">O consenso de 2020 considera as primeiras 24–48 h e MIC de 1 mg/L por microdiluição em caldo. Alterar a MIC muda a razão exploratória, sem mudar a AUC absoluta. Exposição acima da faixa não diagnostica toxicidade.</p>'
  },
  teicoplanin: {
    extra: '<p class="edu-tip">O consenso japonês indica evidência limitada para a faixa mais alta. O último vale simulado pode diferir do vale inicial do quarto dia. Sete dias não asseguram equilíbrio. AUC₂₄/MIC ≥900 foi uma associação observacional.</p>'
  },
  amikacin: {
    extra: '<p class="edu-tip">Na ITU complicada com isolado suscetível e múltiplas doses monitoradas, a IDSA 2026 descreve AUC₀–₂₄ de 200–300 mg·h/L ou pico ≥40 e vale <5 mg/L. Outras referências descrevem vales <2,5 mg/L em críticos e <4 mg/L na revisão australiana. Com MIC 8 mg/L, a razão clássica de 8–10 corresponderia a 64–80 mg/L.</p>'
  },
  gentamicin: {
    extra: '<p class="edu-tip">Na ITU complicada com isolado suscetível e múltiplas doses monitoradas, a IDSA 2026 descreve AUC₀–₂₄ de 80–120 mg·h/L ou pico ≥10 e vale <1 mg/L. Em críticos, o posicionamento de 2020 cita vale <0,5 mg/L. A revisão australiana cita AUC de 80–100 mg·h/L em terapia empírica de Gram-negativos com intervalos ≥24 h. Esses exemplos não abrangem sinergia.</p>'
  },
  levofloxacin: {
    extra: '<p class="edu-tip">O estudo respiratório usou exposição livre. Com ligação de 30%, fAUC₂₄/MIC de 33,7 equivale a razão total de cerca de 48,1. O estudo de pneumonia nosocomial avaliou erradicação microbiológica, com segundo agente para alguns patógenos.</p>'
  },
  ciprofloxacin: {
    extra: '<p class="edu-tip">Forrest et al. avaliaram exposição sérica em pacientes graves. Cmax total/MIC >10 foi estudado separadamente. fAUC/ECOFF muda tanto a fração quanto o denominador.</p>'
  },
  daptomycin: {
    extra: '<p class="edu-tip">A AUC₂₄/MIC tem suporte experimental. O valor >666 foi usado em modelagem de S. aureus e não define um corte para todas as espécies. O pico é descritivo.</p>'
  },
  linezolid: {
    extra: '<p class="edu-tip">Uma razão acima de 120 não diagnostica toxicidade. Importam a exposição absoluta e sua duração. O consenso de 2022 propõe vale de 2–8 mg/L e uma revisão sistemática cita 2–7 mg/L. O tempo acima da MIC de aproximadamente 85% refere-se a outro índice.</p>'
  },
  polymyxinB: {
    extra: '<p class="edu-tip">A exposição média diária em equilíbrio independe da MIC. Em uma coorte de 2025, a associação entre exposição e desfecho variou com o sítio de infecção. A faixa proposta não garante eficácia nem diagnostica lesão renal.</p>'
  },
  metronidazole: {
    extra: '<p class="edu-tip">Estudos de exposição simulada e distribuição tecidual não definem um corte plasmático universal. A exposição fecal em C. difficile não equivale à concentração plasmática IV.</p>'
  },
  amphoB_lipo: {
    extra: '<p class="edu-tip">A aproximação usa valores do primeiro dia a 5 mg/kg, Vss de 0,16 L/kg e depuração de 21 mL/h/kg. A meia-vida de 7–10 h na janela de 24 h difere da terminal de 100–153 h. O pico total inclui fármaco encapsulado.</p>'
  },
  fluconazole: {
    extra: '<p class="edu-tip">Valores pré-clínicos de 25–44 e estimativas clínicas de 55–100 dependem do estudo e do método de MIC. O alvo livre em adultos críticos com candidíase invasiva não equivale à mesma razão total.</p>'
  },
  voriconazole: {
    extra: '<p class="edu-tip">Na aspergilose, a IDSA descreve limites inferiores >1–1,5 mg/L e superiores <5–6 mg/L. FUNGINOS 2025 discute resposta a partir de 1–2 mg/L e neurotoxicidade associada a 5–5,5 mg/L. O veículo IV SBECD tem eliminação própria.</p>'
  }
};

export default EDU;
