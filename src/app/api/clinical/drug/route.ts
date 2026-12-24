import { NextRequest, NextResponse } from 'next/server';
import { buildModelFallbackChain, discoverLiveGeminiModels } from '@/lib/geminiModels';
import { guardAiApiRequest } from '@/lib/apiSecurity';

export const maxDuration = 60;

async function callGeminiDrugJson(
  rawApiKey: string,
  requestedModel: string | undefined,
  systemInstruction: string,
  userPrompt: string,
  responseSchema: Record<string, unknown>
): Promise<{ data: unknown; model: string }> {
  const apiKey = rawApiKey.replace(/[^\x20-\x7E]/g, '').trim();
  const candidates = buildModelFallbackChain(requestedModel, 'fast');

  const tryList = async (models: string[]) => {
    let lastError = 'Không thể kết nối Gemini API.';
    for (const model of models.slice(0, 4)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 16000);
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
                temperature: 0.15,
                maxOutputTokens: 4096,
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
            throw new Error('GEMINI_API_KEY không hợp lệ hoặc đã bị thu hồi.');
          }
          continue;
        }

        const json = await res.json();
        const rawText = json?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || '')
          .join('')
          .trim();

        if (!rawText) continue;
        return { data: JSON.parse(rawText), model };
      } catch (err) {
        if (err instanceof Error && err.message.includes('GEMINI_API_KEY')) throw err;
        lastError =
          err instanceof Error && err.name === 'AbortError'
            ? `Model ${model} phản hồi quá chậm (> 16s).`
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
    if (fresh.length > 0) return await tryList(fresh);
    throw firstErr;
  }
}

const DRUG_MONOGRAPH_SCHEMA = {
  type: 'OBJECT',
  properties: {
    generic_name: { type: 'STRING' },
    drug_class: { type: 'STRING' },
    vn_brand_names: { type: 'ARRAY', items: { type: 'STRING' } },
    vn_packaging_forms: { type: 'ARRAY', items: { type: 'STRING' } },
    reconstitution_and_dilution: { type: 'ARRAY', items: { type: 'STRING' } },
    adult_dosing: { type: 'STRING' },
    pediatric_dosing: { type: 'STRING' },
    renal_adjustment: { type: 'STRING' },
    hepatic_adjustment: { type: 'STRING' },
    pregnancy_lactation: { type: 'STRING' },
    indications: { type: 'ARRAY', items: { type: 'STRING' } },
    absolute_contraindications: { type: 'ARRAY', items: { type: 'STRING' } },
    incompatibilities_and_traps: { type: 'ARRAY', items: { type: 'STRING' } },
    serious_adrs_monitoring: { type: 'ARRAY', items: { type: 'STRING' } },
    sample_vn_order: { type: 'STRING' },
    references: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: [
    'generic_name',
    'drug_class',
    'vn_brand_names',
    'vn_packaging_forms',
    'reconstitution_and_dilution',
    'adult_dosing',
    'pediatric_dosing',
    'renal_adjustment',
    'hepatic_adjustment',
    'pregnancy_lactation',
    'indications',
    'absolute_contraindications',
    'incompatibilities_and_traps',
    'serious_adrs_monitoring',
    'sample_vn_order',
    'references',
  ],
};

const INTERACTION_SCHEMA = {
  type: 'OBJECT',
  properties: {
    overall_risk: { type: 'STRING' },
    interactions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          pair: { type: 'STRING' },
          severity: { type: 'STRING' },
          mechanism: { type: 'STRING' },
          clinical_consequence: { type: 'STRING' },
          practical_action_or_alternative: { type: 'STRING' },
        },
        required: ['pair', 'severity', 'mechanism', 'clinical_consequence', 'practical_action_or_alternative'],
      },
    },
    summary_advice: { type: 'STRING' },
    references: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['overall_risk', 'interactions', 'summary_advice', 'references'],
};

