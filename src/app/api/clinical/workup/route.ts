import { NextRequest, NextResponse } from 'next/server';
import { buildModelFallbackChain, discoverLiveGeminiModels } from '@/lib/geminiModels';
import { guardAiApiRequest } from '@/lib/apiSecurity';

export const maxDuration = 60;

async function callGeminiJson(
  rawApiKey: string,
  requestedModel: string | undefined,
  systemInstruction: string,
  userPrompt: string,
  responseSchema: Record<string, unknown>,
  fastMode = false
): Promise<{ data: unknown; model: string }> {
  const apiKey = rawApiKey.replace(/[^\x20-\x7E]/g, '').trim();
  const candidates = buildModelFallbackChain(requestedModel, fastMode ? 'fast' : 'quiz');

  const tryList = async (models: string[]) => {
    let lastError = 'Không thể kết nối Gemini API.';
    for (const model of models.slice(0, 4)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), fastMode ? 12000 : 18000);
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
              generationConfig: {
                temperature: 0.2,
                maxOutputTokens: fastMode ? 3072 : 6144,
                responseMimeType: 'application/json',
                responseSchema,
              },
            }),
          }
        );

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          lastError = `HTTP ${res.status} (${model}): ${errText.slice(0, 180)}`;
          if (res.status === 401 || res.status === 403) {
            throw new Error('GEMINI_API_KEY không hợp lệ hoặc đã bị thu hồi. Hãy kiểm tra trong Cài đặt.');
          }
          continue;
        }

        const json = await res.json();
        const rawText = json?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || '')
          .join('')
          .trim();

        if (!rawText) {
          lastError = `Model ${model} trả về nội dung rỗng.`;
          continue;
        }

        const parsed = JSON.parse(rawText);
        return { data: parsed, model };
      } catch (err) {
        if (err instanceof Error && err.message.includes('GEMINI_API_KEY')) throw err;
        lastError =
          err instanceof Error && err.name === 'AbortError'
            ? `Model ${model} phản hồi quá chậm (> ${fastMode ? 12 : 18}s), đang chuyển model dự phòng...`
            : err instanceof Error
              ? err.message
              : String(err);
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error(lastError);
  };

  try {
    return await tryList(candidates);
  } catch (firstErr) {
    const discovered = await discoverLiveGeminiModels(apiKey);
    const fresh = discovered.filter((m) => !candidates.includes(m));
    if (fresh.length > 0) {
      return await tryList(fresh);
    }
    throw firstErr;
  }
}

const WORKUP_SCHEMA = {
  type: 'OBJECT',
  properties: {
    red_flags: { type: 'ARRAY', items: { type: 'STRING' } },
    history_questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          question: { type: 'STRING' },
          clinical_purpose: { type: 'STRING' },
        },
        required: ['id', 'question', 'clinical_purpose'],
      },
    },
    exam_items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          maneuver: { type: 'STRING' },
          clinical_purpose: { type: 'STRING' },
        },
        required: ['id', 'maneuver', 'clinical_purpose'],
      },
    },
    workup_tier1: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          test: { type: 'STRING' },
          purpose: { type: 'STRING' },
          key_finding: { type: 'STRING' },
        },
        required: ['test', 'purpose', 'key_finding'],
      },
    },
    workup_tier2: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          test: { type: 'STRING' },
          purpose: { type: 'STRING' },
          when_to_order: { type: 'STRING' },
        },
        required: ['test', 'purpose', 'when_to_order'],
      },
    },
    avoid_overtesting: { type: 'ARRAY', items: { type: 'STRING' } },
    related_lesson_keywords: { type: 'ARRAY', items: { type: 'STRING' } },
    references: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: [
    'red_flags',
    'history_questions',
    'exam_items',
    'workup_tier1',
    'workup_tier2',
    'avoid_overtesting',
    'related_lesson_keywords',
    'references',
  ],
};

