export interface LabReferenceItem {
  name: string;
  normalRange: string;
  unit: string;
  note?: string;
}

export interface LabReferenceGroup {
  id: string;
  title: string;
  items: LabReferenceItem[];
}

export const LAB_VALUE_GROUPS: LabReferenceGroup[] = [
  {
    id: 'hematology',
    title: 'Huyết học & Đông máu',
    items: [
      { name: 'Hemoglobin (Hb)', normalRange: 'Nam: 135–175 · Nữ: 120–155', unit: 'g/L' },
      { name: 'Hematocrit (Hct)', normalRange: 'Nam: 0.40–0.52 · Nữ: 0.36–0.46', unit: 'L/L' },
      { name: 'MCV', normalRange: '80 – 100', unit: 'fL' },
      { name: 'Bạch cầu (WBC)', normalRange: '4.0 – 10.0', unit: 'G/L' },
      { name: 'Tiểu cầu (PLT)', normalRange: '150 – 450', unit: 'G/L' },
      { name: 'Hồng cầu lưới', normalRange: '0.5 – 1.5', unit: '%' },
      { name: 'PT (Tỷ lệ Prothrombin)', normalRange: '70 – 140', unit: '%' },
      { name: 'INR (không dùng kháng đông)', normalRange: '0.8 – 1.2', unit: '' },
      { name: 'aPTT', normalRange: '25 – 35', unit: 'giây' },
      { name: 'Fibrinogen', normalRange: '2.0 – 4.0', unit: 'g/L' },
      { name: 'D-dimer', normalRange: '< 500', unit: 'ng/mL FEU' },
    ],
  },
  {
    id: 'biochemistry',
    title: 'Sinh hóa – Thận – Điện giải',
    items: [
      { name: 'Glucose lúc đói', normalRange: '3.9 – 5.6', unit: 'mmol/L' },
      { name: 'HbA1c', normalRange: '< 5.7 (ĐTĐ ≥ 6.5)', unit: '%' },
      { name: 'Urê máu', normalRange: '2.5 – 7.5', unit: 'mmol/L' },
      { name: 'Creatinin máu', normalRange: 'Nam: 62–106 · Nữ: 44–88', unit: 'µmol/L' },
      { name: 'Natri (Na+)', normalRange: '135 – 145', unit: 'mmol/L' },
      { name: 'Kali (K+)', normalRange: '3.5 – 5.0', unit: 'mmol/L' },
      { name: 'Clo (Cl-)', normalRange: '98 – 106', unit: 'mmol/L' },
      { name: 'Canxi toàn phần', normalRange: '2.15 – 2.55', unit: 'mmol/L' },
      { name: 'Canxi ion hóa (Ca2+)', normalRange: '1.15 – 1.32', unit: 'mmol/L' },
      { name: 'Magiê (Mg2+)', normalRange: '0.7 – 1.05', unit: 'mmol/L' },
      { name: 'Acid Uric', normalRange: 'Nam: 210–420 · Nữ: 150–360', unit: 'µmol/L' },
    ],
  },
  {
    id: 'liver_cardiac',
    title: 'Gan mật – Tụy – Tim mạch',
    items: [
      { name: 'AST (GOT)', normalRange: '< 35 – 40', unit: 'U/L' },
      { name: 'ALT (GPT)', normalRange: '< 35 – 40', unit: 'U/L' },
      { name: 'Bilirubin toàn phần', normalRange: '3.4 – 17.1', unit: 'µmol/L' },
      { name: 'Bilirubin trực tiếp', normalRange: '< 4.3', unit: 'µmol/L' },
      { name: 'Albumin máu', normalRange: '35 – 50', unit: 'g/L' },
      { name: 'Amylase / Lipase', normalRange: 'Amylase < 100 · Lipase < 60', unit: 'U/L', note: 'Viêm tụy cấp ≥ 3 lần ULN' },
      { name: 'hs-Troponin T / I', normalRange: '< 14 (TnT) · < 19–34 (TnI)', unit: 'ng/L' },
      { name: 'NT-proBNP', normalRange: '< 125 (mạn) · < 300 (cấp)', unit: 'pg/mL', note: 'Ngưỡng loại trừ suy tim' },
      { name: 'CRP / Procalcitonin', normalRange: 'CRP < 5 mg/L · PCT < 0.05 ng/mL', unit: '' },
    ],
  },
  {
    id: 'abg',
    title: 'Khí máu động mạch (ABG)',
    items: [
      { name: 'pH máu động mạch', normalRange: '7.35 – 7.45', unit: '' },
      { name: 'PaCO2', normalRange: '35 – 45', unit: 'mmHg' },
      { name: 'PaO2 (khí trời)', normalRange: '80 – 100', unit: 'mmHg' },
      { name: 'HCO3-', normalRange: '22 – 26', unit: 'mmol/L' },
      { name: 'Kiềm dư (BE)', normalRange: '-2 đến +2', unit: 'mmol/L' },
      { name: 'Anion Gap (AG)', normalRange: '8 – 12', unit: 'mmol/L', note: 'Na - (Cl + HCO3)' },
      { name: 'Lactate máu động mạch', normalRange: '0.5 – 2.0', unit: 'mmol/L' },
    ],
  },
  {
    id: 'endocrine',
    title: 'Nội tiết & Lipid máu',
    items: [
      { name: 'TSH', normalRange: '0.4 – 4.0', unit: 'mIU/L' },
      { name: 'FT4', normalRange: '12 – 22', unit: 'pmol/L' },
      { name: 'Cortisol 8h sáng', normalRange: '170 – 540', unit: 'nmol/L' },
      { name: 'Cholesterol toàn phần', normalRange: '< 5.2', unit: 'mmol/L' },
      { name: 'LDL-C (mục tiêu chung)', normalRange: '< 2.6 (nguy cơ rất cao < 1.4)', unit: 'mmol/L' },
      { name: 'Triglycerid', normalRange: '< 1.7', unit: 'mmol/L' },
    ],
  },
];
