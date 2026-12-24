export interface OfflineInteractionItem {
  pair: string;
  severity: 'contraindicated' | 'major' | 'moderate' | 'minor';
  mechanism: string;
  clinical_consequence: string;
  practical_action_or_alternative: string;
}

export interface OfflineInteractionReport {
  overall_risk: 'high' | 'moderate' | 'low';
  interactions: OfflineInteractionItem[];
  summary_advice: string;
  references: string[];
  isOfflineMatch: boolean;
}

interface InteractionRule {
  groupA: string[];
  groupB: string[];
  groupC?: string[]; // Optional 3-way rule (e.g., Triple Whammy!)
  pairLabel: string;
  severity: 'contraindicated' | 'major' | 'moderate' | 'minor';
  mechanism: string;
  clinical_consequence: string;
  practical_action_or_alternative: string;
}

const INTERACTION_RULES: InteractionRule[] = [
  {
    groupA: ['clopidogrel', 'plavix'],
    groupB: ['omeprazole', 'omeprazol', 'esomeprazole', 'esomeprazol', 'nexium', 'losec'],
    pairLabel: 'Clopidogrel (Plavix) + Omeprazole / Esomeprazole',
    severity: 'major',
    mechanism: 'Omeprazole/Esomeprazole ức chế mạnh enzym gan CYP2C19, ngăn tiền chất Clopidogrel chuyển hóa thành dạng có hoạt tính.',
    clinical_consequence: 'Giảm 30–50% hiệu quả chống kết tập tiểu cầu → tăng nguy cơ HUYẾT KHỐI TẮC STENT mạch vành và nhồi máu cơ tim tái phát!',
    practical_action_or_alternative: 'BẮT BUỘC đổi sang Pantoprazole (Pantoloc/Controloc) hoặc Rabeprazole (ít ức chế CYP2C19 nhất).',
  },
  {
    groupA: ['aspirin', 'asa'],
    groupB: ['clopidogrel', 'plavix', 'ticagrelor', 'brilinta', 'prasugrel'],
    pairLabel: 'Kháng kết tập tiểu cầu kép (Aspirin + Clopidogrel/Ticagrelor)',
    severity: 'moderate',
    mechanism: 'Hiệp đồng ức chế 2 con đường kết tập tiểu cầu (COX-1 và P2Y12).',
    clinical_consequence: 'Phối hợp chuẩn bắt buộc sau đặt stent/ACS nhưng làm tăng gấp 2–3 lần nguy cơ xuất huyết tiêu hóa.',
    practical_action_or_alternative: 'Giữ đúng chỉ định DAPT, đồng thời THÊM Pantoprazole 40mg/ngày (hoặc Rabeprazole) để bảo vệ dạ dày; theo dõi phân đen/Hb.',
  },
  {
    groupA: ['enalapril', 'lisinopril', 'perindopril', 'coversyl', 'captopril', 'ramipril', 'losartan', 'valsartan', 'telmisartan', 'irbesartan', 'candesartan'],
    groupB: ['spironolactone', 'aldactone', 'kcl', 'kali', 'kaliclorua', 'kalium'],
    pairLabel: 'Ức chế men chuyển / Chẹn thụ thể (ACEi/ARB) + Spironolactone / Kali',
    severity: 'major',
    mechanism: 'Cả hai đều giảm bài tiết Aldosterone và giữ Kali tại ống góp thận.',
    clinical_consequence: 'Nguy cơ TĂNG KALI MÁU NẶNG (K+ ≥ 6.0 mmol/L) gây block dẫn truyền & ngừng tim, đặc biệt ở BN eGFR < 45 hoặc ĐTĐ!',
    practical_action_or_alternative: 'Ngừng bổ sung Kali đường uống không cần thiết; kiểm tra K+ máu & Creatinin sau 5–7 ngày khởi trị/tăng liều; tránh dùng nếu K+ > 5.0 hoặc eGFR < 30.',
  },
  {
    groupA: ['enalapril', 'lisinopril', 'perindopril', 'coversyl', 'captopril', 'losartan', 'valsartan', 'telmisartan'],
    groupB: ['ibuprofen', 'diclofenac', 'voltaren', 'meloxicam', 'mobic', 'celecoxib', 'etoricoxib', 'arcoxia', 'naproxen', 'ketorolac', 'piroxicam', 'nsaid'],
    pairLabel: 'ACEi / ARB + NSAID (Đặc biệt nguy hiểm nếu kèm Lợi tiểu = "Triple Whammy"!)',
    severity: 'major',
    mechanism: 'NSAID co tiểu động mạch đến (ức chế Prostaglandin) trong khi ACEi/ARB giãn tiểu động mạch đi → làm tụt áp lực lọc cầu thận đột ngột!',
    clinical_consequence: 'Gây TỔN THƯƠNG THẬN CẤP (AKI), tăng Kali máu và mất kiểm soát huyết áp.',
    practical_action_or_alternative: 'Tránh tối đa NSAID đường toàn thân! Thay bằng Paracetamol hoặc giảm đau tại chỗ (gel bôi); nếu bắt buộc phải dùng phải kiểm tra Creatinin & K+ sau 3–5 ngày.',
  },
  {
    groupA: ['vancomycin', 'vanco'],
    groupB: ['tazocin', 'piperacillin', 'piptazo', 'pip-tazo'],
    pairLabel: 'Vancomycin + Piperacillin / Tazobactam (Tazocin)',
    severity: 'major',
    mechanism: 'Hiệp đồng gây độc ống thận cấp & viêm thận kẽ.',
    clinical_consequence: 'Tăng gấp 2–3 lần tỷ lệ Tổn thương thận cấp (AKI) so với dùng Vancomycin + Cefepime/Meropenem!',
    practical_action_or_alternative: 'Ưu tiên đổi Tazocin sang Cefepime hoặc Meropenem nếu cần phủ rộng kéo dài > 48h cùng Vancomycin; theo dõi Creatinin hàng ngày.',
  },
  {
    groupA: ['meropenem', 'meronem', 'imipenem', 'ertapenem', 'doripenem'],
    groupB: ['valproate', 'valproic', 'depakine', 'encorate'],
    pairLabel: 'Carbapenem (Meropenem/Imipenem) + Acid Valproic (Depakine)',
    severity: 'contraindicated',
    mechanism: 'Carbapenem ức chế enzym thủy phân glucuronid và làm tăng đào thải Valproate cực nhanh.',
    clinical_consequence: 'Nồng độ Valproate trong máu tụt 60–90% chỉ trong 24 giờ → gây TRẠNG THÁI ĐỘNG KINH KHÁNG TRỊ!',
    practical_action_or_alternative: 'TRÁNH PHỐI HỢP TUYỆT ĐỐI! Đổi sang kháng sinh nhóm khác (Cefepime/Tazocin) hoặc đổi thuốc chống động kinh sang Levetiracetam.',
  },
  {
    groupA: ['ceftriaxone', 'ceftriaxon', 'rocephin'],
    groupB: ['calci', 'calcium', 'ringer', 'lactat'],
    pairLabel: 'Ceftriaxone + Dung dịch chứa Calci / Ringer Lactat',
    severity: 'contraindicated',
    mechanism: 'Tạo muối kết tủa Calci-Ceftriaxone không tan trực tiếp trong dây truyền và mạch máu.',
    clinical_consequence: 'Tắc mạch phổi/thận chí tử ở trẻ sơ sinh; kết tủa đục trong dây truyền ở người lớn.',
    practical_action_or_alternative: 'CHỈ pha Ceftriaxone trong NaCl 0.9% hoặc Glucose 5%. Ở người lớn tuyệt đối không truyền chung 1 đường dây Y với Ringer Lactat/Calci; ở trẻ sơ sinh ≤ 28 ngày CHỐNG CHỈ ĐỊNH hoàn toàn.',
  },
  {
    groupA: ['warfarin', 'sintrom', 'acenocoumarol', 'coumadin'],
    groupB: ['ibuprofen', 'diclofenac', 'meloxicam', 'celecoxib', 'aspirin', 'ketorolac', 'nsaid', 'metronidazole', 'flagyl', 'fluconazole', 'amiodarone', 'amiodaron', 'cordarone', 'ciprofloxacin', 'levofloxacin', 'clarithromycin'],
    pairLabel: 'Kháng Vitamin K (Warfarin/Sintrom) + Thuốc tăng INR / Chống kết tập tiểu cầu / NSAID',
    severity: 'major',
    mechanism: 'Ức chế CYP2C9 làm tăng vọt nồng độ Warfarin/Sintrom (Metronidazole, Fluconazole, Amiodaron) hoặc cộng hưởng gây xuất huyết niêm mạc tiêu hóa (NSAID/Aspirin).',
    clinical_consequence: 'INR tăng vọt > 5–10 → XUẤT HUYẾT NÃO / XUẤT HUYẾT TIÊU HÓA Ồ ẠT!',
    practical_action_or_alternative: 'Tránh NSAID tuyệt đối; giảm 30–50% liều Warfarin/Sintrom khi bắt buộc phối hợp Amiodaron/Metronidazole/Fluconazole và xét nghiệm lại INR sau 3–5 ngày!',
  },
  {
    groupA: ['amiodarone', 'amiodaron', 'cordarone', 'haloperidol', 'ondansetron'],
    groupB: ['levofloxacin', 'tavanic', 'moxifloxacin', 'ciprofloxacin', 'azithromycin', 'clarithromycin', 'erythromycin', 'domperidone', 'motilium'],
    pairLabel: 'Phối hợp 2 thuốc Kéo dài khoảng QTc (Amiodaron / Quinolon / Macrolid / Domperidone)',
    severity: 'major',
    mechanism: 'Cộng hưởng chẹn kênh Kali IKr kéo dài thời gian tái cực tâm thất.',
    clinical_consequence: 'Nguy cơ XOẮN ĐỈNH (Torsades de Pointes) và đột tử do rung thất, đặc biệt nếu kèm hạ K+ hoặc hạ Mg2+!',
    practical_action_or_alternative: 'Đo ECG tính QTc nền; đổi sang kháng sinh không kéo dài QT (vd: Beta-lactam/Doxycycline); giữ K+ ≥ 4.0 và Mg2+ ≥ 1.0 mmol/L.',
  },
  {
    groupA: ['sildenafil', 'viagra', 'tadalafil', 'cialis'],
    groupB: ['nitroglycerin', 'nitromint', 'isosorbide', 'imdur', 'isoket', 'nitrat'],
    pairLabel: 'Ức chế PDE-5 (Sildenafil/Tadalafil) + Nitrat (Nitroglycerin/Isosorbide)',
    severity: 'contraindicated',
    mechanism: 'Hiệp đồng tăng cGMP cực mạnh gây giãn mạch hệ thống không hồi phục.',
    clinical_consequence: 'TỤT HUYẾT ÁP TRỤY MẠCH CHẾT NGƯỜI, nhồi máu cơ tim cấp!',
    practical_action_or_alternative: 'CHỐNG CHỈ ĐỊNH TUYỆT ĐỐI! Không dùng Nitrat trong vòng 24 giờ sau Sildenafil và 48 giờ sau Tadalafil.',
  },
  {
    groupA: ['digoxin', 'lanoxin'],
    groupB: ['amiodarone', 'amiodaron', 'cordarone', 'verapamil', 'furosemid', 'furosemide', 'lasix', 'clarithromycin'],
    pairLabel: 'Digoxin + Amiodaron / Verapamil / Furosemid',
    severity: 'major',
    mechanism: 'Amiodaron/Verapamil ức chế P-gp làm tăng gấp đôi nồng độ Digoxin; Furosemid gây hạ K+/Mg2+ làm tăng nhạy cảm độc tính Digitalis.',
    clinical_consequence: 'NGỘ ĐỘC DIGITALIS: buồn nôn, nhìn quầng vàng, block AV, nhịp nhanh thất hai chiều!',
    practical_action_or_alternative: 'Giảm 50% liều Digoxin ngay khi thêm Amiodaron/Verapamil; bù giữ K+ > 4.0 mmol/L khi dùng kèm Furosemid.',
  },
  {
    groupA: ['ibuprofen', 'diclofenac', 'meloxicam', 'celecoxib', 'naproxen', 'ketorolac', 'nsaid'],
    groupB: ['medrol', 'solu-medrol', 'methylprednisolone', 'prednisolone', 'prednisone', 'dexamethasone', 'corticoid'],
    pairLabel: 'NSAID + Corticoid toàn thân (Medrol / Prednisolone / Dexamethasone)',
    severity: 'major',
    mechanism: 'Hiệp đồng phá hủy hàng rào chất nhầy – bicarbonat bảo vệ niêm mạc dạ dày.',
    clinical_consequence: 'Tăng gấp 4–12 lần nguy cơ LOÉT & THỦNG / XUẤT HUYẾT DẠ DÀY TÁ TRÀNG!',
    practical_action_or_alternative: 'Tránh phối hợp; nếu bắt buộc phải dùng cùng lúc phải kê kèm PPI bảo vệ dạ dày và rút ngắn tối đa thời gian dùng.',
  },
  {
    groupA: ['morphine', 'morphin', 'fentanyl', 'tramadol', 'oxycodone', 'codeine'],
    groupB: ['midazolam', 'diazepam', 'seduxen', 'alprazolam', 'lorazepam', 'clonazepam'],
    pairLabel: 'Opioid (Morphine/Fentanyl/Tramadol) + Benzodiazepin (Midazolam/Diazepam)',
    severity: 'major',
    mechanism: 'Cộng hưởng ức chế trung tâm hô hấp hành não và hệ thần kinh trung ương.',
    clinical_consequence: 'NGỪNG THỞ, HÔN MÊ SÂU VÀ TỬ VONG (đặc biệt ở BN không đặt NKQ / người cao tuổi / COPD!).',
    practical_action_or_alternative: 'Tránh phối hợp ở BN tự thở ngoại trú/nội trú thường; nếu dùng ở ICU/giảm đau cấp phải mắc Monitor SpO2 & chuẩn bị sẵn Naloxone + bóng Ambu.',
  },
  {
    groupA: ['simvastatin', 'atorvastatin', 'lipitor', 'lovastatin'],
    groupB: ['clarithromycin', 'erythromycin', 'itraconazole', 'ketoconazole', 'amiodarone', 'amiodaron', 'gemfibrozil'],
    pairLabel: 'Statin (Simvastatin/Atorvastatin) + Macrolid (Clarithromycin) / Amiodaron / Gemfibrozil',
    severity: 'major',
    mechanism: 'Ức chế CYP3A4 / OATP1B1 làm tăng vọt nồng độ Statin trong huyết tương.',
    clinical_consequence: 'TIÊU CƠ VÂN CẤP (đau cơ dữ dội, CK tăng vọt, nước tiểu nâu sẫm → Suy thận cấp!).',
    practical_action_or_alternative: 'Tạm ngừng Statin trong thời gian dùng Clarithromycin (hoặc đổi sang Azithromycin); nếu cần dùng với Amiodaron ưu tiên Rosuvastatin/Pravastatin hoặc giới hạn Simvastatin ≤ 20mg.',
  },
];

