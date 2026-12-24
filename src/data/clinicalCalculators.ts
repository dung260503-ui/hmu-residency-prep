export interface VnIvPumpDrug {
  id: string;
  name: string;
  brandExamples: string;
  category: 'Vận mạch / Hồi sức' | 'Tim mạch / Hạ áp' | 'Nội tiết / Lợi tiểu / An thần' | 'Điện giải nguy cơ cao';
  ampouleSpec: string; // e.g., "Ống 4mg / 4ml"
  standardMixLabel: string; // e.g., "1 ống (4mg) + 46ml Glucose 5% = 50ml"
  defaultTotalDrug: number; // total amount in syringe
  drugUnit: 'mg' | 'UI' | 'mEq';
  defaultTotalVolumeMl: number; // usually 50ml
  doseUnit: 'mcg/kg/phút' | 'mg/giờ' | 'UI/giờ' | 'UI/kg/giờ' | 'mEq/giờ';
  defaultDose: number;
  doseRangeHint: string;
  compatibleDiluents: string;
  incompatibilities: string;
  routeWarning: string;
  nursingOrderTemplate: (params: {
    totalDrug: number;
    volumeMl: number;
    dose: number;
    weightKg: number;
    rateMlPerHr: number;
  }) => string;
}

export const VN_IV_PUMP_DRUGS: VnIvPumpDrug[] = [
  {
    id: 'noradrenalin',
    name: 'Noradrenalin (Norepinephrine)',
    brandExamples: 'Levophed, Noradrenalin Aguettant 4mg/4ml',
    category: 'Vận mạch / Hồi sức',
    ampouleSpec: 'Ống 4mg / 4ml (1 mg/ml)',
    standardMixLabel: '1 ống (4mg/4ml) + 46ml Glucose 5% = 50ml (80 mcg/ml) — hoặc pha gấp đôi 2 ống (8mg) đủ 50ml nếu cần hạn chế dịch',
    defaultTotalDrug: 4,
    drugUnit: 'mg',
    defaultTotalVolumeMl: 50,
    doseUnit: 'mcg/kg/phút',
    defaultDose: 0.1,
    doseRangeHint: 'Khởi đầu 0.05–0.1 mcg/kg/phút; chỉnh liều đạt MAP ≥ 65 mmHg (thường 0.05–0.5, nặng có thể > 1 mcg/kg/phút)',
    compatibleDiluents: 'Glucose 5% (ưu tiên hàng đầu) hoặc Glucose 5% trong NaCl 0.9%',
    incompatibilities: 'KHÔNG pha chỉ với NaCl 0.9% đơn thuần (dễ bị oxy hóa mất hoạt tính). Không truyền chung đường với dung dịch kiềm (Natri bicarbonat).',
    routeWarning: 'BẮT BUỘC ưu tiên Tĩnh mạch trung tâm (CVC). Nếu cấp cứu chưa có CVC: truyền tạm TM ngoại vi lớn (nếp khuỷu) theo dõi sát thoát mạch gây hoại tử da.',
    nursingOrderTemplate: ({ totalDrug, volumeMl, dose, weightKg, rateMlPerHr }) =>
      `Noradrenalin ${totalDrug}mg pha đủ ${volumeMl}ml dung dịch Glucose 5%, truyền tĩnh mạch trung tâm qua bơm tiêm điện tốc độ ${rateMlPerHr.toFixed(1)} ml/giờ (tương đương ${dose} mcg/kg/phút cho BN ${weightKg}kg). Theo dõi huyết áp động mạch liên tục, chỉnh liều duy trì MAP ≥ 65 mmHg.`,
  },
  {
    id: 'adrenalin',
    name: 'Adrenalin (Epinephrine) truyền BTĐ',
    brandExamples: 'Adrenalin 1mg/1ml (ống tiêm)',
    category: 'Vận mạch / Hồi sức',
    ampouleSpec: 'Ống 1mg / 1ml',
    standardMixLabel: '5 ống (5mg/5ml) + 45ml NaCl 0.9% (hoặc G5%) = 50ml (100 mcg/ml)',
    defaultTotalDrug: 5,
    drugUnit: 'mg',
    defaultTotalVolumeMl: 50,
    doseUnit: 'mcg/kg/phút',
    defaultDose: 0.1,
    doseRangeHint: 'Sốc phản vệ kháng trị / Sốc tim / Nhịp chậm: 0.05–0.5 mcg/kg/phút (trẻ em & người lớn tương tự theo kg)',
    compatibleDiluents: 'NaCl 0.9% hoặc Glucose 5%',
    incompatibilities: 'Không pha chung với Natri bicarbonat hoặc dung dịch kiềm (bị bất hoạt ngay).',
    routeWarning: 'Ưu tiên đường truyền TM trung tâm; theo dõi sát nhịp tim (nguy cơ nhịp nhanh thất, tăng lactat máu, tăng đường huyết).',
    nursingOrderTemplate: ({ totalDrug, volumeMl, dose, weightKg, rateMlPerHr }) =>
      `Adrenalin ${totalDrug}mg (${totalDrug} ống 1mg/1ml) pha với NaCl 0.9% đủ ${volumeMl}ml, truyền TM qua bơm tiêm điện tốc độ ${rateMlPerHr.toFixed(1)} ml/giờ (${dose} mcg/kg/phút, BN ${weightKg}kg). Theo dõi Monitor ECG & HA liên tục.`,
  },
  {
    id: 'dobutamin',
    name: 'Dobutamin',
    brandExamples: 'Dobutrex 250mg/20ml',
    category: 'Vận mạch / Hồi sức',
    ampouleSpec: 'Lọ/Ống 250mg / 20ml',
    standardMixLabel: '1 ống (250mg/20ml) + 30ml Glucose 5% (hoặc NaCl 0.9%) = 50ml (5.000 mcg/ml)',
    defaultTotalDrug: 250,
    drugUnit: 'mg',
    defaultTotalVolumeMl: 50,
    doseUnit: 'mcg/kg/phút',
    defaultDose: 5,
    doseRangeHint: '2.5 – 10 mcg/kg/phút (tối đa 20 mcg/kg/phút). Chú ý giãn mạch nhẹ có thể tụt HA nếu chưa bù đủ dịch.',
    compatibleDiluents: 'Glucose 5%, NaCl 0.9%, Ringer Lactat',
    incompatibilities: 'Tương kỵ với dung dịch kiềm (Natri bicarbonat), Furosemid, Heparin, Acyclovir.',
    routeWarning: 'Dung dịch có thể hơi hồng nhạt (oxy hóa nhẹ) vẫn dùng được trong 24h. Theo dõi sát nhịp tim nhanh & ngoại tâm thu thất.',
    nursingOrderTemplate: ({ totalDrug, volumeMl, dose, weightKg, rateMlPerHr }) =>
      `Dobutamin ${totalDrug}mg pha với Glucose 5% đủ ${volumeMl}ml, truyền TM qua bơm tiêm điện tốc độ ${rateMlPerHr.toFixed(1)} ml/giờ (${dose} mcg/kg/phút, BN ${weightKg}kg).`,
  },
  {
    id: 'dopamin',
    name: 'Dopamin',
    brandExamples: 'Dopamin 200mg/5ml',
    category: 'Vận mạch / Hồi sức',
    ampouleSpec: 'Ống 200mg / 5ml',
    standardMixLabel: '1 ống (200mg/5ml) + 45ml NaCl 0.9% (hoặc G5%) = 50ml (4.000 mcg/ml)',
    defaultTotalDrug: 200,
    drugUnit: 'mg',
    defaultTotalVolumeMl: 50,
    doseUnit: 'mcg/kg/phút',
    defaultDose: 5,
    doseRangeHint: 'Nhịp chậm có triệu chứng: 5–10 mcg/kg/phút; Tác dụng co mạch α: 10–20 mcg/kg/phút (KHÔNG dùng thay Noradrenalin trong sốc nhiễm khuẩn do tăng loạn nhịp!).',
    compatibleDiluents: 'NaCl 0.9%, Glucose 5%, Ringer Lactat',
    incompatibilities: 'Tương kỵ Natri bicarbonat (mất tác dụng ngay trong môi trường kiềm).',
    routeWarning: 'Ưu tiên đường TM trung tâm; thoát mạch gây hoại tử mô nặng.',
    nursingOrderTemplate: ({ totalDrug, volumeMl, dose, weightKg, rateMlPerHr }) =>
      `Dopamin ${totalDrug}mg pha NaCl 0.9% đủ ${volumeMl}ml, truyền TM qua bơm tiêm điện tốc độ ${rateMlPerHr.toFixed(1)} ml/giờ (${dose} mcg/kg/phút, BN ${weightKg}kg).`,
  },
  {
    id: 'nicardipin',
    name: 'Nicardipin (Loxen) — Hạ áp cấp cứu',
    brandExamples: 'Loxen 10mg/10ml',
    category: 'Tim mạch / Hạ áp',
    ampouleSpec: 'Ống 10mg / 10ml (1 mg/ml)',
    standardMixLabel: '5 ống (50mg/50ml) nguyên chất (1 mg/ml) HOẶC 2 ống (20mg/20ml) + 30ml G5%/NaCl 0.9% = 50ml (0.4 mg/ml)',
    defaultTotalDrug: 20,
    drugUnit: 'mg',
    defaultTotalVolumeMl: 50,
    doseUnit: 'mg/giờ',
    defaultDose: 5,
    doseRangeHint: 'Khởi đầu 5 mg/giờ; tăng 2.5 mg/giờ mỗi 5–15 phút đến khi đạt HA đích (tối đa 15 mg/giờ); duy trì thường 2–4 mg/giờ.',
    compatibleDiluents: 'Glucose 5% hoặc NaCl 0.9%',
    incompatibilities: 'TƯƠNG KỴ Ringer Lactat và Natri bicarbonat (gây kết tủa!).',
    routeWarning: 'Đổi vị trí truyền ngoại vi mỗi 12 giờ nếu nồng độ cao để tránh viêm tĩnh mạch. Không hạ quá 25% HA trong giờ đầu (trừ bóc tách ĐMC).',
    nursingOrderTemplate: ({ totalDrug, volumeMl, dose, rateMlPerHr }) =>
      `Nicardipin (Loxen) ${totalDrug}mg pha đủ ${volumeMl}ml Glucose 5%, truyền TM qua bơm tiêm điện tốc độ ${rateMlPerHr.toFixed(1)} ml/giờ (${dose} mg/giờ). Đo HA mỗi 10–15 phút, chỉnh liều theo HA mục tiêu.`,
  },
  {
    id: 'insulin_actrapid',
    name: 'Insulin nhanh (Actrapid / Regular) — DKA / ICU',
    brandExamples: 'Actrapid HM 100 UI/ml (lọ 10ml), Humulin R',
    category: 'Nội tiết / Lợi tiểu / An thần',
    ampouleSpec: 'Lọ 100 UI / ml (10ml = 1.000 UI)',
    standardMixLabel: 'Lấy đúng 50 UI (= 0.5 ml bằng bơm tiêm Insulin) + 49.5 ml NaCl 0.9% = 50ml (1 UI/ml)',
    defaultTotalDrug: 50,
    drugUnit: 'UI',
    defaultTotalVolumeMl: 50,
    doseUnit: 'UI/kg/giờ',
    defaultDose: 0.1,
    doseRangeHint: 'Toan ceton ĐTĐ (DKA) / HHS: 0.1 UI/kg/giờ (KHÔNG truyền nếu K+ < 3.3 mEq/L — phải bù Kali trước!). Giảm còn 0.05 UI/kg/giờ khi Glucose < 11.1–13.9 mmol/L và thêm G5%.',
    compatibleDiluents: 'NaCl 0.9% (xả bỏ 5–10ml đầu qua dây truyền để bão hòa hấp phụ nhựa PVC)',
    incompatibilities: 'Nên chạy riêng 1 đường truyền độc lập, kiểm tra đường huyết mao mạch mỗi 1 giờ & Kali máu mỗi 2–4 giờ.',
    routeWarning: 'KIỂM TRA KALI MÁU TRƯỚC KHI CHẠY! K+ < 3.3 mEq/L là chống chỉ định tạm thời bắt đầu Insulin.',
    nursingOrderTemplate: ({ totalDrug, volumeMl, dose, weightKg, rateMlPerHr }) =>
      `Insulin Actrapid ${totalDrug} UI pha với NaCl 0.9% đủ ${volumeMl}ml (1 UI/ml), truyền TM qua bơm tiêm điện tốc độ ${rateMlPerHr.toFixed(1)} ml/giờ (${dose} UI/kg/giờ cho BN ${weightKg}kg). Xét nghiệm đường huyết mao mạch mỗi 1 giờ, điện giải đồ mỗi 2–4 giờ.`,
  },
  {
    id: 'furosemid',
    name: 'Furosemid (Lasix) truyền liên tục',
    brandExamples: 'Lasix 20mg/2ml, Vinafuro 20mg/2ml',
    category: 'Nội tiết / Lợi tiểu / An thần',
    ampouleSpec: 'Ống 20mg / 2ml',
    standardMixLabel: '5 ống (100mg/10ml) + 40ml NaCl 0.9% = 50ml (2 mg/ml) — hoặc 10 ống (200mg/20ml) + 30ml NaCl 0.9% = 50ml (4 mg/ml)',
    defaultTotalDrug: 100,
    drugUnit: 'mg',
    defaultTotalVolumeMl: 50,
    doseUnit: 'mg/giờ',
    defaultDose: 10,
    doseRangeHint: 'Suy tim cấp quá tải dịch: thường 5–20 mg/giờ (tối đa 40 mg/giờ; tốc độ bolus/truyền không quá 4 mg/phút để tránh độc tai!).',
    compatibleDiluents: 'NaCl 0.9% (ưu tiên vì môi trường trung tính–hơi kiềm ổn định)',
    incompatibilities: 'Tương kỵ với dung dịch toan (Glucose pH thấp dễ kết tủa nếu nồng độ cao), Dobutamin, Midazolam, Ciprofloxacin.',
    routeWarning: 'Theo dõi sát nước tiểu giờ, Kali máu, Magie máu, Creatinin và huyết áp.',
    nursingOrderTemplate: ({ totalDrug, volumeMl, dose, rateMlPerHr }) =>
      `Furosemid ${totalDrug}mg pha với NaCl 0.9% đủ ${volumeMl}ml, truyền TM qua bơm tiêm điện tốc độ ${rateMlPerHr.toFixed(1)} ml/giờ (${dose} mg/giờ). Theo dõi bilan dịch vào–ra mỗi 6 giờ và điện giải đồ.`,
  },
  {
    id: 'midazolam',
    name: 'Midazolam truyền an thần ICU',
    brandExamples: 'Dormicum, Midazolam 5mg/1ml hoặc 5mg/5ml',
    category: 'Nội tiết / Lợi tiểu / An thần',
    ampouleSpec: 'Ống 5mg / 1ml (hoặc 5mg / 5ml)',
    standardMixLabel: '10 ống 5mg/1ml (= 50mg/10ml) + 40ml NaCl 0.9% = 50ml (1 mg/ml)',
    defaultTotalDrug: 50,
    drugUnit: 'mg',
    defaultTotalVolumeMl: 50,
    doseUnit: 'mg/giờ',
    defaultDose: 3,
    doseRangeHint: 'An thần thở máy: 1–5 mg/giờ (0.02–0.1 mg/kg/giờ), chỉnh liều theo thang điểm RASS mục tiêu (thường -1 đến 0).',
    compatibleDiluents: 'NaCl 0.9% hoặc Glucose 5%',
    incompatibilities: 'Tương kỵ Furosemid, Omeprazole, Natri bicarbonat, Albumin.',
    routeWarning: 'CHỈ truyền liên tục ở bệnh nhân ĐÃ ĐẶT ỐNG NỘI KHÍ QUẢN / có phương tiện hỗ trợ hô hấp & SpO2 liên tục (gây ức chế hô hấp & tụt HA!).',
    nursingOrderTemplate: ({ totalDrug, volumeMl, dose, rateMlPerHr }) =>
      `Midazolam ${totalDrug}mg pha với NaCl 0.9% đủ ${volumeMl}ml (1 mg/ml), truyền TM qua bơm tiêm điện tốc độ ${rateMlPerHr.toFixed(1)} ml/giờ (${dose} mg/giờ). Theo dõi RASS, SpO2, HA liên tục.`,
  },
  {
    id: 'kcl_10',
    name: 'Kali Clorua 10% (KCl) — Bù Kali An Toàn',
    brandExamples: 'KCl 10% ống 1g/10ml (= 13.4 mEq K+)',
    category: 'Điện giải nguy cơ cao',
    ampouleSpec: 'Ống 10% 1g / 10ml ≈ 13.4 mEq K+ (1.34 mEq/ml)',
    standardMixLabel: 'Đường ngoại vi: Tối đa 3 ống (40 mEq) pha trong 1.000ml NaCl 0.9% (≤ 40 mEq/L). Đường trung tâm (CVC + Monitor): 3 ống (40 mEq) pha đủ 50ml (0.8 mEq/ml)',
    defaultTotalDrug: 40,
    drugUnit: 'mEq',
    defaultTotalVolumeMl: 500,
    doseUnit: 'mEq/giờ',
    defaultDose: 10,
    doseRangeHint: 'Đường ngoại vi: tốc độ ≤ 10 mEq/giờ & nồng độ ≤ 40 mEq/L. Đường trung tâm có Monitor ECG: tối đa 20 mEq/giờ (hiếm khi 40 mEq/giờ nếu hạ K+ đe dọa tính mạng).',
    compatibleDiluents: 'NaCl 0.9% (ƯU TIÊN — tránh pha Glucose 5% khi hạ K+ nặng vì Glucose kích thích tiết Insulin đẩy K+ vào tế bào làm hạ K+ máu nặng hơn!)',
    incompatibilities: 'KHÔNG pha chung Amphotericin B, Diazepam, Phenytoin.',
    routeWarning: '⛔ CẢNH BÁO ĐỎ: TUYỆT ĐỐI KHÔNG TIÊM TĨNH MẠCH TRỰC TIẾP (IV PUSH) — GÂY NGỪNG TIM TỨC THÌ! Kiểm tra BN có nước tiểu trước khi bù Kali.',
    nursingOrderTemplate: ({ totalDrug, volumeMl, dose, rateMlPerHr }) =>
      `KCl 10% ${totalDrug} mEq (≈ ${(totalDrug / 13.4).toFixed(1)} ống 1g/10ml) pha đều trong ${volumeMl}ml NaCl 0.9%, truyền TM tốc độ ${rateMlPerHr.toFixed(0)} ml/giờ (${dose} mEq/giờ). Lắc kỹ chai dịch trước truyền, theo dõi ECG và K+ máu sau bù.`,
  },
];

