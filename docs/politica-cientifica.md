# Como interpretar e conferir a simulação

O simulador representa uma curva IV individual em um adulto. Cada [medicamento](../src/drugs/) identifica o contexto e as fontes da [referência principal](../src/engine/pkpdTargets.js). O resultado não estima a probabilidade populacional de atingir o alvo nem orienta prescrição.

| Medida | Como o simulador escolhe o tempo |
| --- | --- |
| fT>MIC | Último intervalo completo de manutenção. Conta apenas o tempo em que a concentração livre supera a MIC. |
| AUC₂₄ | Última dose de manutenção com 24 h disponíveis. Inclui o resíduo e as doses seguintes. Sem janela completa, omite a área. Quando há pausa e o intervalo supera 24 h, mostra a área pós-dose sem classificação. |
| AUC₂₄,ss | Massa de manutenção por intervalo × 24 h ÷ intervalo ÷ depuração. A média diária no equilíbrio independe do ataque. É a medida classificada na polimixina B. |
| Amicacina e gentamicina | Concentração total 30 min após o fim da última infusão de manutenção elegível, dividida pela MIC. A coleta precisa anteceder a dose seguinte. [Posicionamento em adultos críticos, tabela 4](https://doi.org/10.1007/s00134-020-06050-1). |
| Teicoplanina | Vale antes da primeira dose entre 72 h inclusive e 96 h exclusive, após pausa. Cinco ataques de 12 mg/kg a cada 12 h correspondem a outro contexto. Nesse caso, mostra o vale sem aplicar a faixa de 15–30 mg/L. [Hanai e colaboradores, tabela 2](https://academic.oup.com/jac/article/77/4/869/6505166). |

**Sem pausa**, o fim do intervalo pode diferir do equilíbrio teórico. A tela distingue essas concentrações e omite a classificação por vale ou coleta pós-infusão. Uma duração fixa igual ao intervalo só permanece igual ao mudar o intervalo se o usuário tiver escolhido o modo contínuo. O gráfico mostra o período simulado, inclusive ciclos parciais.

**Ceftazidima e avibactam.** A dose informada inclui os dois componentes, nas proporções de 80% e 20%. Cada um precisa superar seu limiar livre em pelo menos 50% do mesmo intervalo. A ceftazidima usa a MIC da associação e o avibactam usa 1 mg/L. Os períodos de superação podem ocorrer em horas diferentes. [Li e colaboradores, definição do alvo conjunto](https://pmc.ncbi.nlm.nih.gov/articles/PMC6440567/).

**Limites de entrada.** O peso varia de 30 a 200 kg e a função renal simulada, de 5 a 250 mL/min. O modelo escala volume e depuração pelo peso, sem corrigir obesidade. A função renal altera a parcela da depuração indicada no catálogo, exceto na oxacilina, na polimixina B e na anfotericina B lipossomal. O modelo não estima função renal, estágio de doença renal ou diálise.

| Abertura por peso | mg/kg | Limites da manutenção em mg |
| --- | ---: | ---: |
| Amicacina | 20 | 250–2.000 |
| Gentamicina | 7 | 80–700 |
| Vancomicina | 15 | 250–3.000 |
| Teicoplanina | 6 | 200–800 |
| Daptomicina | 10 | 200–1.000 |
| Polimixina B | 1,25 | 25–300 |
| Anfotericina B lipossomal | 5 | 100–700 |

Na abertura, a dose calculada respeita os limites da tabela e o painel informa quando a restringe. Os atalhos proporcionais preservam os fatores de cada fase em todo o intervalo de peso. Por isso, os controles de teicoplanina admitem manutenção de 180–1.200 mg e ataque até 2.400 mg. Na polimixina B, o ataque pode chegar a 500 mg. Uma edição manual fixa só a fase editada. Esses limites são operacionais.

**Avisos de velocidade.** O simulador verifica cada fase separadamente. Os avisos cobrem as apresentações abaixo. A ausência de aviso não valida dose, diluição, compatibilidade, estabilidade ou segurança.

| Apresentação | Critério usado |
| --- | --- |
| [Vancocina CP, §8 e p. 10](https://www.ablbrasil.com.br/wp-content/uploads/2026/01/Vancocina-Bula-Profissional_151225.pdf#page=10) | Até 10 mg/min e pelo menos 60 min. Para 1 g, a bula especifica 2 h. O exemplo de 2 g em 4 h extrapola a mesma velocidade. |
| [Zoltec IV, §8](https://www.pfizer.com.br/files/Zoltec_Solucao_Infusao_Profissional_de_Saude_23.pdf#page=17) | A 2 mg/mL, 10 mL/min equivalem a 20 mg/min. |
| [Levofloxacino IV, bula americana, §§2.1 e 2.5](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=699fbdb8-a6fd-476a-9b80-08197d869534) | Solução de 5 mg/mL em glicose 5%. Mínimo de 60 min para 250 ou 500 mg e de 90 min para 750 mg. Sem extrapolação para outras massas. |

## Reprodução

Execute `npm test`. Os [valores de referência](../tests/specs/domain/scientific-baselines.spec.js) cobrem as 22 aberturas e os 12 atalhos. O cálculo independente usa balanço de massa em cada janela. A área é a massa infundida menos a variação da massa no organismo, dividida pela depuração. A tolerância absoluta de 10⁻⁸ acomoda a conversão decimal para ponto flutuante. As [comparações nos limites](../tests/specs/domain/context-targets.spec.js) usam valores brutos, sem margem clínica.

Para reproduzir a [fronteira do avibactam](../tests/specs/domain/review-exposure.spec.js), use 84 kg, 225 mL/min, MIC de 4 mg/L, intervalo de 8 h, infusão de 480 min e nenhum ataque. Com 1.179 mg da associação, a entrada livre é 27,41175 mg/h e a depuração é 27,41175 L/h. A concentração livre se aproxima de 1 mg/L por baixo. Entre 40 e 48 h, os tempos acima de 1 mg/L são 0%, 0% e 100% para 1.178, 1.179 e 1.180 mg, respectivamente.
