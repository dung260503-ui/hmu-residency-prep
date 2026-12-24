import { getModuleCodeFromLessonCode, MODULE_MAP } from '@/data/curriculum_meta';
import { BSNT_2026_SECTIONS, CCHN_128_SECTIONS } from '@/data/exam_curricula';
import type { Lesson } from '@/types';

export type LessonCategory =
  | 'basic_science'
  | 'clinical_approach'
  | 'common_pathology'
  | 'complex_pathology'
  | 'emergency_icu';

export interface LessonDatabaseMetadata {
  stt: string;
  lesson_code: string;
  title: string;
  is_custom: boolean;
  primary_module: {
    code: string;
    name: string;
    shortName: string;
  };
  category: LessonCategory;
  recommended_word_range: string;
  expects_drug_table: boolean;
  expects_clinical_case: boolean;
  same_module_lessons: Array<{ stt: string; lesson_code: string; title: string }>;
  prerequisite_or_related: Array<{ stt: string; lesson_code: string; title: string; relation: string }>;
  bsnt_sections: string[];
  cchn_sections: string[];
}

export function classifyLessonCategory(lesson: Pick<Lesson, 'stt' | 'lesson_code' | 'title'>): {
  category: LessonCategory;
  recommended_word_range: string;
  expects_drug_table: boolean;
  expects_clinical_case: boolean;
} {
  const num = parseInt(lesson.stt, 10);
  const mod = getModuleCodeFromLessonCode(lesson.lesson_code);
  const lowerTitle = lesson.title.toLowerCase();

  // Emergency / ICU / Shock / Acute life-threatening
  if (
    mod === 'M17' ||
    /sốc|ngừng tuần hoàn|suy hô hấp cấp|hôn mê|ngộ độc cấp|nhiễm khuẩn huyết|phản vệ|vỡ tử cung|rau bong non|chảy máu sau đẻ|cấp cứu|chèn ép khoang|đa chấn thương/.test(
      lowerTitle
    )
  ) {
    return {
      category: 'emergency_icu',
      recommended_word_range: '4.000–6.000+ từ (Hồi sức – Cấp cứu ưu tiên hành động theo mức độ nguy hiểm)',
      expects_drug_table: true,
      expects_clinical_case: true,
    };
  }

  // Foundational basic sciences (M01 STT 001–065 or statistics/ethics 072–080)
  if (mod === 'M01') {
    const isPharmacology =
      /thuốc|kháng sinh|glucocorticoid|opioid|nsaid|dược lý|kê đơn/.test(lowerTitle);
    const isApproachSkill =
      num >= 66 && num <= 71;
    if (isApproachSkill) {
      return {
        category: 'clinical_approach',
        recommended_word_range: '2.500–4.000 từ (Kỹ năng tiếp cận & lập luận lâm sàng)',
        expects_drug_table: isPharmacology,
        expects_clinical_case: true,
      };
    }
    return {
      category: 'basic_science',
      recommended_word_range: '2.000–3.500 từ (Kiến thức cơ sở gắn ứng dụng lâm sàng)',
      expects_drug_table: isPharmacology,
      expects_clinical_case: true,
    };
  }

  // Symptom-approach lessons
  if (
    /^(tiếp cận|đau |ho |khó thở|buồn nôn|vàng da|tiểu máu|tiểu đạm|phù|sốt|ngứa|nghẹn|chóng mặt|yếu liệt|rối loạn cảm giác|bất thường)/.test(
      lowerTitle
    )
  ) {
    return {
      category: 'clinical_approach',
      recommended_word_range: '2.500–4.000 từ (Tiếp cận triệu chứng & chẩn đoán phân biệt)',
      expects_drug_table: false,
      expects_clinical_case: true,
    };
  }

  // Complex systemic / major internal medicine / surgical / obstetric diseases
  if (
    /suy tim|mạch vành|đột quỵ|nhồi máu|đái tháo đường|xơ gan|viêm tụy cấp|bệnh thận mạn|tổn thương thận cấp|thận hư|lupus|copd|hen phế quản|tăng huyết áp|lơ xê mi|ung thư|tắc ruột|viêm phúc mạc|chấn thương sọ não/.test(
      lowerTitle
    )
  ) {
    return {
      category: 'complex_pathology',
      recommended_word_range: '4.000–6.000 từ (Bệnh lý phức tạp – đa cơ chế, phân tầng & phác đồ chi tiết)',
      expects_drug_table: true,
      expects_clinical_case: true,
    };
  }

  return {
    category: 'common_pathology',
    recommended_word_range: '3.000–4.500 từ (Bệnh lý lâm sàng chuyên khoa)',
    expects_drug_table: true,
    expects_clinical_case: true,
  };
}