export function calculatePumpRateMlPerHr(
  drug: VnIvPumpDrug,
  totalDrug: number,
  volumeMl: number,
  dose: number,
  weightKg: number
): { rateMlPerHr: number; concentrationText: string } {
  const safeVol = Math.max(1, volumeMl);
  const safeDrug = Math.max(0.0001, totalDrug);
  const safeWt = Math.max(1, weightKg);

  if (drug.doseUnit === 'mcg/kg/phút') {
    // totalDrug is in mg -> convert to mcg (* 1000)
    const concMcgPerMl = (safeDrug * 1000) / safeVol;
    const rate = (dose * safeWt * 60) / concMcgPerMl;
    return {
      rateMlPerHr: rate,
      concentrationText: `${concMcgPerMl.toFixed(0)} mcg/ml`,
    };
  }
  if (drug.doseUnit === 'UI/kg/giờ') {
    const concUiPerMl = safeDrug / safeVol;
    const rate = (dose * safeWt) / concUiPerMl;
    return {
      rateMlPerHr: rate,
      concentrationText: `${concUiPerMl.toFixed(2)} UI/ml`,
    };
  }
  // mg/giờ, UI/giờ, mEq/giờ
  const conc = safeDrug / safeVol;
  const rate = dose / conc;
  return {
    rateMlPerHr: rate,
    concentrationText: `${conc.toFixed(2)} ${drug.drugUnit}/ml`,
  };
}