export async function POST(req: NextRequest) {
  try {
    const guard = await guardAiApiRequest(req, { route: 'clinical-drug', maxPerMin: 25, maxBodyBytes: 100_000 });
    if (!guard.ok) return guard.response;
    const apiKey = guard.apiKey;

    const body = await req.json();
    const action = String(body.action || 'lookup');
    const model = typeof body.model === 'string' ? body.model : undefined;

    const systemPrompt = `Bạn là Dược sĩ Lâm sàng Bệnh viện Bạch Mai & Giảng viên Dược lý ĐH Y Hà Nội (chuẩn Dược thư Quốc gia Việt Nam, EMC/SmPC, Lexicomp, Sanford Guide, Medscape).
QUY TẮC QUAN TRỌNG NHẤT:
- Không viết chung chung kiểu lý thuyết sách giáo khoa! Phải trình bày CÁCH LẤY THUỐC – HOÀN NGUYÊN – PHA DỊCH – TỐC ĐỘ TRUYỀN / CÁCH UỐNG thực tế tại bệnh viện Việt Nam (lấy mấy lọ/ống/gói/viên, hòa bao nhiêu ml nước cất, pha NaCl 0.9% hay Glucose 5%, truyền trong mấy phút/giọt/phút, uống trước/trong/sau ăn).
- Luôn cảnh báo rõ tương kỵ dịch truyền, chỉnh liều suy thận (theo eGFR), và bẫy lâm sàng gây tử vong.`;

    if (action === 'lookup') {
      const drugQuery = String(body.query || '').trim();
      if (!drugQuery) {
        return NextResponse.json({ error: 'Vui lòng nhập tên hoạt chất hoặc biệt dược cần tra cứu.' }, { status: 400 });
      }
      const patientCtx = [
        body.weight_kg ? `Cân nặng: ${body.weight_kg} kg` : '',
        body.egfr ? `eGFR: ${body.egfr} ml/phút/1.73m²` : '',
        body.pregnant ? 'Bệnh nhân ĐANG MANG THAI / CHO CON BÚ' : '',
      ]
        .filter(Boolean)
        .join(' · ');

      const prompt = `Tra cứu Dược thư Lâm sàng thực chiến tại bệnh viện Việt Nam cho thuốc: "${drugQuery}"
${patientCtx ? `Bối cảnh bệnh nhân cần chú ý: ${patientCtx}` : ''}

Trả về đầy đủ theo JSON:
- generic_name, drug_class
- vn_brand_names: các biệt dược phổ biến nhất tại Việt Nam
- vn_packaging_forms: các dạng đóng gói thật (lọ bột, ống, bơm tiêm đóng sẵn, gói bột, viên nén...)
- reconstitution_and_dilution: 3–5 bước thực hành chi tiết cách hoàn nguyên, chọn dịch pha (NaCl 0.9% vs G5% vs Ringer Lactat), thể tích pha, tốc độ truyền (phút, giọt/phút hoặc ml/giờ) hoặc cách pha/uống gói/viên
- adult_dosing, pediatric_dosing (ghi rõ mg/kg & liều tối đa)
- renal_adjustment (chi tiết theo mốc eGFR), hepatic_adjustment, pregnancy_lactation
- indications, absolute_contraindications
- incompatibilities_and_traps (tương kỵ dịch truyền & sai lầm hay gặp)
- serious_adrs_monitoring (ADR nặng & thông số cần theo dõi)
- sample_vn_order: 1 câu Y lệnh mẫu chuẩn ghi vào hồ sơ bệnh án Việt Nam
- references: Dược thư Quốc gia VN, Lexicomp, Sanford Guide, EMC...`;

      const result = await callGeminiDrugJson(apiKey, model, systemPrompt, prompt, DRUG_MONOGRAPH_SCHEMA);
      return NextResponse.json({ ok: true, model: result.model, drug: result.data });
    }

    if (action === 'interactions') {
      const rawDrugs = Array.isArray(body.drugs) ? body.drugs : [];
      const drugs = rawDrugs.map((d: unknown) => String(d).trim()).filter(Boolean);
      if (drugs.length < 2) {
        return NextResponse.json({ error: 'Cần nhập ít nhất 2 thuốc để kiểm tra tương tác.' }, { status: 400 });
      }
      const prompt = `Kiểm tra tương tác thuốc lâm sàng cho đơn thuốc gồm ${drugs.length} thuốc sau:
${drugs.map((d: string, i: number) => `${i + 1}. ${d}`).join('\n')}
${body.egfr ? `Lưu ý thêm: eGFR bệnh nhân = ${body.egfr} ml/phút.` : ''}

Hãy rà soát MỌI cặp tương tác có ý nghĩa lâm sàng (đặc biệt: kéo dài QT, tăng Kali máu, tăng nguy cơ xuất huyết, độc thận bộ ba Triple Whammy, ức chế/cảm ứng CYP450, hội chứng Serotonin, ức chế hô hấp).
- overall_risk: "high" | "moderate" | "low"
- interactions: mỗi phần tử có pair, severity ("contraindicated" | "major" | "moderate" | "minor"), mechanism, clinical_consequence, practical_action_or_alternative (nêu rõ đổi sang thuốc nào an toàn hơn hoặc cách giãn giờ uống/theo dõi xét nghiệm gì).
- summary_advice: Nhận xét tổng quan & khuyến nghị tối ưu đơn thuốc cho bác sĩ.
- references: nguồn tra cứu chuẩn.`;

      const result = await callGeminiDrugJson(apiKey, model, systemPrompt, prompt, INTERACTION_SCHEMA);
      return NextResponse.json({ ok: true, model: result.model, report: result.data });
    }

    return NextResponse.json({ error: `Action không hợp lệ: ${action}` }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi tra cứu Dược thư.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
