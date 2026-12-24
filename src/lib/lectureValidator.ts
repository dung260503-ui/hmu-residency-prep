import type { Lesson } from '@/types';
import { classifyLessonCategory } from '@/lib/lessonMetadata';

export type ValidationCategory =
  | 'LỖI CẤU TRÚC'
  | 'LỖI HIỂN THỊ'
  | 'NGHI VẤN NỘI DUNG'
  | 'NỘI DUNG KHÔNG ÁP DỤNG';

export type ValidationStatus = 'pass' | 'warning' | 'fail' | 'na';

export interface LectureValidationCheck {
  id: string;
  label: string;
  category: ValidationCategory;
  status: ValidationStatus;
  detail: string;
}

export interface LectureValidationReport {
  overall: 'pass' | 'warning' | 'incomplete';
  score: number; // 0..100 structural score
  wordCount: number;
  checks: LectureValidationCheck[];
  isTruncated: boolean;
  disclaimer: string;
}

/**
 * Automated preliminary structural & pedagogical quality audit for Tab 1 lectures.
 * Explicitly distinguishes structural errors, display errors, content flags, and N/A items.
 * Does NOT claim medical accuracy — only verifies completeness, formatting, metadata fidelity, and reasoning cues.
 */
export function validateLectureQuality(
  markdown: string,
  lesson: Pick<Lesson, 'stt' | 'lesson_code' | 'title'>,
  validLessonCodes?: Set<string>
): LectureValidationReport {
  const text = (markdown || '').trim();
  const wordCount = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const checks: LectureValidationCheck[] = [];
  const meta = classifyLessonCategory(lesson);

  if (!text) {
    return {
      overall: 'incomplete',
      score: 0,
      wordCount: 0,
      isTruncated: true,
      checks: [
        {
          id: 'empty',
          label: 'Nội dung bài giảng',
          category: 'LỖI CẤU TRÚC',
          status: 'fail',
          detail: 'Bài học chưa có nội dung lý thuyết.',
        },
      ],
      disclaimer:
        'Đây là bộ kiểm định sơ bộ về cấu trúc, hiển thị và tính đầy đủ — không thay thế thẩm định chuyên môn y khoa.',
    };
  }

  // 1. Check 7 required main parts
  const partPatterns = [
    { num: 1, re: /#{1,3}\s*(phần\s*1|1\.\s*định vị)/i, name: 'Phần 1 (Định vị)' },
    { num: 2, re: /#{1,3}\s*(phần\s*2|2\.\s*mục tiêu)/i, name: 'Phần 2 (Mục tiêu)' },
    { num: 3, re: /#{1,3}\s*(phần\s*3|3\.\s*bài giảng)/i, name: 'Phần 3 (Lý thuyết A–H)' },
    { num: 4, re: /#{1,3}\s*(phần\s*4|4\.\s*bảng thuốc)/i, name: 'Phần 4 (Bảng thuốc)' },
    { num: 5, re: /#{1,3}\s*(phần\s*5|5\.\s*sơ đồ)/i, name: 'Phần 5 (Sơ đồ Mermaid)' },
    { num: 6, re: /#{1,3}\s*(phần\s*6|6\.\s*ca lâm sàng)/i, name: 'Phần 6 (Ca lâm sàng)' },
    { num: 7, re: /#{1,3}\s*(phần\s*7|7\.\s*tài liệu tham khảo|tài liệu tham khảo)/i, name: 'Phần 7 (Tài liệu tham khảo)' },
  ];
  const missingParts = partPatterns.filter((p) => !p.re.test(text)).map((p) => p.name);
  checks.push({
    id: 'parts-7',
    label: 'Đủ 7 phần cấu trúc bắt buộc',
    category: 'LỖI CẤU TRÚC',
    status: missingParts.length === 0 ? 'pass' : missingParts.length <= 2 ? 'warning' : 'fail',
    detail:
      missingParts.length === 0
        ? 'Đầy đủ cả 7 phần chính theo khung đào tạo BSNT HMU.'
        : `Thiếu hoặc chưa gắn tiêu đề rõ: ${missingParts.join(', ')}.`,
  });

  // 2. Metadata fidelity (STT, Mxx.yy, Title, NO Block code, NO fabricated Mxx.yy)
  const hasStt = text.includes(lesson.stt) || text.includes(String(parseInt(lesson.stt, 10)));
  const hasCode = text.toUpperCase().includes(lesson.lesson_code.toUpperCase());
  const mentionsBlock = /\b(mã\s*block|block\s*\d{2}\.\d{2})\b/i.test(text.slice(0, 1500));

  const fabricatedCodes: string[] = [];
  if (validLessonCodes && validLessonCodes.size > 0) {
    const mentioned = Array.from(new Set((text.match(/\bM\d{2}\.\d{2}\b/gi) || []).map((c) => c.toUpperCase())));
    for (const c of mentioned) {
      if (!validLessonCodes.has(c) && c !== lesson.lesson_code.toUpperCase()) {
        fabricatedCodes.push(c);
      }
    }
  }

  checks.push({
    id: 'metadata-fidelity',
    label: 'Khớp STT, Mã Mxx.yy & Không tự bịa mã bài',
    category: 'LỖI CẤU TRÚC',
    status:
      hasStt && hasCode && !mentionsBlock && fabricatedCodes.length === 0
        ? 'pass'
        : fabricatedCodes.length > 0
          ? 'fail'
          : 'warning',
    detail:
      fabricatedCodes.length > 0
        ? `Phát hiện mã bài không tồn tại trong database 321 bài: ${fabricatedCodes.join(', ')}.`
        : mentionsBlock
          ? 'Phần đầu vẫn còn nhắc mã Block (cần lược bỏ mã Block khỏi phần định vị).'
          : !hasCode || !hasStt
            ? `Chưa thấy đủ STT ${lesson.stt} và mã ${lesson.lesson_code} trong phần định vị.`
            : `Khớp chính xác STT ${lesson.stt} · ${lesson.lesson_code} · không có mã bịa.`,
  });

  // 3. Subsections A–H in Part 3
  const subLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const presentSubs = subLetters.filter((letter) =>
    new RegExp(`#{2,4}\\s*${letter}[\\.\\:\\)]\\s+`, 'i').test(text)
  );
  checks.push({
    id: 'sub-a-h',
    label: 'Triển khai các mục A–H trong Phần 3',
    category: 'LỖI CẤU TRÚC',
    status: presentSubs.length >= 6 ? 'pass' : presentSubs.length >= 4 ? 'warning' : 'fail',
    detail:
      presentSubs.length === 8
        ? 'Đầy đủ cả 8 mục A–H (Nền tảng cơ sở → Thực hành lâm sàng).'
        : `Tìm thấy ${presentSubs.length}/8 mục (${presentSubs.join(', ') || 'chưa rõ'}).`,
  });

  // 4. Clinical Reasoning & Mechanism depth
  const hasWhyCues = /(tại sao|vì sao|cơ chế|sinh lý bệnh|nguyên nhân\s*→)/i.test(text);
  const hasPearlsOrDecision = /(clinical pearl|điểm quyết định|clinical decision|red flag|cảnh báo đỏ|sai lầm thường gặp|common mistake)/i.test(
    text
  );
  const hasTakeHome = /(clinical take-home|những điều bác sĩ nội trú phải mang theo|mang theo sau bài học)/i.test(
    text
  );
  checks.push({
    id: 'pedagogy-reasoning',
    label: 'Tư duy lâm sàng (Cơ chế WHY, Pearls, Decision Points, Take-Home)',
    category: 'NGHI VẤN NỘI DUNG',
    status: hasWhyCues && hasPearlsOrDecision && hasTakeHome ? 'pass' : hasWhyCues ? 'warning' : 'fail',
    detail:
      hasWhyCues && hasPearlsOrDecision && hasTakeHome
        ? 'Đủ chuỗi giải thích cơ chế WHY, Clinical Pearls / Decision Points và THE CLINICAL TAKE-HOME.'
        : `Cần kiểm tra bổ sung: ${[
            !hasWhyCues && 'chuỗi giải thích cơ chế/WHY',
            !hasPearlsOrDecision && 'Clinical Pearls / Decision Points',
            !hasTakeHome && 'mục THE CLINICAL TAKE-HOME',
          ]
            .filter(Boolean)
            .join(', ')}.`,
  });

  // 5. Differential diagnosis comparison table
  const markdownTables = text.match(/\|[^\n]+\|\n\|[\s:\-|]+\|/g) || [];
  const hasDiffDx = /chẩn đoán phân biệt/i.test(text);
  if (meta.category === 'basic_science' && !hasDiffDx) {
    checks.push({
      id: 'diff-dx',
      label: 'Bảng chẩn đoán phân biệt',
      category: 'NỘI DUNG KHÔNG ÁP DỤNG',
      status: 'na',
      detail: 'Bài thuộc nhóm Kiến thức cơ sở — bảng chẩn đoán phân biệt không bắt buộc nếu không phù hợp.',
    });
  } else {
    checks.push({
      id: 'diff-dx',
      label: 'Chẩn đoán phân biệt & Bảng so sánh',
      category: 'LỖI CẤU TRÚC',
      status: hasDiffDx && markdownTables.length >= 1 ? 'pass' : 'warning',
      detail:
        hasDiffDx && markdownTables.length >= 1
          ? `Có phân tích chẩn đoán phân biệt kèm ${markdownTables.length} bảng so sánh Markdown.`
          : 'Chưa thấy bảng so sánh chẩn đoán phân biệt rõ ràng.',
    });
  }

  // 6. 9-Column Drug Table check (distinguishes N/A cleanly!)
  const tableHeaders = Array.from(text.matchAll(/^\|([^\n]+)\|\s*\n\|[\s:\-|]+\|/gm)).map((m) =>
    m[1].split('|').map((c) => c.trim()).filter(Boolean)
  );
  const maxCols = tableHeaders.reduce((mx, cols) => Math.max(mx, cols.length), 0);
  const hasDrugTable9 = tableHeaders.some(
    (cols) => cols.length >= 9 && cols.some((c) => /thuốc|nhóm|cơ chế|liều/i.test(c))
  );

  if (!meta.expects_drug_table && !hasDrugTable9) {
    checks.push({
      id: 'drug-table-9',
      label: 'Bảng thuốc 9 cột',
      category: 'NỘI DUNG KHÔNG ÁP DỤNG',
      status: 'na',
      detail:
        'Bài thuộc nhóm Cơ sở / Tiếp cận triệu chứng không bắt buộc bảng thuốc 9 cột (tránh nhồi bảng giả tạo).',
    });
  } else {
    checks.push({
      id: 'drug-table-9',
      label: 'Bảng thuốc trọng tâm đủ 9 cột',
      category: 'LỖI HIỂN THỊ',
      status: hasDrugTable9 ? 'pass' : maxCols >= 6 ? 'warning' : 'fail',
      detail: hasDrugTable9
        ? 'Đã có bảng thuốc đầy đủ 9 cột (tự động ghim cột đầu & cuộn ngang mượt).'
        : `Bảng rộng nhất hiện có ${maxCols} cột — chưa đủ chuẩn 9 cột cho bài có điều trị thuốc.`,
    });
  }

  // 7. Mermaid Flowchart syntax check
  const mermaidBlocks = Array.from(text.matchAll(/```mermaid\s*([\s\S]*?)```/gi)).map((m) => m[1].trim());
  if (mermaidBlocks.length === 0) {
    checks.push({
      id: 'mermaid-syntax',
      label: 'Sơ đồ thuật toán Mermaid',
      category: meta.category === 'basic_science' ? 'NỘI DUNG KHÔNG ÁP DỤNG' : 'LỖI HIỂN THỊ',
      status: meta.category === 'basic_science' ? 'na' : 'warning',
      detail:
        meta.category === 'basic_science'
          ? 'Chưa dùng khối Mermaid (có thể bổ sung sơ đồ sinh lý/giải phẫu nếu hữu ích).'
          : 'Chưa thấy khối mã ```mermaid cho thuật toán chẩn đoán / xử trí.',
    });
  } else {
    const badMermaid = mermaidBlocks.some(
      (code) =>
        !/^(flowchart|graph)\s+(TD|TB|LR|RL)/im.test(code) ||
        (code.match(/\[/g)?.length || 0) !== (code.match(/\]/g)?.length || 0)
    );
    checks.push({
      id: 'mermaid-syntax',
      label: 'Sơ đồ thuật toán Mermaid',
      category: 'LỖI HIỂN THỊ',
      status: badMermaid ? 'warning' : 'pass',
      detail: badMermaid
        ? `Phát hiện ${mermaidBlocks.length} sơ đồ Mermaid có nguy cơ sai ngoặc hoặc thiếu khai báo flowchart TD/LR.`
        : `Hợp lệ (${mermaidBlocks.length} sơ đồ Flowchart TD/LR sẵn sàng render SVG & Lightbox).`,
    });
  }

  // 8. 9-step Clinical Case check
  const hasCaseSection = /#{1,3}\s*(phần\s*6|6\.\s*ca lâm sàng)/i.test(text);
  const caseStepMatches =
    text.match(
      /(?:bước|step|giai đoạn)\s*[1-9]|(?:^|\n)\s*(?:#{1,4}\s*|\*\*)?[1-9]\.\s*(?:\*\*)?(?:tóm tắt|tình huống|xác định|hội chứng|chẩn đoán|lựa chọn|chỉ định|diễn giải|xử trí|điều trị|theo dõi|đánh giá|tiên lượng)/gim
    ) || [];
  checks.push({
    id: 'clinical-case-9',
    label: 'Ca lâm sàng minh họa 9 bước',
    category: 'LỖI CẤU TRÚC',
    status: hasCaseSection && caseStepMatches.length >= 6 ? 'pass' : hasCaseSection ? 'warning' : 'fail',
    detail:
      hasCaseSection && caseStepMatches.length >= 6
        ? 'Có ca lâm sàng phân tích tuần tự theo bước và lập luận cập nhật dữ kiện.'
        : 'Chưa thấy rõ đầy đủ 9 bước phân tích ca lâm sàng minh họa.',
  });

  // 9. Reference & Anti-hallucination check
  const hasRefSection = /#{1,3}\s*(phần\s*7|tài liệu tham khảo)/i.test(text);
  const suspiciousFakeDoi = /10\.\d{4}\/(xxx|0000|1234|example)/i.test(text);
  checks.push({
    id: 'references',
    label: 'Tài liệu tham khảo (6 tầng) & Chống bịa nguồn',
    category: 'NGHI VẤN NỘI DUNG',
    status: !hasRefSection ? 'fail' : suspiciousFakeDoi ? 'warning' : 'pass',
    detail: !hasRefSection
      ? 'Thiếu mục Tài liệu tham khảo & đối chiếu hướng dẫn.'
      : suspiciousFakeDoi
        ? 'Cảnh báo: phát hiện chuỗi DOI nghi vấn cần đối chiếu lại nguồn gốc.'
        : 'Có mục Tài liệu tham khảo rõ ràng (vẫn cần đối chiếu chuyên môn với phác đồ BYT/hiện hành).',
  });

  // 10. Truncation / Unclosed fence check (ONLY flags genuine cut-offs, never complete custom-prompt lectures!)
  const fenceCount = (text.match(/```/g) || []).length;
  const unclosedFence = fenceCount % 2 !== 0;
  const endsWithPunctuation = /[.!?。)\]"'”*`|:]$/.test(text);
  const endsAbruptly =
    wordCount < 250 ||
    unclosedFence ||
    (!hasRefSection && !endsWithPunctuation);

  checks.push({
    id: 'truncation',
    label: 'Kiểm tra cắt cụt nội dung & đóng khối Markdown',
    category: 'LỖI HIỂN THỊ',
    status: endsAbruptly ? 'fail' : 'pass',
    detail: unclosedFence
      ? 'Phát hiện khối code/Mermaid (```) chưa được đóng — bài có thể bị cắt giữa chừng.'
      : endsAbruptly
        ? 'Bài giảng có dấu hiệu bị dừng đột ngột ở cuối câu.'
        : `Hoàn chỉnh (${wordCount.toLocaleString('vi-VN')} từ), không bị cắt cụt.`,
  });

  const applicable = checks.filter((c) => c.status !== 'na');
  const passed = applicable.filter((c) => c.status === 'pass').length;
  const failed = applicable.filter((c) => c.status === 'fail').length;
  const score = applicable.length > 0 ? Math.round((passed / applicable.length) * 100) : 100;

  // Only label 'incomplete' when ACTUALLY truncated (endsAbruptly); otherwise complete lectures are 'pass' or 'warning'!
  const overall: LectureValidationReport['overall'] = endsAbruptly
    ? 'incomplete'
    : failed === 0 && score >= 80
      ? 'pass'
      : 'warning';

  return {
    overall,
    score,
    wordCount,
    checks,
    isTruncated: endsAbruptly,
    disclaimer:
      'Bộ kiểm định chỉ đánh giá sơ bộ cấu trúc, hiển thị, metadata và tính hoàn chỉnh — không tự xác nhận độ chính xác y khoa hay thay thế thẩm định chuyên môn.',
  };
}