export interface VnDrugPrepGuide {
  id: string;
  name: string;
  brands: string;
  group: 'Kháng sinh IV/PO' | 'Tiêu hóa / Steroid / Chống đông' | 'Giảm đau / Hô hấp / Bù dịch Nhi–Nội';
  packaging: string;
  reconstitution: string;
  dilutionAndInfusion: string;
  standardDose: string;
  renalOrSpecialNote: string;
  sampleOrder: string;
}

export const VN_DRUG_PREP_GUIDES: VnDrugPrepGuide[] = [
  {
    id: 'ceftriaxone',
    name: 'Ceftriaxone (Cephalosporin thế hệ 3)',
    brands: 'Rocephin 1g, Ceftriaxone Kabi 1g',
    group: 'Kháng sinh IV/PO',
    packaging: 'Lọ bột pha tiêm 1g (hoặc 2g)',
    reconstitution: 'Hoàn nguyên 1 lọ 1g với 10ml nước cất pha tiêm (lắc tan hoàn toàn).',
    dilutionAndInfusion: 'Liều 1g: có thể tiêm TMC chậm 3–5 phút HOẶC pha vào 50–100ml NaCl 0.9% / G5% truyền trong 30 phút (≈ 60 giọt/phút). Liều 2g (viêm màng não): BẮT BUỘC pha 100ml truyền TM ≥ 30 phút.',
    standardDose: 'Người lớn: 1–2g/ngày (viêm màng não: 2g mỗi 12 giờ). Trẻ em: 50–80 mg/kg/ngày (VMN: 100 mg/kg/ngày chia 2).',
    renalOrSpecialNote: '⛔ KHÔNG pha/truyền chung đường với dung dịch chứa CALCI (Ringer Lactat, Calci clorua/gluconat) — gây kết tủa phổi/thận chí tử ở trẻ sơ sinh! Không cần chỉnh liều suy thận trừ suy gan + suy thận đồng thời.',
    sampleOrder: 'Ceftriaxone 1g × 02 lọ + NaCl 0.9% 100ml, truyền tĩnh mạch trong 30 phút (LX giọt/phút), 01 lần/ngày (8h).',
  },
  {
    id: 'meropenem',
    name: 'Meropenem (Carbapenem)',
    brands: 'Meronem 500mg / 1g, Meropenem Kabi 1g',
    group: 'Kháng sinh IV/PO',
    packaging: 'Lọ bột pha tiêm 500mg hoặc 1g',
    reconstitution: 'Hoàn nguyên 1 lọ 1g với 20ml nước cất pha tiêm (lắc tan kỹ).',
    dilutionAndInfusion: 'Pha vào 100ml NaCl 0.9% (ưu tiên ổn định hơn G5% — trong G5% giảm hoạt lực nhanh sau 1 giờ!): truyền 30 phút (chuẩn) HOẶC truyền kéo dài 3 giờ (extended infusion) trong ICU/nhiễm khuẩn đa kháng.',
    standardDose: 'Người lớn: 1g mỗi 8 giờ (viêm màng não / P. aeruginosa nặng: 2g mỗi 8 giờ).',
    renalOrSpecialNote: 'BẮT BUỘC chỉnh liều suy thận: eGFR 26–50 → 1g mỗi 12h; eGFR 10–25 → 500mg mỗi 12h; eGFR < 10 → 500mg mỗi 24h. Tránh dùng chung Valproate (làm tụt nồng độ Valproate gây co giật!).',
    sampleOrder: 'Meropenem 1g × 01 lọ pha trong NaCl 0.9% 100ml, truyền tĩnh mạch trong 30 phút (hoặc 3 giờ qua BTĐ nếu ICU), mỗi 8 giờ (6h–14h–22h).',
  },
  {
    id: 'tazocin',
    name: 'Piperacillin / Tazobactam',
    brands: 'Tazocin 4.5g (4g Pip + 0.5g Tazo)',
    group: 'Kháng sinh IV/PO',
    packaging: 'Lọ bột đông khô 4.5g (hoặc 2.25g)',
    reconstitution: 'Hoàn nguyên 1 lọ 4.5g với 20ml nước cất pha tiêm hoặc NaCl 0.9% (lắc 2–3 phút mới tan hết).',
    dilutionAndInfusion: 'Pha tiếp vào 50–100ml NaCl 0.9% hoặc G5%, truyền TM trong 30 phút (hoặc kéo dài 3–4 giờ trong ICU để tối ưu T>MIC).',
    standardDose: 'Người lớn: 4.5g mỗi 6–8 giờ (nhiễm khuẩn bệnh viện / P. aeruginosa: 4.5g mỗi 6 giờ).',
    renalOrSpecialNote: 'Chỉnh liều suy thận khi eGFR < 40 ml/phút (2.25g mỗi 6h; eGFR < 20: 2.25g mỗi 8h). ⚠️ Tránh phối hợp Vancomycin + Tazocin kéo dài nếu có thể thay bằng Cefepime/Meropenem (tăng nguy cơ AKI gấp 2–3 lần!). Tương kỵ Ringer Lactat & Aminoglycosid.',
    sampleOrder: 'Piperacillin/Tazobactam 4.5g × 01 lọ pha NaCl 0.9% 100ml, truyền TM trong 30 phút (LX giọt/phút), mỗi 8 giờ (6h–14h–22h).',
  },
  {
    id: 'vancomycin',
    name: 'Vancomycin (Glycopeptid — MRSA)',
    brands: 'Vancomycin 500mg / 1g',
    group: 'Kháng sinh IV/PO',
    packaging: 'Lọ bột pha tiêm 500mg hoặc 1g',
    reconstitution: 'Lọ 500mg + 10ml nước cất; Lọ 1g + 20ml nước cất pha tiêm.',
    dilutionAndInfusion: 'BẮT BUỘC pha loãng nồng độ ≤ 5 mg/ml (tức 1g pha trong ít nhất 200–250ml NaCl 0.9% hoặc G5%). Truyền CHẬM ≥ 60 phút cho liều ≤ 1g và ≥ 90–120 phút cho liều > 1g (tốc độ tối đa ≤ 10–15 mg/phút)!',
    standardDose: 'Liều nạp nhiễm khuẩn nặng: 25–30 mg/kg; duy trì 15–20 mg/kg mỗi 8–12 giờ (theo dõi nồng độ đáy / AUC/MIC 400–600).',
    renalOrSpecialNote: '⚠️ Truyền nhanh gây Hội chứng Người Đỏ (đỏ bừng mặt cổ, ngứa, tụt HA do phóng thích Histamin — xử trí: ngừng/giảm chậm tốc độ + kháng Histamin, KHÔNG phải dị ứng thật!). Bắt buộc chỉnh liều theo eGFR & theo dõi Creatinin hàng ngày.',
    sampleOrder: 'Vancomycin 1g × 01 lọ pha trong NaCl 0.9% 250ml, truyền tĩnh mạch chậm trong 120 phút (XL giọt/phút), mỗi 12 giờ (8h–20h).',
  },
  {
    id: 'augmentin',
    name: 'Amoxicillin / Clavulanate (PO & IV)',
    brands: 'Augmentin 1g viên, 625mg viên, gói bột 250mg/500mg, lọ IV 1.2g',
    group: 'Kháng sinh IV/PO',
    packaging: 'Viên 1g (875/125), viên 625mg (500/125), gói bột pha hỗn dịch 250mg/500mg, lọ IV 1.2g (1g/200mg)',
    reconstitution: 'Đường uống gói bột: hòa 1 gói vào ~20–30ml nước sôi để nguội, khuấy đều uống ngay. Đường IV: lọ 1.2g + 20ml nước cất.',
    dilutionAndInfusion: 'Uống NGAY ĐẦU BỮA ĂN (giảm tối đa đau bụng/tiêu chảy & tăng hấp thu Clavulanate!). Đường IV: tiêm TMC 3–4 phút hoặc pha 50–100ml NaCl 0.9% truyền 30 phút (KHÔNG pha Glucose 5% — giảm ổn định!).',
    standardDose: 'Người lớn: 1 viên 1g × 2 lần/ngày (hoặc 1 viên 625mg × 3 lần/ngày). Trẻ em: 45–90 mg Amox/kg/ngày chia 2–3 lần.',
    renalOrSpecialNote: 'Chỉnh liều khi eGFR < 30 ml/phút (KHÔNG dùng viên 1g [875/125] khi eGFR < 30; chuyển sang 625mg mỗi 12h). Hỏi kỹ tiền sử dị ứng Penicillin!',
    sampleOrder: 'Augmentin 1g × 02 viên/ngày, uống 01 viên/lần ngay đầu bữa ăn sáng – tối (8h–20h) × 7 ngày.',
  },
  {
    id: 'esomeprazole_iv',
    name: 'Esomeprazole / Omeprazole IV (Xuất huyết tiêu hóa cao)',
    brands: 'Nexium 40mg IV, Losec 40mg IV',
    group: 'Tiêu hóa / Steroid / Chống đông',
    packaging: 'Lọ bột pha tiêm 40mg',
    reconstitution: 'Hoàn nguyên 1 lọ 40mg với 5ml NaCl 0.9%.',
    dilutionAndInfusion: 'Phác đồ XHTH do loét dạ dày tá tràng: Bolus 80mg (2 lọ pha 50–100ml NaCl 0.9% truyền trong 30 phút), sau đó duy trì 8 mg/giờ liên tục trong 72h (pha 2 lọ = 80mg vào 40ml NaCl 0.9% → 2 mg/ml, chạy BTĐ 4 ml/giờ, thay bơm mỗi 10–12h).',
    standardDose: 'Loét thường / dự phòng stress ulcer: 40mg IV 1 lần/ngày (tiêm TMC ≥ 3 phút hoặc truyền 15–30 phút). XHTH: 80mg bolus + 8 mg/h × 72h.',
    renalOrSpecialNote: 'Nếu BN đang dùng Clopidogrel (Plavix), ƯU TIÊN Pantoprazole/Rabeprazole thay cho Omeprazole/Esomeprazole để tránh ức chế CYP2C19 làm giảm tác dụng chống kết tập tiểu cầu!',
    sampleOrder: 'Esomeprazole 40mg × 02 lọ (80mg) pha NaCl 0.9% 100ml truyền TM 30 phút; sau đó pha 80mg đủ 40ml NaCl 0.9% truyền BTĐ 4 ml/giờ duy trì 72 giờ.',
  },
  {
    id: 'solumedrol',
    name: 'Methylprednisolone (Corticoid IV/PO)',
    brands: 'Solu-Medrol 40mg / 125mg / 500mg, Medrol 4mg / 16mg viên',
    group: 'Tiêu hóa / Steroid / Chống đông',
    packaging: 'Lọ bột 40mg (kèm dung môi 1ml) hoặc 125mg; Viên nén 4mg / 16mg',
    reconstitution: 'Ấn nắp pít-tông hòa tan bột trong dung môi sẵn có (hoặc 2ml nước cất).',
    dilutionAndInfusion: 'Liều 40mg: tiêm TMC chậm ≥ 5 phút hoặc pha 50ml NaCl 0.9% truyền 15–30 phút. Liều cao Pulse (250–1.000mg): BẮT BUỘC pha 100–250ml NaCl 0.9%/G5% truyền chậm ≥ 30–60 phút (truyền nhanh gây loạn nhịp tim/ngừng tim!). Đường uống: uống 1 lần duy nhất lúc 8h sáng SAU ĂN NO.',
    standardDose: 'Đợt cấp COPD/Hen nặng: 40mg IV mỗi 12–24h (hoặc Medrol 32–40mg uống sáng × 5 ngày). Phản vệ độ II–III hỗ trợ: 1–2 mg/kg IV.',
    renalOrSpecialNote: 'Theo dõi đường huyết (rất hay tăng đường huyết), huyết áp, Kali máu, và bảo vệ dạ dày (PPI) nếu có nguy cơ XHTH/dùng kèm NSAID hoặc chống đông.',
    sampleOrder: 'Methylprednisolone (Solu-Medrol) 40mg × 01 lọ pha NaCl 0.9% 50ml truyền TM chậm 20 phút lúc 8h sáng (sau ăn).',
  },
  {
    id: 'lovenox',
    name: 'Enoxaparin (LMWH — Chống đông tiêm dưới da)',
    brands: 'Lovenox 40mg/0.4ml, 60mg/0.6ml, 80mg/0.8ml (bơm tiêm đóng sẵn)',
    group: 'Tiêu hóa / Steroid / Chống đông',
    packaging: 'Bơm tiêm đóng sẵn 20mg/0.2ml, 40mg/0.4ml, 60mg/0.6ml, 80mg/0.8ml',
    reconstitution: 'KHÔNG pha loãng, KHÔNG đuổi bọt khí nhỏ trong bơm tiêm đóng sẵn (bọt khí giúp đẩy hết giọt thuốc cuối & giảm bầm tím)!',
    dilutionAndInfusion: 'Tiêm DƯỚI DA (SC) sâu vùng bụng trước–bên (cách rốn ≥ 5cm), véo da tạo nếp, đâm kim thẳng góc 90°, KHÔNG xoa bóp sau tiêm. Tuyệt đối KHÔNG tiêm bắp (tụ máu lớn)!',
    standardDose: 'Dự phòng huyết khối: 40mg SC 1 lần/ngày. Điều trị DVT/PE/ACS: 1 mg/kg SC mỗi 12 giờ.',
    renalOrSpecialNote: 'eGFR 15–30 ml/phút: GIẢM CÒN 1 mg/kg × 1 lần/ngày (điều trị) hoặc 20–30mg × 1 lần/ngày (dự phòng). eGFR < 15: chuyển sang Heparin không phân đoạn (UFH)! Kiểm tra tiểu cầu tránh HIT.',
    sampleOrder: 'Lovenox 60mg/0.6ml × 02 bơm, tiêm dưới da sâu vùng bụng 01 bơm/lần mỗi 12 giờ (8h–20h), luân phiên trái–phải, không xoa sau tiêm.',
  },
  {
    id: 'paracetamol_peds_iv',
    name: 'Paracetamol (Truyền TM & Gói uống Nhi khoa)',
    brands: 'Perfalgan 1g/100ml, Efferalgan gói 80/150/250mg, Hapacol, viên 500mg',
    group: 'Giảm đau / Hô hấp / Bù dịch Nhi–Nội',
    packaging: 'Chai truyền sẵn 1g/100ml; Gói bột uống 80mg, 150mg, 250mg; Viên 500mg',
    reconstitution: 'Gói bột Nhi khoa: pha 1 gói với 20–30ml nước ấm/nguội khuấy tan hết. Chai truyền 1g/100ml: dùng trực tiếp không cần pha.',
    dilutionAndInfusion: 'Chai truyền 1g/100ml: truyền TM trong đúng 15 phút (≈ 130 giọt/phút). Khoảng cách tối thiểu giữa 2 liều ≥ 4–6 giờ.',
    standardDose: 'Người lớn ≥ 50kg: 1g/lần (tối đa 4g/24h; suy gan/nghiện rượu tối đa 2g/24h). Trẻ em & người < 50kg: 10–15 mg/kg/lần mỗi 4–6h (tối đa 60 mg/kg/ngày).',
    renalOrSpecialNote: 'Chống chỉ định suy tế bào gan nặng. Tránh cộng dồn vô tình với các gói cảm cúm (Decolgen, Tiffy, Ultracet) có chứa sẵn Paracetamol gây ngộ độc gan cấp!',
    sampleOrder: 'Paracetamol 1g/100ml × 01 chai, truyền tĩnh mạch trong 15 phút khi sốt ≥ 38.5°C hoặc đau nhiều (lặp lại tối thiểu sau 6 giờ, không quá 4 chai/24h).',
  },
  {
    id: 'ventolin_neb',
    name: 'Salbutamol / Ipratropium khí dung (Cơn Hen & COPD cấp)',
    brands: 'Ventolin Nebules 2.5mg/2.5ml hoặc 5mg/2.5ml; Combivent 2.5ml',
    group: 'Giảm đau / Hô hấp / Bù dịch Nhi–Nội',
    packaging: 'Ống nhựa khí dung 2.5ml (Ventolin 2.5mg hoặc 5mg; Combivent = Salbutamol 2.5mg + Ipratropium 0.5mg)',
    reconstitution: 'Bẻ đầu ống nhựa nhỏ vào cốc bầu khí dung.',
    dilutionAndInfusion: 'Pha thêm NaCl 0.9% vừa đủ tổng thể tích 4–5ml trong cốc khí dung (để sương ra đều trong 8–10 phút). Chạy khí dung với lưu lượng Oxy 6–8 lít/phút (ở BN COPD có nguy cơ tăng CO2: dùng khí nén air hoặc kiểm soát SpO2 88–92%!).',
    standardDose: 'Cơn hen cấp nặng: Salbutamol 5mg khí dung mỗi 20 phút × 3 lần trong giờ đầu, sau đó mỗi 1–4 giờ theo đáp ứng.',
    renalOrSpecialNote: 'Theo dõi nhịp tim nhanh, run tay và HẠ KALI MÁU khi khí dung nhiều lần liên tiếp!',
    sampleOrder: 'Ventolin 5mg/2.5ml × 01 ống + NaCl 0.9% 2ml, khí dung qua mask với lưu lượng 6 lít/phút × 3 lần cách nhau 20 phút; đánh giá lại SpO2 và ran rít sau khí dung.',
  },
  {
    id: 'oresol',
    name: 'Oresol áp lực thẩm thấu thấp (Bù dịch tiêu chảy cấp)',
    brands: 'Oresol 245 mOsm/L (gói pha 200ml hoặc gói pha 1.000ml)',
    group: 'Giảm đau / Hô hấp / Bù dịch Nhi–Nội',
    packaging: 'Gói nhỏ pha 200ml nước HOẶC gói lớn pha 1.000ml nước (ĐỌC KỸ NHÃN TRƯỚC KHI PHA!)',
    reconstitution: 'Đong ĐÚNG thể tích nước sôi để nguội ghi trên bao bì (200ml hoặc 1.000ml) rồi đổ trọn 1 gói vào khuấy tan hoàn toàn.',
    dilutionAndInfusion: '⛔ TUYỆT ĐỐI KHÔNG chia nửa gói pha ước lượng, KHÔNG pha đặc hơn hướng dẫn (gây tăng Natri máu nặng, co giật, phù não ở trẻ em!). Uống từng thìa nhỏ cách 1–2 phút; dung dịch đã pha chỉ dùng trong 24 giờ.',
    standardDose: 'Phác đồ A (không mất nước): uống sau mỗi lần đi ngoài (< 2 tuổi: 50–100ml; 2–10 tuổi: 100–200ml). Phác đồ B (có mất nước): 75 ml/kg uống trong 4 giờ.',
    renalOrSpecialNote: 'Nếu trẻ nôn, đợi 10 phút rồi cho uống lại chậm hơn từng thìa nhỏ. Bổ sung Kẽm 10–20mg/ngày × 10–14 ngày ở trẻ tiêu chảy cấp.',
    sampleOrder: 'Oresol 245 (gói pha 200ml) × 04 gói, pha đúng 01 gói với 200ml nước sôi để nguội, cho uống từng ngụm nhỏ theo nhu cầu / sau mỗi lần tiêu lỏng; hủy phần dư sau 24 giờ.',
  },
];