// Foundational M01 prerequisites mapped by clinical module code
const MODULE_FOUNDATION_STTS: Record<string, string[]> = {
  M02: ['001', '002', '033', '058', '059'],
  M03: ['012', '025', '038', '064', '069'],
  M04: ['009', '011', '022', '055', '068'],
  M05: ['010', '013', '014', '023', '038', '054'],
  M06: ['015', '029', '030', '040', '056'],
  M07: ['018', '019', '024', '052'],
  M08: ['026', '037', '039', '057'],
  M09: ['027', '028', '041', '042'],
  M10: ['059', '065'],
  M11: ['060', '061', '065'],
  M12: ['020', '021', '032'],
  M13: ['024', '062'],
  M14: ['046', '054'],
  M15: ['016', '017', '031', '051', '053'],
  M16: ['031', '049', '074'],
  M17: ['022', '025', '030', '041', '060', '064'],
  M18: ['001', '002', '005', '006', '007', '008', '033'],
};

/**
 * Extracts exact verified metadata strictly from the application's 321-lesson database
 * (plus any user-created custom lessons) so the AI NEVER invents STT, Mxx.yy, or module names.
 */
export function buildLessonMetadataContext(
  lesson: Lesson,
  allLessons: Lesson[]
): LessonDatabaseMetadata {
  const modCode = getModuleCodeFromLessonCode(lesson.lesson_code);
  const modInfo = MODULE_MAP.get(modCode) || {
    code: modCode,
    name: lesson.custom_module_name || 'Chủ đề Tự chọn / Cá nhân hóa',
    shortName: lesson.custom_module_name || 'Tự chọn',
  };

  const classification = classifyLessonCategory(lesson);

  // Sibling lessons in the exact same module (cap at 18 so prompt stays clean and focused)
  const sameModule = allLessons
    .filter((l) => l.stt !== lesson.stt && getModuleCodeFromLessonCode(l.lesson_code) === modCode)
    .slice(0, 18)
    .map((l) => ({ stt: l.stt, lesson_code: l.lesson_code, title: l.title }));

  // Related / prerequisite lessons from official database
  const byStt = new Map(allLessons.map((l) => [l.stt, l]));
  const related: Array<{ stt: string; lesson_code: string; title: string; relation: string }> = [];
  const seen = new Set<string>([lesson.stt]);

  const foundationStts = MODULE_FOUNDATION_STTS[modCode] || [];
  for (const fstt of foundationStts) {
    if (seen.has(fstt)) continue;
    const found = byStt.get(fstt);
    if (found) {
      seen.add(fstt);
      related.push({
        stt: found.stt,
        lesson_code: found.lesson_code,
        title: found.title,
        relation: 'Bài nền tảng khoa học cơ sở',
      });
    }
  }

  // BSNT 2026 & CCHN 128 section mappings
  const bsntSections: string[] = [];
  for (const sec of BSNT_2026_SECTIONS) {
    for (const entry of sec.entries) {
      if (entry.lessonStts.includes(lesson.stt)) {
        if (!bsntSections.includes(sec.title)) bsntSections.push(sec.title);
        // Add co-mapped lessons inside the same official topic
        for (const coStt of entry.lessonStts) {
          if (!seen.has(coStt)) {
            const co = byStt.get(coStt);
            if (co) {
              seen.add(coStt);
              related.push({
                stt: co.stt,
                lesson_code: co.lesson_code,
                title: co.title,
                relation: `Liên kết trong chủ đề BSNT "${entry.title}"`,
              });
            }
          }
        }
      }
    }
  }

  const cchnSections: string[] = [];
  for (const sec of CCHN_128_SECTIONS) {
    for (const entry of sec.entries) {
      if (entry.lessonStts.includes(lesson.stt)) {
        if (!cchnSections.includes(sec.title)) cchnSections.push(sec.title);
      }
    }
  }

  return {
    stt: lesson.stt,
    lesson_code: lesson.lesson_code,
    title: lesson.title,
    is_custom: Boolean(lesson.is_custom),
    primary_module: {
      code: modInfo.code,
      name: modInfo.name,
      shortName: modInfo.shortName,
    },
    ...classification,
    same_module_lessons: sameModule,
    prerequisite_or_related: related.slice(0, 12),
    bsnt_sections: bsntSections,
    cchn_sections: cchnSections,
  };
}

