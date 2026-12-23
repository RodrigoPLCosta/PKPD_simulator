// Content is paired with the sources linked in each drug record.
const EDU = {
  _tmic: {
    title: 'fT>MIC',
    why: '<p>O índice mede a porcentagem do último intervalo completo de manutenção em que a concentração livre supera a MIC. O tempo em igualdade não conta. Os alvos experimentais de classe simplificam a relação entre exposição e resposta.</p>'
  },
  _auc: {
    title: 'Exposição em 24 horas',
    why: '<p>A AUC₂₄ soma a exposição nas 24 h a partir da última dose de manutenção com esse período completo. Inclui o resíduo de doses anteriores e as doses seguintes. A razão AUC₂₄/MIC é expressa em horas. O prefixo f indica exposição livre.</p>'
  },
  _trough: {
    title: 'Vale',
    why: '<p>O vale é a concentração antes de uma nova dose, após uma pausa. Uma infusão sem interrupção não tem esse vale.</p>'
  },
  _cmax: {
    title: 'Pico total',
    why: '<p>O máximo da curva pode ocorrer durante o ataque. A concentração na hora da coleta depende também da duração da infusão e do tempo desde o seu término.</p>'
  },
  meropenem: {
    extra: '<p class="edu-tip">O alvo de 40% representa a classe dos carbapenêmicos. A concentração no plasma não determina a exposição no líquor. A curva não verifica a estabilidade da solução durante infusões prolongadas ou sem pausa.</p>'
  },
  imipenem: {
    extra: '<p class="edu-tip">O volume usado fica entre os volumes de equilíbrio de 0,23 L/kg e por área de 0,28 L/kg observados em voluntários com cilastatina.</p>'
  },
  ertapenem: {
    extra: '<p class="edu-tip">A interpolação linear vai de 95% de ligação a 100 mg/L até 85% a 300 mg/L. Fora desse intervalo, mantém os extremos. A curva não individualiza a ligação pela albumina.</p>'
  },
  cefepime: {
    extra: '<p class="edu-tip">A referência de classe inclui exatamente 60% do intervalo. Alcançá-la não exclui acúmulo ou risco de neurotoxicidade.</p>'
  },
  ceftazidime: {
    extra: '<p class="edu-tip">A ligação proteica de 10% deixa cerca de 90% da concentração total como fração livre. A ceftazidima isolada usa o alvo das cefalosporinas.</p>'
  },
  ceftazAvi: {
    extra: '<p class="edu-tip">Em 2,5 g há 2 g de ceftazidima e 0,5 g de avibactam. O ensaio da MIC da associação fixa o avibactam em 4 mg/L. Na curva, o limiar do inibidor é 1 mg/L livre. Cada componente precisa superar seu limiar por pelo menos metade do mesmo intervalo. Os períodos podem ser diferentes. Uma curva individual não estima a probabilidade de atingir o alvo na população.</p><p>Em 70 kg, a ceftazidima tem volume de 17 L e depuração de 6,86 L/h. Para o avibactam, são 22,2 L e 13,1 L/h. As meias-vidas efetivas de 1,72 e 1,17 h diferem das terminais publicadas de 2,76 e 2,71 h, respectivamente.</p>'
  },
  ceftriaxone: {
    extra: '<p class="edu-tip">O modelo interpola a ligação de 95% a 25 mg/L até 85% a 300 mg/L e mantém os extremos fora da faixa. A fração livre varia com a concentração.</p>'
  },
  piptazo: {
    extra: '<p class="edu-tip">O limiar do tazobactam depende da enzima. No BLING III (JAMA, 2024), a mortalidade em 90 dias foi 24,9% com infusão contínua e 26,8% com intermitente de piperacilina/tazobactam ou meropenem. A diferença não foi estatisticamente significativa (p = 0,08).</p>'
  },
  ampicSulb: {
    extra: '<p class="edu-tip">A bula da associação descreve ligação de 28% para ampicilina e 38% para sulbactam. O índice plasmático da ampicilina não avalia a atividade do sulbactam contra A. baumannii.</p>'
  },
  oxacillin: {
    extra: '<p class="edu-tip">A ligação de 93% deixa 7% de fração livre. Com a mediana de 86% de ligação observada no estudo populacional, a fração livre dobraria.</p>'
  },
  vancomycin: {
    extra: '<p class="edu-tip">O índice AUC₂₄/MIC fundamenta a referência para MRSA grave. A faixa de 400–600 mg·h/L se aplica à área total, com MIC de 1 mg/L por microdiluição em caldo. Uma área maior não diagnostica toxicidade.</p><p>A bula de Vancocina CP indica 1 g em 2 h, até 10 mg/min e duração mínima de 60 min. O atalho simula 2 g em 4 h por extrapolação da velocidade de 1 g em 2 h. O modelo não avalia diluição nem compatibilidade.</p>'
  },
  teicoplanin: {
    extra: '<p class="edu-tip">O índice é AUC₂₄/MIC. A comparação usa o vale total antes da primeira dose do quarto dia em MRSA não complicado. O último vale da curva pode ser diferente. O atalho com cinco ataques de 12 mg/kg ilustra acúmulo e não corresponde ao esquema estudado para a faixa de 15–30 mg/L.</p>'
  },
  amikacin: {
    extra: '<p class="edu-tip">Em adultos críticos, a coleta ocorre 30 min após o fim da infusão de manutenção. O alvo ≥8 usa o início da referência clássica de 8–10. Com MIC de 8 mg/L, essa referência equivale a 64–80 mg/L na coleta. O número 10 não é um teto.</p>'
  },
  gentamicin: {
    extra: '<p class="edu-tip">Em adultos críticos, a coleta ocorre 30 min após o fim da infusão de manutenção. O alvo ≥8 usa o início da referência clássica de 8–10. Essa comparação não avalia esquemas de sinergia.</p>'
  },
  levofloxacin: {
    extra: '<p class="edu-tip">Para pneumococo em infecção respiratória, 30–35 h representa a incerteza sobre o limiar da razão livre. O valor de 35 h não é um teto. A simulação mostra a medida sem classificar o resultado.</p>'
  },
  ciprofloxacin: {
    extra: '<p class="edu-tip">Forrest e colaboradores relacionaram a exposição sérica total à resposta em pacientes graves. O limiar histórico de 125 h para Gram-negativos não garante cobertura de um isolado específico.</p>'
  },
  daptomycin: {
    extra: '<p class="edu-tip">A relação AUC₂₄/MIC com a atividade contra S. aureus tem suporte experimental. Falta um corte clínico universal. O exemplo de 10 mg/kg difere da dose de 6 mg/kg da bula para bacteremia por S. aureus em adultos.</p>'
  },
  linezolid: {
    extra: '<p class="edu-tip">A associação entre AUC₂₄/MIC e resposta clínica vem de análise retrospectiva. Uma razão acima de 120 h não diagnostica toxicidade. Um alerta de vale avalia a concentração antes da próxima dose separadamente.</p>'
  },
  polymyxinB: {
    extra: '<p class="edu-tip">O índice é fAUC₂₄/MIC. A faixa proposta compara a AUC total média por dia no equilíbrio da manutenção. Essa média independe da MIC e da dose de ataque. A associação com desfechos variou conforme o sítio de infecção.</p>'
  },
  metronidazole: {
    extra: '<p class="edu-tip">Os estudos experimentais não definem um corte plasmático universal. A exposição fecal em C. difficile não equivale à concentração plasmática IV.</p>'
  },
  amphoB_lipo: {
    extra: '<p class="edu-tip">A concentração máxima total inclui o fármaco encapsulado. O modelo usa parâmetros do primeiro dia a 5 mg/kg, com volume de 0,16 L/kg e depuração de 21 mL/h/kg. A meia-vida de 7–10 h na janela de 24 h difere da terminal de 100–153 h.</p>'
  },
  fluconazole: {
    extra: '<p class="edu-tip">O estudo em adultos críticos adotou fAUC₂₄/MIC ≥100 h para candidíase invasiva. Com Zoltec IV a 2 mg/mL, o limite de 10 mL/min equivale a 1.200 mg/h. A velocidade depende da apresentação.</p>'
  }
};

export default EDU;