export interface EmergencyPocketCard {
  id: string;
  title: string;
  subtitle: string;
  severity: 'critical' | 'urgent';
  source: string;
  first5MinSteps: string[];
  exactDrugs: string[];
  criticalTraps: string[];
}

export const EMERGENCY_POCKET_CARDS: EmergencyPocketCard[] = [
  {
    id: 'anaphylaxis',
    title: 'Sốc Phản Vệ (Độ II – III – IV)',
    subtitle: 'Chuẩn Thông tư 51/2017/TT-BYT — Xử trí ngay tại chỗ',
    severity: 'critical',
    source: 'Thông tư 51/2017/TT-BYT — Bộ Y tế Việt Nam',
    first5MinSteps: [
      '1. NGỪNG NGAY thuốc / dị nguyên đang tiếp xúc (giữ kim luồn nếu đang truyền).',
      '2. Gọi hỗ trợ cấp cứu, đặt BN nằm đầu thấp (nâng chân), nghiêng đầu nếu nôn; thở Oxy 6–10 L/p qua mask.',
      '3. TIÊM BẮP ADRENALIN NGAY LẬP TỨC (mặt trước–ngoài đùi) — KHÔNG chờ lấy ven, KHÔNG thay bằng Corticoid hay Diphenhydramin!',
      '4. Lập 2 đường truyền TM lớn, truyền nhanh NaCl 0.9% 500–1.000ml (trẻ em 20 ml/kg) nếu tụt HA.',
      '5. Đánh giá lại mỗi 3–5 phút; lặp lại Adrenalin IM nếu chưa cải thiện; nếu vẫn tụt HA → chuyển truyền TM liên tục Adrenalin qua BTĐ.',
    ],
    exactDrugs: [
      'Adrenalin 1mg/1ml TIÊM BẮP (1/2 ống = 0.5ml cho người lớn; trẻ >30kg: 0.5ml; 20–30kg: 0.3ml; 10–20kg: 0.25ml; <10kg: 0.2ml hoặc 0.01 mg/kg).',
      'Lặp lại mỗi 3–5 phút nếu mạch/HA chưa lên.',
      'Thuốc hỗ trợ (hàng thứ 2, SAU Adrenalin): Methylprednisolone 1–2 mg/kg IV + Diphenhydramin 25–50mg IV/IM.',
    ],
    criticalTraps: [
      'SAI LẦM CHẾT NGƯỜI #1: Tiêm Corticoid hoặc Dimedrol trước mà trì hoãn Adrenalin!',
      'SAI LẦM #2: Tiêm dưới da (hấp thu quá chậm) hoặc tiêm TM trực tiếp Adrenalin nguyên chất khi chưa ngừng tuần hoàn (gây rung thất / xuất huyết não!).',
    ],
  },
  {
    id: 'hyperkalemia',
    title: 'Tăng Kali Máu Nặng (K+ ≥ 6.5 hoặc biến đổi ECG)',
    subtitle: 'Sóng T cao nhọn, mất sóng P, QRS giãn rộng → Nguy cơ rung thất',
    severity: 'critical',
    source: 'KDIGO / AHA ACLS & Phác đồ Hồi sức BV Bạch Mai',
    first5MinSteps: [
      '1. Mắc Monitor ECG liên tục, chụp ECG 12 chuyển đạo NGAY.',
      '2. ỔN ĐỊNH MÀNG TẾ BÀO CƠ TIM TRƯỚC (tác dụng sau 1–3 phút, không làm hạ K+ máu nhưng ngăn ngừng tim!).',
      '3. ĐẨY K+ VÀO NỘI BÀO (tác dụng sau 15–30 phút): Insulin nhanh + Glucose + Khí dung Salbutamol liều cao.',
      '4. THẢI K+ RA KHỎI CƠ THỂ: Furosemid IV (nếu còn nước tiểu) / Nhựa trao đổi ion (Resonium) / Chỉ định LỌC MÁU CẤP CỨU nếu suy thận vô niệu hoặc K+ kháng trị.',
    ],
    exactDrugs: [
      'Calci Gluconat 10% 10ml (1g) tiêm TM chậm 2–5 phút (lặp lại sau 5–10 phút nếu ECG chưa hết giãn QRS).',
      'Insulin Actrapid 10 UI IV + Glucose 20% 125ml (hoặc G30% 85ml = 25g Glucose) truyền nhanh 15–30 phút (nếu Glucose máu > 14 mmol/L thì chỉ cần Insulin không cần thêm Glucose).',
      'Salbutamol (Ventolin) 10–20mg khí dung trong 10–15 phút (liều gấp 2–4 lần cơn hen!).',
      'Furosemid 40–80mg IV (nếu còn nước tiểu).',
    ],
    criticalTraps: [
      'Đừng quên kiểm tra lại đường huyết mao mạch sau 1h, 2h, 4h dùng Insulin (nguy cơ hạ đường huyết muộn đặc biệt ở BN suy thận!).',
      'Nếu K+ tăng giả (mẫu máu tan máu, garo quá lâu, tăng tiểu cầu/bạch cầu cực cao) nhưng ECG hoàn toàn bình thường → lấy lại mẫu máu tĩnh mạch chuẩn xác nhận.',
    ],
  },
  {
    id: 'acls_arrest',
    title: 'Ngừng Tuần Hoàn Hô Hấp (ACLS Người Lớn)',
    subtitle: 'Ép tim chất lượng cao — Khử rung sớm — Tìm 5H / 5T',
    severity: 'critical',
    source: 'AHA ACLS Guidelines & Phác đồ Cấp cứu A9 Bạch Mai',
    first5MinSteps: [
      '1. Xác nhận không đáp ứng + không thở / thở ngáp cá + mất mạch cảnh (kiểm tra ≤ 10 giây) → Gọi đội cấp cứu & lấy máy sốc điện.',
      '2. ÉP TIM NGAY: tần số 100–120 lần/phút, sâu 5–6 cm, nảy ngực hoàn toàn, hạn chế gián đoạn < 10 giây; tỷ lệ 30:2 (nếu đã đặt NKQ: ép liên tục + bóp bóng 10 lần/phút).',
      '3. Kiểm tra nhịp mỗi 2 phút: Nhịp CÓ SỐC ĐIỆN (VF / pVT) → Sốc điện ngay 200J (hai pha) → ép tim lại ngay 2 phút!',
      '4. Nhịp KHÔNG SỐC ĐIỆN (Vô tâm thu / PEA) → KHÔNG sốc điện, tiêm Adrenalin 1mg IV sớm nhất có thể và tiếp tục ép tim.',
      '5. Truy tìm nguyên nhân đảo ngược 5H (Giảm thể tích, Thiếu Oxy, Toan hóa, Hạ/Tăng K+, Hạ thân nhiệt) & 5T (Tràn khí màng phổi áp lực, Chèn ép tim cấp, Ngộ độc, Huyết khối phổi, Huyết khối mạch vành).',
    ],
    exactDrugs: [
      'Adrenalin 1mg IV/IO mỗi 3–5 phút (đuổi nhanh 20ml NaCl 0.9% + nâng tay sau tiêm).',
      'Amiodaron (Cordarone) nếu VF/pVT kháng trị sau sốc điện lần 3: liều 1 = 300mg IV bolus; liều 2 = 150mg IV (nếu cần).',
    ],
    criticalTraps: [
      'KHÔNG ngừng ép tim quá 10 giây để đặt ống nội khí quản hay bắt mạch!',
      'KHÔNG bóp bóng quá nhanh/quá mạnh (tăng áp lực lồng ngực làm giảm máu về tim và giảm tưới máu mạch vành).',
    ],
  },
  {
    id: 'hypertensive_emergency',
    title: 'Cơn Tăng Huyết Áp Cấp Cứu (Có tổn thương cơ quan đích)',
    subtitle: 'HA ≥ 180/120 mmHg kèm Phù phổi cấp / Đột quỵ / ACS / Bóc tách ĐMC / Sản giật',
    severity: 'urgent',
    source: 'ESC 2024 Hypertension Guidelines & Hội Tim mạch học VN',
    first5MinSteps: [
      '1. Phân biệt NGAY: Tăng HA Cấp cứu (có tổn thương cơ quan đích → dùng thuốc IV bơm tiêm điện) vs Tăng HA Khẩn trương (không tổn thương cơ quan đích → hạ từ từ bằng thuốc uống, KHÔNG hạ vọt!).',
      '2. Mục tiêu chung: Hạ không quá 20–25% HA trung bình (MAP) trong giờ đầu, sau đó về 160/100 mmHg trong 2–6 giờ tiếp theo.',
      '3. NGOẠI LỆ CỰC QUAN TRỌNG:',
      '   • Bóc tách ĐMC cấp: hạ NHANH HATT < 120 mmHg & nhịp tim < 60 l/p trong 20 phút (chẹn Beta IV trước rồi mới giãn mạch!).',
      '   • Đột quỵ thiếu máu não cấp: KHÔNG hạ HA trừ khi ≥ 220/120 mmHg (hoặc ≥ 185/110 nếu tiêu sợi huyết!).',
    ],
    exactDrugs: [
      'Nicardipin (Loxen) BTĐ: khởi đầu 5 mg/giờ, tăng 2.5 mg/giờ mỗi 5–15 phút (tối đa 15 mg/giờ).',
      'Phù phổi cấp do THA: Nitroglycerin BTĐ 5–10 mcg/phút + Furosemid IV + thở máy không xâm nhập CPAP/BiPAP.',
      'Tiền sản giật nặng / Sản giật: Labetalol IV hoặc Nicardipin IV + Magnesium Sulfate (MgSO4) dự phòng/cắt cơn giật.',
    ],
    criticalTraps: [
      '⛔ TUYỆT ĐỐI KHÔNG dùng Nifedipin nhỏ dưới lưỡi (Adalat viên nang chọc nhỏ lưỡi) — gây tụt HA đột ngột không kiểm soát, nhồi máu não/cơ tim!',
    ],
  },
  {
    id: 'hypoglycemia',
    title: 'Hôn Mê / Lơ Mơ Hạ Đường Huyết Nặng',
    subtitle: 'Glucose máu < 3.0 mmol/L (54 mg/dL) kèm rối loạn ý thức',
    severity: 'critical',
    source: 'ADA Standards of Care 2025 & Phác đồ Cấp cứu BYT',
    first5MinSteps: [
      '1. Bấm đường huyết mao mạch NGAY cho MỌI bệnh nhân rối loạn ý thức / co giật / yếu liệt mới xuất hiện!',
      '2. Đường truyền TM: Bơm ngay Glucose ưu trương 20% hoặc 30% (tổng ~15–25g Glucose).',
      '3. Nếu BN NGHIỆN RƯỢU / SUY DINH DƯỠNG / NÔN KÉO DÀI: Tiêm Thiamin (Vitamin B1) 100mg IV trước hoặc cùng lúc với Glucose để phòng Bệnh não Wernicke!',
      '4. Kiểm tra lại đường huyết sau 15 phút; duy trì truyền G5%–G10% nếu hạ đường huyết do Sulfonylurea (Gliclazid/Glimepirid) hoặc Insulin tác dụng kéo dài (theo dõi ít nhất 24h!).',
    ],
    exactDrugs: [
      'Glucose 30% 50–80ml IV chậm (hoặc Glucose 20% 75–125ml IV; trẻ em: Glucose 10% 2 ml/kg IV).',
      'Thiamin (Vitamin B1) 100mg IV/IM (nhóm nguy cơ thiếu B1).',
      'Nếu không lấy được ven: Glucagon 1mg IM.',
    ],
    criticalTraps: [
      'Hạ đường huyết do uống nhóm Sulfonylurea (Diamicron, Amaryl) hay TÁI PHÁT sau vài giờ — tuyệt đối không cho BN về ngay sau khi tỉnh!',
    ],
  },
  {
    id: 'status_epilepticus',
    title: 'Trạng Thái Động Kinh (Co giật > 5 phút)',
    subtitle: 'Cắt cơn trong 5–20 phút đầu để ngăn tổn thương não không hồi phục',
    severity: 'critical',
    source: 'AES / Neurocritical Care Guidelines',
    first5MinSteps: [
      '1. Phút 0–5: Bảo vệ đường thở, nằm nghiêng an toàn, thở Oxy, KHÔNG nhét vật cứng/vắt chanh vào miệng! Bấm Glucose mao mạch ngay (nếu hạ → bù Glucose!).',
      '2. Phút 5–20 (Hàng 1 — Benzodiazepin): Tiêm Midazolam IM (nếu chưa có ven) hoặc Diazepam/Midazolam IV chậm.',
      '3. Phút 20–40 (Hàng 2 — nếu còn co giật): Truyền nạp Levetiracetam IV hoặc Natri Valproate IV.',
      '4. Sau 40 phút (Kháng trị): Đặt ống nội khí quản + an thần truyền liên tục (Midazolam / Propofol) tại ICU.',
    ],
    exactDrugs: [
      'Midazolam 10mg IM (nếu BN > 40kg chưa có ven) HOẶC Diazepam 10mg IV chậm 2 mg/phút (lặp lại 1 lần sau 5 phút nếu cần).',
      'Hàng 2: Levetiracetam 60 mg/kg IV (tối đa 4.500mg) truyền trong 15 phút HOẶC Natri Valproate 40 mg/kg IV (tối đa 3.000mg) trong 10 phút.',
    ],
    criticalTraps: [
      'Luôn chuẩn bị sẵn bóng Ambu & dụng cụ đặt NKQ khi tiêm Benzodiazepin IV vì nguy cơ ức chế hô hấp!',
    ],
  },
];

