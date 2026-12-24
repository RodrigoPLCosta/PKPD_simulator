import { describe, expect, it } from 'vitest';
import { ADV, D, EDU, SCENARIOS } from '../../../src/drugs/index.js';

const text = key => [D[key].tgt, D[key].std, D[key].warn, D[key].info,
  EDU[key]?.extra, ADV[key].model, ADV[key].adv].join(' ');

describe('PK references and limits of interpretation', () => {
  it.each([
    ['meropenem', /≥40%/, /0,25 L\/kg/, /Grupper/],
    ['imipenem', /500 mg de imipenem com cilastatina/, /Drusano/, /0,23 L\/kg/],
    ['ertapenem', /4,4 vezes/, /95% de ligação a 100 mg\/L/, /85% a 300 mg\/L/],
    ['cefepime', /≥60%/, /classe/, /35971666/],
    ['ceftazidime', /≥60%/, /0,21 L\/kg/, /10%/, /trauma/],
    ['ceftazAvi', /avibactam livre acima de 1 mg\/L/i, /MIC da associação/, /1,17 h/, /6,86 L\/h/],
    ['ceftriaxone', /25 mg\/L/, /85% a 300 mg\/L/, /liquórica/],
    ['piptazo', /BLING III .*JAMA, 2024/, /não foi estatisticamente significativa/, /Piperacilina · fT>MIC ≥50%/],
    ['ampicSulb', /Ampicilina · fT>MIC ≥50%/, /28% para ampicilina/, /38% para sulbactam/, /A. baumannii/],
    ['oxacillin', /93%/, /86%/, /Sem correção renal linear/],
    ['vancomycin', /400–600 mg·h\/L/, /MRSA/, /microdiluição/, /Vancocina CP/],
    ['teicoplanin', /15–30 mg\/L/, /quarto dia/, /MRSA não complicado/],
    ['amikacin', /30 min após/, /≥8/, /64–80 mg\/L/, /tabela 4/],
    ['gentamicin', /30 min após/, /≥8/, /sinergia/, /tabela 4/],
    ['levofloxacin', /30–35 h/, /pneumococo/, /35 h não é um teto/, /126 mL\/min/],
    ['ciprofloxacin', /≥125 h/, /Gram-negativos/, /Forrest/],
    ['daptomycin', /AUC₂₄ total/, /atividade microbiológica/, /sem corte universal/],
    ['linezolid', /80–120 h/, /Rayner/, /não diagnostica toxicidade/],
    ['polymyxinB', /50–100/, /fAUC₂₄\/MIC/, /independe da TFG/],
    ['metronidazole', /metabólito hidroxi/, /AUC₂₄ total\/MIC descritiva/, /fecal/],
    ['amphoB_lipo', /encapsula/, /100–153 h/, /sem alvo adulto universal/],
    ['fluconazole', /fAUC₂₄\/MIC ≥100 h/, /89%/, /80%/, /Zoltec/]
  ])('%s retains the scientific context and linked evidence', (key, ...checks) => {
    for (const pattern of checks) expect(text(key)).toMatch(pattern);
    const refs = document.createElement('div');
    refs.innerHTML = D[key].info;
    const links = [...refs.querySelectorAll('a')];
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const link of links) {
      expect(link.protocol).toBe('https:');
      expect(link.textContent.trim()).not.toBe('');
    }
  });

  it('keeps the patient-independent catalog free of renal dosing instructions and inactive entries', () => {
    const keys = Object.keys(D).sort();
    expect(keys).toHaveLength(22);
    expect(Object.keys(ADV).sort()).toEqual(keys);
    expect(Object.keys(EDU).filter(key => !key.startsWith('_')).sort()).toEqual(keys);
    for (const drug of Object.values(D)) {
      expect(drug).not.toHaveProperty('ren');
      expect(drug).not.toHaveProperty('dStep');
    }
    expect(JSON.stringify([D, ADV, EDU, SCENARIOS])).not.toMatch(/voriconazol|vori loading|DRC G4|suspender|trocar/i);
    expect(D.oxacillin.fixedClearance).toBe(true);
    expect(D.metronidazole.tt).toBe('auc');
  });

  it('describes adverse effects without universal risk estimates or treatment directives', () => {
    expect(ADV.daptomycin.adv).toMatch(/CPK.*rabdomiólise/i);
    expect(ADV.daptomycin.adv).not.toMatch(/LSN|5-10×/);
    expect(ADV.teicoplanin.adv).not.toContain('<5%');
    expect(ADV.ceftazAvi.adv).not.toContain('até 11%');
    expect(ADV.oxacillin.adv).not.toMatch(/dose.dependente/);
    expect(ADV.piptazo.adv).not.toMatch(/risco ~3×/);
    expect(ADV.metronidazole.adv).not.toMatch(/48 ?h/);
    expect(D.vancomycin.warn).not.toContain('superestima');
    expect(D.levofloxacin.tgt).not.toMatch(/>|≥/);
  });

  it('removes contradictory universal warnings', () => {
    expect(text('oxacillin') + text('metronidazole') + text('ciprofloxacin')).not.toMatch(/hepátic[ao].{0,4}(55|90|35)%/i);
    expect(text('amikacin') + text('gentamicin')).not.toMatch(/56-64|fCmax/);
    expect(text('levofloxacin')).not.toContain('≥125');
    expect(text('teicoplanin')).not.toContain('900 ideal');
    expect(text('amphoB_lipo')).not.toContain('≥ 2-4');
    expect(text('ertapenem')).not.toContain('92%');
    expect(D.vancomycin.tl).toBeNull();
    expect(D.daptomycin.tt).toBe('auc');
  });

  it('matches the 750 mg levofloxacin example to its IV infusion time', () => {
    expect(D.levofloxacin.inf).toBe(90);
    expect(D.levofloxacin.warn).toMatch(/60 min para 250 ou 500 mg.*90 min para 750 mg/);
    expect(D.levofloxacin.info).toContain('699fbdb8-a6fd-476a-9b80-08197d869534');
    expect(SCENARIOS.find(s => s.d === 'levofloxacin').p).toMatchObject({ dose:750, inf:90 });
  });

  it('represents active masses separately, including avibactam', () => {
    for (const [key, activeMg] of [['piptazo',4000],['ampicSulb',2000],['ceftazAvi',2000]]) {
      expect(D[key].dose * D[key].activeFraction).toBeCloseTo(activeMg);
    }
    const avi = D.ceftazAvi.avibactam;
    expect(avi.activeFraction * 2500).toBe(500);
    expect(avi.vdkg * 70).toBeCloseTo(22.2);
    expect(avi.clPerKg * 70).toBeCloseTo(13.1);
    expect(avi.hl).toBeCloseTo(Math.LN2 * 22.2 / 13.1, 12);
    expect(avi).toMatchObject({pb:0.07, fr:0.85});
  });

  it('preserves calibrated clearance in the reference adult', () => {
    for (const [key, clearance] of Object.entries({
      ceftazAvi:6.86, vancomycin:4.06, levofloxacin:7.56, ciprofloxacin:35,
      linezolid:7.38, amphoB_lipo:1.47
    })) {
      const d = D[key];
      expect(d.clPerKg * 70, key).toBeCloseTo(clearance);
      expect(Math.LN2 * d.vdkg / d.hl, key).toBeCloseTo(d.clPerKg, 5);
    }
    expect(D.vancomycin.fr * D.vancomycin.clPerKg).toBeCloseTo(0.048);
    expect(D.linezolid.fr * 123).toBeCloseTo(40);
  });

  it('keeps distribution, binding and renal fractions consistent with each source', () => {
    expect(D.meropenem.vdkg).toBe(0.25);
    expect(D.ertapenem.vdkg).toBe(0.12);
    expect(D.ertapenem.bindingPoints).toEqual([[100,0.95],[300,0.85]]);
    expect(D.ceftriaxone.bindingPoints).toEqual([[25,0.95],[300,0.85]]);
    expect(D.ceftazidime).toMatchObject({vdkg:0.21, pb:0.10});
    expect(D.ampicSulb.pb).toBe(0.28);
    expect(D.vancomycin).toMatchObject({vdkg:0.43, pb:0.55});
    expect(D.amphoB_lipo).toMatchObject({noFree:true, fixedClearance:true, vdkg:0.16});
    expect(D.polymyxinB).toMatchObject({fixedClearance:true, fr:0.0404});
    expect(D.fluconazole).toMatchObject({fr:0.8, pb:0.11});
  });
});
