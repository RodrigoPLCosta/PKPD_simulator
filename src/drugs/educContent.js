// Content is paired with the sources linked in each drug record.
const EDU = {
  _tmic: {
    title: 'fT>MIC',
    why: '<p>O fT>MIC é a porcentagem do último intervalo completo de manutenção em que a concentração livre supera a MIC. A igualdade não conta. Os alvos de classe são aproximações experimentais.</p>'
  },
  _auc: {
    title: 'Exposição em 24 horas',
    why: '<p>A AUC₂₄ começa na última dose de manutenção com 24 h completas na curva. Inclui o resíduo das doses anteriores e as doses seguintes. Dividir a área pela MIC dá uma razão em horas. O prefixo f indica exposição livre.</p>'
  },
  _steady: {
    title: 'Exposição no equilíbrio',
    why: '<p>A AUC₂₄,ss estima a exposição total média diária no equilíbrio a partir da manutenção e da depuração. Pode diferir da área observada em 24 h na curva e independe da MIC e do ataque.</p>'
  },
  _trough: {
    title: 'Vale',
    why: '<p>O vale é a concentração após a pausa, antes da próxima dose. Sem pausa, não há vale pré-dose.</p>'
  },
  _sample: {
    title: 'Coleta após a infusão',
    why: '<p>A razão C₊₃₀/MIC usa a concentração total 30 min após o fim da infusão de manutenção. O simulador considera a última coleta válida antes da dose seguinte. Em adultos críticos, o alvo ≥8 vem da referência clássica de 8–10. O valor 10 não é um teto.</p>'
  },
  _cmax: {
    title: 'Pico total',
    why: '<p>Cmax/MIC divide a maior concentração total da curva pela MIC. O pico pode ocorrer no ataque.</p>'
  },
  meropenem: {
    extra: '<p class="edu-tip">O alvo de 40% é o da classe dos carbapenêmicos. A concentração plasmática não determina a exposição no líquor. A curva não avalia a estabilidade da solução em infusões prolongadas ou contínuas.</p>'
  },
  imipenem: {
    extra: '<p class="edu-tip">O volume simulado fica entre os valores observados em voluntários com cilastatina, de 0,23 L/kg no equilíbrio e 0,28 L/kg pelo método da área.</p>'
  },
  ertapenem: {
    extra: '<p class="edu-tip">O modelo interpola linearmente de 95% de ligação a 100 mg/L até 85% a 300 mg/L. Fora da faixa, mantém os extremos. Não ajusta a ligação pela albumina.</p>'
  },
  cefepime: {
    extra: '<p class="edu-tip">Com 60% do intervalo, o alvo de classe já foi atingido. Ainda pode haver acúmulo e risco de neurotoxicidade.</p>'
  },
  ceftazidime: {
    extra: '<p class="edu-tip">Com 10% de ligação proteica, cerca de 90% ficam livres. A ceftazidima isolada usa o alvo das cefalosporinas.</p>'
  },
  ceftazAvi: {
    extra: '<p class="edu-tip">Uma dose de 2,5 g contém 2 g de ceftazidima e 0,5 g de avibactam. O ensaio da MIC da associação usa avibactam a 4 mg/L. Na curva, o limiar é 1 mg/L de avibactam livre. Cada componente precisa superar seu limiar por pelo menos metade do mesmo intervalo, em períodos que podem ser diferentes.</p><p>Em 70 kg, a ceftazidima tem volume de 17 L e depuração de 6,86 L/h. Para o avibactam, são 22,2 L e 13,1 L/h. As meias-vidas efetivas de 1,72 e 1,17 h diferem das terminais publicadas de 2,76 e 2,71 h, respectivamente.</p>'
  },
  ceftriaxone: {
    extra: '<p class="edu-tip">A ligação varia de 95% a 25 mg/L até 85% a 300 mg/L. O modelo interpola os valores entre esses pontos e mantém os extremos fora da faixa.</p>'
  },
  piptazo: {
    extra: '<p class="edu-tip">O limiar do tazobactam depende da enzima. No BLING III (JAMA, 2024), a mortalidade em 90 dias com piperacilina/tazobactam ou meropenem foi de 24,9% em infusão contínua e 26,8% em intermitente. A diferença não foi estatisticamente significativa (p = 0,08).</p>'
  },
  ampicSulb: {
    extra: '<p class="edu-tip">A bula relata ligação de 28% para ampicilina e 38% para sulbactam. O índice da ampicilina não avalia a atividade do sulbactam contra A. baumannii.</p>'
  },
  oxacillin: {
    extra: '<p class="edu-tip">Com 93% de ligação, 7% ficam livres. Com 86% de ligação, mediana do estudo populacional, a fração livre dobraria.</p>'
  },
  vancomycin: {
    extra: '<p class="edu-tip">A referência para MRSA grave deriva da AUC₂₄/MIC. A faixa de área total pressupõe MIC de 1 mg/L por microdiluição em caldo. Uma área maior não diagnostica toxicidade.</p><p>A bula de Vancocina CP prevê 1 g em 2 h, até 10 mg/min e pelo menos 60 min de infusão. O atalho de 2 g em 4 h extrapola essa velocidade. A simulação não avalia diluição nem compatibilidade.</p>'
  },
  teicoplanin: {
    extra: '<p class="edu-tip">O índice estudado é AUC₂₄/MIC. Para MRSA não complicado, compara-se o vale total antes da primeira dose do quarto dia, que pode diferir do último vale da curva. A faixa de 15–30 mg/L não se aplica ao exemplo de acúmulo com cinco doses de ataque de 12 mg/kg.</p>'
  },
  amikacin: {
    extra: '<p class="edu-tip">Com MIC de 8 mg/L, a razão de 8–10 equivale a 64–80 mg/L na coleta.</p>'
  },
  gentamicin: {
    extra: '<p class="edu-tip">A comparação não avalia esquemas de sinergia.</p>'
  },
  levofloxacin: {
    extra: '<p class="edu-tip">Na infecção respiratória por pneumococo, 30–35 h expressa a incerteza sobre o limiar da razão livre. O valor de 35 h não é um teto. Por isso, a medida é descritiva.</p>'
  },
  ciprofloxacin: {
    extra: '<p class="edu-tip">Forrest e colaboradores associaram a exposição sérica total à resposta em pacientes graves. O limiar histórico de 125 h para Gram-negativos não garante cobertura de cada isolado.</p>'
  },
  daptomycin: {
    extra: '<p class="edu-tip">A relação entre AUC₂₄/MIC e atividade contra S. aureus é experimental. O exemplo de 10 mg/kg difere dos 6 mg/kg da bula para bacteremia por S. aureus em adultos.</p>'
  },
  linezolid: {
    extra: '<p class="edu-tip">A associação entre AUC₂₄/MIC e resposta clínica vem de análise retrospectiva. Uma razão acima de 120 h não diagnostica toxicidade. O alerta de vale avalia separadamente a concentração pré-dose.</p>'
  },
  polymyxinB: {
    extra: '<p class="edu-tip">O índice estudado é fAUC₂₄/MIC. A faixa proposta usa a AUC₂₄,ss total. A relação com os desfechos variou conforme o sítio de infecção.</p>'
  },
  metronidazole: {
    extra: '<p class="edu-tip">Os estudos experimentais não definem um corte plasmático universal. A exposição fecal em C. difficile difere da exposição plasmática IV.</p>'
  },
  amphoB_lipo: {
    extra: '<p class="edu-tip">O pico inclui o fármaco encapsulado. No primeiro dia a 5 mg/kg, o modelo usa volume de 0,16 L/kg e depuração de 21 mL/h/kg. A meia-vida de 7–10 h nas primeiras 24 h difere da terminal de 100–153 h.</p>'
  },
  fluconazole: {
    extra: '<p class="edu-tip">O alvo vem de um estudo de candidíase invasiva em adultos críticos. A velocidade depende da apresentação. Para Zoltec IV a 2 mg/mL, 10 mL/min equivalem ao limite de 1.200 mg/h.</p>'
  }
};

export default EDU;