const DDX_SCHEMA = {
  type: 'OBJECT',
  properties: {
    must_not_miss: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          diagnosis: { type: 'STRING' },
          probability_pct: { type: 'INTEGER' },
          supporting_points: { type: 'STRING' },
          against_points: { type: 'STRING' },
          key_rule_out_test: { type: 'STRING' },
        },
        required: ['diagnosis', 'probability_pct', 'supporting_points', 'against_points', 'key_rule_out_test'],
      },
    },
    ranked_ddx: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          diagnosis: { type: 'STRING' },
          probability_pct: { type: 'INTEGER' },
          tier: { type: 'STRING' },
          supporting_points: { type: 'STRING' },
          against_points: { type: 'STRING' },
          distinguishing_clues: { type: 'STRING' },
          next_step: { type: 'STRING' },
        },
        required: [
          'diagnosis',
          'probability_pct',
          'tier',
          'supporting_points',
          'against_points',
          'distinguishing_clues',
          'next_step',
        ],
      },
    },
    cognitive_bias_alert: { type: 'STRING' },
    references: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['must_not_miss', 'ranked_ddx', 'cognitive_bias_alert', 'references'],
};

const PLAN_SCHEMA = {
  type: 'OBJECT',
  properties: {
    disposition: { type: 'STRING' },
    immediate_stabilization: { type: 'ARRAY', items: { type: 'STRING' } },
    practical_orders: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          drug_or_intervention: { type: 'STRING' },
          packaging_vn: { type: 'STRING' },
          exact_preparation_and_mixing: { type: 'STRING' },
          dose_and_rate: { type: 'STRING' },
          duration_and_timing: { type: 'STRING' },
          monitoring_and_safety: { type: 'STRING' },
        },
        required: [
          'drug_or_intervention',
          'packaging_vn',
          'exact_preparation_and_mixing',
          'dose_and_rate',
          'duration_and_timing',
          'monitoring_and_safety',
        ],
      },
    },
    avoid_pitfalls: { type: 'ARRAY', items: { type: 'STRING' } },
    patient_counseling: { type: 'ARRAY', items: { type: 'STRING' } },
    references: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: [
    'disposition',
    'immediate_stabilization',
    'practical_orders',
    'avoid_pitfalls',
    'patient_counseling',
    'references',
  ],
};