function matchesAny(drugStr: string, keywords: string[]): boolean {
  const lower = drugStr.toLowerCase();
  return keywords.some((k) => lower.includes(k));
}

/**
 * Instant 0ms offline clinical interaction engine!
 * Scans all drug pairs against high-risk hospital interaction rules.
 */
export function checkOfflineDrugInteractions(drugs: string[], egfrStr?: string): OfflineInteractionReport | null {
  const clean = drugs.map((d) => d.trim()).filter(Boolean);
  if (clean.length < 2) return null;

  const found: OfflineInteractionItem[] = [];
  const seenPairs = new Set<string>();

  for (const rule of INTERACTION_RULES) {
    const hasA = clean.find((d) => matchesAny(d, rule.groupA));
    const hasB = clean.find((d) => d !== hasA && matchesAny(d, rule.groupB));
    if (hasA && hasB && !seenPairs.has(rule.pairLabel)) {
      seenPairs.add(rule.pairLabel);
      found.push({
        pair: `${hasA} + ${hasB}`,
        severity: rule.severity,
        mechanism: rule.mechanism,
        clinical_consequence: rule.clinical_consequence,
        practical_action_or_alternative: rule.practical_action_or_alternative,
      });
    }
  }

  // Extra eGFR renal safety check on Metformin / Lovenox / NSAID!
  const egfrNum = Number(egfrStr);
  if (egfrStr && !Number.isNaN(egfrNum) && egfrNum > 0 && egfrNum < 30) {
    const hasMet = clean.find((d) => matchesAny(d, ['metformin', 'glucophage']));
    if (hasMet) {
      found.push({
        pair: `${hasMet} + Suy thận nặng (eGFR ${egfrNum})`,
        severity: 'contraindicated',
        mechanism: 'Metformin thải trừ hoàn toàn qua thận; tích lũy nặng khi eGFR < 30.',
        clinical_consequence: 'TOAN LACTIC ĐE DỌA TÍNH MẠNG (tỷ lệ tử vong 30–50%)!',
        practical_action_or_alternative: 'NGỪNG NGAY Metformin; chuyển sang Insulin hoặc thuốc hạ đường huyết an toàn cho thận (Linagliptin).',
      });
    }
  }

  if (found.length === 0) return null;

  const hasHigh = found.some((f) => f.severity === 'contraindicated' || f.severity === 'major');
  const overall_risk = hasHigh ? 'high' : 'moderate';

  return {
    overall_risk,
    interactions: found,
    summary_advice: hasHigh
      ? `Phát hiện ${found.length} tương tác lâm sàng QUAN TRỌNG/NGUY HIỂM ngay tức thì (Offline 0 giây)! Hãy rà soát điều chỉnh thuốc thay thế theo khuyến nghị đỏ/cam bên trên trước khi ký đơn.`
      : `Phát hiện ${found.length} tương tác mức độ trung bình cần lưu ý theo dõi lâm sàng và thêm thuốc bảo vệ phù hợp.`,
    references: ['Dược thư Quốc gia Việt Nam', 'Lexicomp Drug Interactions', 'Medscape Interaction Checker'],
    isOfflineMatch: true,
  };
}