/**
 * Formats the verified database metadata into a strict context block injected into /api/ai/generate.
 */
export function formatMetadataPromptBlock(meta: LessonDatabaseMetadata): string {
  const siblingsText =
    meta.same_module_lessons.length > 0
      ? meta.same_module_lessons
          .map((s) => `  - STT ${s.stt} | ${s.lesson_code} | ${s.title}`)
          .join('\n')
      : '  (Bài học tự thêm / độc lập)';

  const relatedText =
    meta.prerequisite_or_related.length > 0
      ? meta.prerequisite_or_related
          .map((r) => `  - STT ${r.stt} | ${r.lesson_code} | ${r.title} (${r.relation})`)
          .join('\n')
      : '  (Không có bài tiên quyết cố định trong database)';

  return `=== METADATA CHÍNH THỨC TỪ DATABASE ỨNG DỤNG (TUYỆT ĐỐI KHÔNG TỰ SUY ĐOÁN HOẶC THAY ĐỔI) ===
- STT chính thức: ${meta.stt}
- Mã bài chính thức: ${meta.lesson_code}
- Tên bài chính xác: ${meta.title}
- Module chính: ${meta.primary_module.code} – ${meta.primary_module.name}
- Phân loại bài học: ${meta.category}
- Độ sâu thích ứng gợi ý: ${meta.recommended_word_range}
- Yêu cầu bảng thuốc 9 cột: ${meta.expects_drug_table ? 'CÓ (bài có nội dung điều trị thuốc trọng tâm)' : 'KHÔNG BẮT BUỘC (chỉ lập bảng nếu bài thực sự có thuốc trọng tâm; nếu không, ghi rõ không áp dụng thay vì bịa bảng giả tạo)'}
- Thuộc danh mục BSNT HMU 2026: ${meta.bsnt_sections.length > 0 ? meta.bsnt_sections.join(' ; ') : 'Ngoài danh mục rút gọn / Bài tự chọn'}
- Thuộc danh mục 128 CCHN Quốc gia: ${meta.cchn_sections.length > 0 ? meta.cchn_sections.join(' ; ') : 'Không trực tiếp thuộc 128 vấn đề cốt lõi'}
- Các bài cùng Module ${meta.primary_module.code} trong database (chỉ dùng để liên kết, KHÔNG tự bịa mã bài ngoài danh sách này):
${siblingsText}
- Các bài tiên quyết / liên kết chéo từ database:
${relatedText}
- QUY TẮC BẮT BUỘC: KHÔNG ghi mã Block trong bài giảng. KHÔNG tự tạo mã Mxx.yy hoặc STT không có ở trên.
=== HẾT METADATA DATABASE ===`;
}