export async function POST(req: NextRequest) {
  try {
    const guard = await guardAiApiRequest(req, { route: 'clinical-workup', maxPerMin: 25, maxBodyBytes: 120_000 });
    if (!guard.ok) return guard.response;
    const apiKey = guard.apiKey;

    const body = await req.json();
    const action = String(body.action || 'workup');
    const model = typeof body.model === 'string' ? body.model : undefined;

    const systemBase = `Bạn là Bác sĩ Chuyên khoa II / Giảng viên lâm sàng Đại học Y Hà Nội – Bệnh viện Bạch Mai, đồng hành hỗ trợ sinh viên Y và bác sĩ trẻ tại buồng bệnh (phong cách AMBOSS Clinician + UpToDate).
NGUYÊN TẮC BẮT BUỘC:
1. Trình bày tiếng Việt y khoa chuẩn xác, súc tích, thực chiến tại bệnh viện Việt Nam (đơn vị SI/thường quy VN).
2. Mọi chỉ định cận lâm sàng phải có MỤC ĐÍCH rõ ràng, chống lạm dụng xét nghiệm thừa thãi.
3. Khi đề xuất thuốc/y lệnh điều trị, PHẢI ghi rõ dạng đóng gói thực tế tại bệnh viện VN (lọ bột, ống, gói, viên mấy mg/ml), cách hoàn nguyên/pha dịch (bao nhiêu ml nước cất, pha NaCl 0.9% hay Glucose 5%), tốc độ truyền (phút, giọt/phút, ml/giờ) hoặc cách uống (trước/sau ăn).
4. Tuyệt đối chỉ trích dẫn nguồn có thật (Phác đồ BYT, Dược thư QGVN, Giáo trình ĐHYHN, ESC, AHA, ADA, GOLD, GINA, KDIGO, IDSA, UpToDate, Surviving Sepsis).`;

    if (action === 'workup') {
      const { chief_complaint, age, sex, comorbidities, vitals } = body;
      if (!chief_complaint || !String(chief_complaint).trim()) {
        return NextResponse.json({ error: 'Vui lòng nhập triệu chứng chính của bệnh nhân.' }, { status: 400 });
      }
      const prompt = `Tiếp cận ban đầu tại buồng bệnh / phòng khám cho ca ẩn danh:
- Lý do vào viện / Triệu chứng chính: ${chief_complaint}
- Tuổi & Giới: ${age || 'Chưa rõ'} · ${sex || 'Chưa rõ'}
- Bệnh nền / Tiền sử ngắn: ${comorbidities || 'Chưa ghi nhận'}
- Sinh hiệu ban đầu (nếu có): ${vitals || 'Chưa đo'}

Hãy lập:
1. red_flags: 4–6 dấu hiệu cờ đỏ đe dọa tính mạng cần kiểm tra trong 5 phút đầu.
2. history_questions: 6–8 câu hỏi bệnh sử có chủ đích (id h1..h8, question, clinical_purpose nêu rõ hỏi để hướng tới/loại trừ bệnh gì).
3. exam_items: 6–8 mục khám thực thể trọng tâm (id e1..e8, maneuver, clinical_purpose).
4. workup_tier1: 3–5 cận lâm sàng Tầng 1 làm ngay tại giường/cấp cứu (ghi rõ mục đích & kết quả cần tìm).
5. workup_tier2: 3–5 cận lâm sàng Tầng 2 chuyên sâu CHỈ làm khi có chỉ định (ghi rõ when_to_order).
6. avoid_overtesting: 2–3 xét nghiệm KHÔNG nên chỉ định thừa thãi khi chưa đủ bằng chứng.
7. related_lesson_keywords: 3–5 từ khóa tên bệnh/hội chứng tiếng Việt ngắn để liên kết tới 321 bài học HMU.
8. references: 2–4 nguồn tham khảo uy tín.`;

      const result = await callGeminiJson(apiKey, model, systemBase, prompt, WORKUP_SCHEMA, true);
      return NextResponse.json({ ok: true, model: result.model, workup: result.data });
    }

    if (action === 'ddx') {
      const { chief_complaint, age, sex, comorbidities, vitals, findings_positive, findings_negative, labs_and_imaging } =
        body;
      const prompt = `Biện luận chẩn đoán phân biệt (DDx) cho bệnh nhân ẩn danh:
- Triệu chứng chính: ${chief_complaint}
- Tuổi/Giới: ${age || 'Chưa rõ'} · ${sex || 'Chưa rõ'}
- Bệnh nền: ${comorbidities || 'Không rõ'}
- Sinh hiệu: ${vitals || 'Không rõ'}
- Các dấu hiệu Hỏi & Khám DƯƠNG TÍNH (+): ${findings_positive || 'Chưa ghi nhận thêm'}
- Các dấu hiệu Hỏi & Khám ÂM TÍNH (-): ${findings_negative || 'Chưa ghi nhận'}
- Kết quả Cận lâm sàng / ECG / CĐHA hiện có: ${labs_and_imaging || 'Chưa có'}

Hãy trả về:
1. must_not_miss: 2–3 chẩn đoán nguy hiểm TUYỆT ĐỐI KHÔNG ĐƯỢC BỎ SÓT (kèm xác suất ước lượng %, điểm ủng hộ, điểm chưa phù hợp, và xét nghiệm then chốt để loại trừ).
2. ranked_ddx: 4–6 chẩn đoán phân biệt xếp từ XÁC SUẤT CAO → THẤP (tier là "high" | "moderate" | "low", probability_pct từ cao xuống thấp, supporting_points, against_points, distinguishing_clues hướng dẫn cách phân biệt rõ ràng với các bệnh còn lại, next_step).
3. cognitive_bias_alert: 1 cảnh báo sắc bén về bẫy tư duy lâm sàng mà bác sĩ trẻ dễ mắc ở ca này.
4. references: 2–4 tài liệu chuẩn.`;

      const result = await callGeminiJson(apiKey, model, systemBase, prompt, DDX_SCHEMA);
      return NextResponse.json({ ok: true, model: result.model, ddx: result.data });
    }

    if (action === 'plan') {
      const { working_diagnosis, age, sex, weight_kg, egfr, allergies, comorbidities, clinical_context } = body;
      if (!working_diagnosis || !String(working_diagnosis).trim()) {
        return NextResponse.json({ error: 'Vui lòng chọn hoặc nhập Chẩn đoán làm việc của bác sĩ.' }, { status: 400 });
      }
      const prompt = `Bác sĩ đã chốt Chẩn đoán làm việc (Working Diagnosis): "${working_diagnosis}"
Thông tin người bệnh ẩn danh:
- Tuổi / Giới / Cân nặng: ${age || 'Người lớn'} · ${sex || 'Chưa rõ'} · ${weight_kg ? `${weight_kg} kg` : 'Chưa rõ cân nặng'}
- Chức năng thận (eGFR): ${egfr || 'Chưa rõ (nhắc chỉnh liều nếu suy thận)'}
- Tiền sử dị ứng thuốc: ${allergies || 'Chưa ghi nhận'}
- Bệnh nền & Bối cảnh: ${comorbidities || 'Không'} · ${clinical_context || ''}

Hãy xây dựng KHUNG KẾ HOẠCH ĐIỀU TRỊ & Y LỆNH THỰC CHIẾN TẠI BỆNH VIỆN VIỆT NAM (để bác sĩ đối chiếu và tự chịu trách nhiệm ra y lệnh cuối cùng):
1. disposition: Phân tầng nơi điều trị (Ngoại trú / Nhập viện khoa phòng / Nhập ICU) và tiêu chuẩn rõ ràng.
2. immediate_stabilization: Các bước ổn định ban đầu (Oxy, đường truyền, theo dõi monitor, nhịn ăn/tư thế...).
3. practical_orders: 3–6 y lệnh thuốc/can thiệp cốt lõi — MỖI THUỐC PHẢI GHI RÕ:
   - drug_or_intervention: Tên hoạt chất (+ biệt dược hay gặp tại VN)
   - packaging_vn: Quy cách thật tại bệnh viện VN (vd: Lọ bột 1g, Ống 4mg/4ml, Gói 250mg, Viên 500mg)
   - exact_preparation_and_mixing: Lấy mấy ống/lọ/gói/viên, hoàn nguyên mấy ml nước cất, pha vào chai dịch nào (NaCl 0.9% hay Glucose 5%, bao nhiêu ml), tương kỵ dịch gì cần tránh!
   - dose_and_rate: Liều chính xác, tốc độ truyền (phút, giọt/phút hoặc ml/giờ) hoặc cách uống (trước/trong/sau ăn)
   - duration_and_timing: Số lần/ngày, khoảng cách giờ, thời gian điều trị dự kiến
   - monitoring_and_safety: Chỉ số cần theo dõi sau khi cho thuốc & ngưỡng chỉnh liều suy thận/gan
4. avoid_pitfalls: 3–4 lỗi kê đơn / pha thuốc nguy hiểm hay gặp ở bệnh này.
5. patient_counseling: 3–4 điểm cần giải thích & dặn dấu hiệu tái khám ngay cho bệnh nhân/người nhà.
6. references: 2–4 nguồn chuẩn (BYT, Dược thư QGVN, Guideline quốc tế).`;

      const result = await callGeminiJson(apiKey, model, systemBase, prompt, PLAN_SCHEMA);
      return NextResponse.json({ ok: true, model: result.model, plan: result.data });
    }

    return NextResponse.json({ error: `Action không hợp lệ: ${action}` }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi xử lý trợ lý lâm sàng.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