// Deterministic ABG Acid-Base Solver (pure clinical math — zero AI hallucination!)
export interface AbgInput {
  ph: number;
  paco2: number; // mmHg
  hco3: number; // mEq/L
  na: number; // mEq/L
  cl: number; // mEq/L
  albumin: number; // g/L (normal ~40 g/L)
}

export interface AbgAnalysisResult {
  primaryDisorder: string;
  compensationDetail: string;
  anionGap: number;
  correctedAnionGap: number;
  deltaRatioText: string | null;
  clinicalSummary: string[];
  severity: 'normal' | 'warning' | 'critical';
}

export function solveAbgExact(input: AbgInput): AbgAnalysisResult {
  const { ph, paco2, hco3, na, cl, albumin } = input;
  const ag = na - (cl + hco3);
  // Albumin in g/L: normal 40 g/L -> add 0.25 * (40 - albumin)
  const correctedAg = ag + 0.25 * (40 - albumin);
  const summary: string[] = [];

  let primaryDisorder = 'Thăng bằng kiềm – toan gần bình thường';
  let compensationDetail = 'Các chỉ số pH, PaCO₂, HCO₃⁻ nằm quanh ngưỡng sinh lý (hoặc rối loạn hỗn hợp bù trừ chéo).';
  let deltaRatioText: string | null = null;
  let severity: 'normal' | 'warning' | 'critical' = 'normal';

  if (ph < 7.2 || ph > 7.55) severity = 'critical';
  else if (ph < 7.35 || ph > 7.45 || correctedAg > 14) severity = 'warning';

  if (ph < 7.35) {
    // Acidemia
    if (hco3 < 22 && paco2 <= 45) {
      primaryDisorder = correctedAg > 12 ? 'Toan chuyển hóa tăng khoảng trống Anion (HAGMA)' : 'Toan chuyển hóa khoảng trống Anion bình thường (NAGMA)';
      const winterLow = 1.5 * hco3 + 8 - 2;
      const winterHigh = 1.5 * hco3 + 8 + 2;
      if (paco2 >= winterLow && paco2 <= winterHigh) {
        compensationDetail = `Công thức Winter: PaCO₂ dự kiến = ${winterLow.toFixed(1)} – ${winterHigh.toFixed(1)} mmHg. PaCO₂ thực tế (${paco2}) nằm trong khoảng → Hô hấp bù trừ phù hợp (Toan chuyển hóa đơn thuần).`;
      } else if (paco2 > winterHigh) {
        compensationDetail = `Công thức Winter: PaCO₂ dự kiến = ${winterLow.toFixed(1)} – ${winterHigh.toFixed(1)} mmHg. PaCO₂ thực tế (${paco2}) CAO HƠN dự kiến → Kèm theo TOAN HÔ HẤP (ứ CO₂ / suy hô hấp phối hợp)!`;
        severity = 'critical';
      } else {
        compensationDetail = `Công thức Winter: PaCO₂ dự kiến = ${winterLow.toFixed(1)} – ${winterHigh.toFixed(1)} mmHg. PaCO₂ thực tế (${paco2}) THẤP HƠN dự kiến → Kèm theo KIỀM HÔ HẤP (tăng thông khí phối hợp, vd: nhiễm khuẩn huyết, ngộ độc Salicylat).`;
      }
    } else if (paco2 > 45 && hco3 >= 22) {
      primaryDisorder = 'Toan hô hấp (Tăng CO₂ máu)';
      const expectedAcuteHco3 = 24 + 0.1 * (paco2 - 40);
      const expectedChronicHco3 = 24 + 0.35 * (paco2 - 40);
      compensationDetail = `HCO₃⁻ dự kiến nếu CẤP ≈ ${expectedAcuteHco3.toFixed(1)} mEq/L; nếu MẠN (COPD) ≈ ${expectedChronicHco3.toFixed(1)} mEq/L. Thực tế HCO₃⁻ = ${hco3} → ${
        Math.abs(hco3 - expectedAcuteHco3) < Math.abs(hco3 - expectedChronicHco3)
          ? 'Gợi ý Toan hô hấp CẤP (hoặc đợt cấp trên nền mạn).'
          : 'Gợi ý Toan hô hấp MẠN đã có bù trừ thận.'
      }`;
    } else if (paco2 > 45 && hco3 < 22) {
      primaryDisorder = 'Rối loạn hỗn hợp nặng: TOAN CHUYỂN HÓA + TOAN HÔ HẤP';
      compensationDetail = 'Cả PaCO₂ tăng và HCO₃⁻ giảm cùng lúc đẩy pH tụt sâu — cần đánh giá thông khí và nguyên nhân toan chuyển hóa khẩn cấp!';
      severity = 'critical';
    }
  } else if (ph > 7.45) {
    // Alkalemia
    if (hco3 > 26 && paco2 >= 35) {
      primaryDisorder = 'Kiềm chuyển hóa';
      const expectedPaco2 = 0.7 * (hco3 - 24) + 40;
      compensationDetail = `PaCO₂ bù trừ dự kiến ≈ ${(expectedPaco2 - 5).toFixed(1)} – ${(expectedPaco2 + 5).toFixed(1)} mmHg. Thực tế PaCO₂ = ${paco2} → ${
        paco2 < expectedPaco2 - 5
          ? 'Kèm Kiềm hô hấp phối hợp.'
          : paco2 > expectedPaco2 + 5
            ? 'Kèm Toan hô hấp phối hợp.'
            : 'Hô hấp bù trừ phù hợp.'
      }`;
    } else if (paco2 < 35 && hco3 <= 26) {
      primaryDisorder = 'Kiềm hô hấp (Tăng thông khí)';
      const expectedAcuteHco3 = 24 - 0.2 * (40 - paco2);
      const expectedChronicHco3 = 24 - 0.45 * (40 - paco2);
      compensationDetail = `HCO₃⁻ dự kiến CẤP ≈ ${expectedAcuteHco3.toFixed(1)}; MẠN ≈ ${expectedChronicHco3.toFixed(1)} mEq/L. Thực tế HCO₃⁻ = ${hco3}. Luôn loại trừ thuyên tắc phổi, thiếu oxy, nhiễm khuẩn huyết sớm, lo âu/đau.`;
    } else if (paco2 < 35 && hco3 > 26) {
      primaryDisorder = 'Rối loạn hỗn hợp: KIỀM CHUYỂN HÓA + KIỀM HÔ HẤP';
      compensationDetail = 'Cả PaCO₂ giảm và HCO₃⁻ tăng — nguy cơ loạn nhịp tim & hạ Calci ion hóa gây co giật!';
      severity = 'critical';
    }
  } else if (correctedAg > 14) {
    primaryDisorder = 'pH bình thường NHƯNG có Toan chuyển hóa tăng Anion Gap tiềm ẩn (HAGMA bị che lấp bởi Kiềm phối hợp!)';
    compensationDetail = `Anion Gap hiệu chỉnh = ${correctedAg.toFixed(1)} (> 12) chứng tỏ có acid cố định tích tụ dù pH nằm trong 7.35–7.45.`;
  }

  // Delta-Delta Ratio for HAGMA
  if (correctedAg > 12) {
    const deltaAg = correctedAg - 12;
    const deltaHco3 = 24 - hco3;
    if (deltaHco3 > 0) {
      const ratio = deltaAg / deltaHco3;
      if (ratio < 0.8) {
        deltaRatioText = `Tỷ số Delta/Delta = ${ratio.toFixed(2)} (< 0.8) → HAGMA kèm TOAN CHUYỂN HÓA KHÔNG TĂNG AG (NAGMA, vd: tiêu chảy, truyền nhiều NaCl 0.9%, toan ống thận).`;
      } else if (ratio <= 2.0) {
        deltaRatioText = `Tỷ số Delta/Delta = ${ratio.toFixed(2)} (0.8 – 2.0) → HAGMA đơn thuần (gợi ý nhóm GOLDMARK: Lactat, DKA, Suy thận, Ngộ độc Methanol/Ethylene glycol/Salicylat).`;
      } else {
        deltaRatioText = `Tỷ số Delta/Delta = ${ratio.toFixed(2)} (> 2.0) → HAGMA kèm KIỀM CHUYỂN HÓA phối hợp (vd: nôn nhiều, dùng lợi tiểu) hoặc Toan hô hấp mạn nền (COPD).`;
      }
    } else {
      deltaRatioText = `Anion Gap hiệu chỉnh tăng (${correctedAg.toFixed(1)}) nhưng HCO₃⁻ ≥ 24 → Chắc chắn có HAGMA phối hợp KIỀM CHUYỂN HÓA!`;
    }
  }

  summary.push(`Anion Gap thô = ${ag.toFixed(1)} mEq/L · Anion Gap hiệu chỉnh theo Albumin (${albumin} g/L) = ${correctedAg.toFixed(1)} mEq/L (bình thường 8–12).`);
  if (correctedAg > 12) {
    summary.push('Gợi ý nguyên nhân HAGMA (GOLDMARK): Glycols, Oxoproline, L-Lactate (sốc/thiếu máu cục bộ), D-Lactate, Methanol, Aspirin, Renal failure (ure máu cao), Ketoacidosis (DKA/đói/rượu).');
  } else if (ph < 7.35 && hco3 < 22) {
    summary.push('Gợi ý nguyên nhân NAGMA (HARD-UP): Tăng truyền NaCl 0.9%, Acetazolamide, Toan ống thận (RTA), Tiêu chảy mất HCO₃⁻, Dẫn lưu niệu quản-ruột, Dò tụy.');
  }

  return {
    primaryDisorder,
    compensationDetail,
    anionGap: ag,
    correctedAnionGap: correctedAg,
    deltaRatioText,
    clinicalSummary: summary,
    severity,
  };
}
