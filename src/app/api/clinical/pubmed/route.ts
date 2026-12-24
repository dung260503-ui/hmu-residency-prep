import { NextRequest, NextResponse } from 'next/server';
import { buildModelFallbackChain, discoverLiveGeminiModels } from '@/lib/geminiModels';
import { guardAiApiRequest, guardPublicSourceRequest } from '@/lib/apiSecurity';

export const maxDuration = 45;

const SPECIALTY_QUERIES: Record<string, { label: string; term: string }> = {
  all: {
    label: 'Tất cả chuyên khoa (NEJM · Lancet · JAMA · BMJ)',
    term: '("N Engl J Med"[Journal] OR "Lancet"[Journal] OR "JAMA"[Journal] OR "BMJ"[Journal])',
  },
  cardiology: {
    label: 'Tim mạch (ESC · AHA · Circulation · EHJ)',
    term: '(cardiology OR "heart failure" OR "acute coronary syndrome" OR hypertension OR "atrial fibrillation") AND ("Eur Heart J"[Journal] OR "Circulation"[Journal] OR "J Am Coll Cardiol"[Journal] OR "N Engl J Med"[Journal] OR "Lancet"[Journal])',
  },
  icu: {
    label: 'Hồi sức Cấp cứu (Sepsis · ICU · Emergency)',
    term: '(sepsis OR "septic shock" OR "critical care" OR resuscitation OR "acute respiratory failure") AND ("Intensive Care Med"[Journal] OR "Crit Care Med"[Journal] OR "Am J Respir Crit Care Med"[Journal] OR "N Engl J Med"[Journal] OR "JAMA"[Journal])',
  },
  internal: {
    label: 'Nội tổng hợp (Hô hấp · Tiêu hóa · Thận · Nội tiết)',
    term: '(diabetes OR "chronic kidney disease" OR COPD OR asthma OR cirrhosis OR pneumonia) AND ("N Engl J Med"[Journal] OR "Lancet"[Journal] OR "JAMA"[Journal] OR "Diabetes Care"[Journal] OR "Kidney Int"[Journal] OR "Gastroenterology"[Journal])',
  },
  surgery: {
    label: 'Ngoại khoa & Chấn thương',
    term: '(surgery OR "traumatic brain injury" OR appendicitis OR trauma OR "acute abdomen") AND ("Ann Surg"[Journal] OR "JAMA Surg"[Journal] OR "Br J Surg"[Journal] OR "Lancet"[Journal] OR "N Engl J Med"[Journal])',
  },
  obgyn: {
    label: 'Sản Phụ khoa (ACOG · FIGO · BJOG)',
    term: '(preeclampsia OR "postpartum hemorrhage" OR obstetrics OR "gestational diabetes" OR gynecology) AND ("Obstet Gynecol"[Journal] OR "Am J Obstet Gynecol"[Journal] OR "BJOG"[Journal] OR "Lancet"[Journal] OR "N Engl J Med"[Journal])',
  },
  pediatrics: {
    label: 'Nhi khoa (AAP · Pediatrics · Lancet Child)',
    term: '(pediatrics OR neonatology OR bronchiolitis OR "febrile seizure" OR "pediatric sepsis") AND ("Pediatrics"[Journal] OR "JAMA Pediatr"[Journal] OR "Lancet Child Adolesc Health"[Journal] OR "N Engl J Med"[Journal])',
  },
};

const TYPE_FILTERS: Record<string, string> = {
  guideline: 'AND ("Practice Guideline"[Publication Type] OR "Guideline"[Publication Type] OR guideline[Title])',
  rct: 'AND ("Randomized Controlled Trial"[Publication Type] OR "Clinical Trial"[Publication Type])',
  review: 'AND ("Systematic Review"[Publication Type] OR "Meta-Analysis"[Publication Type])',
  all: 'AND ("Practice Guideline"[Publication Type] OR "Randomized Controlled Trial"[Publication Type] OR "Systematic Review"[Publication Type] OR "Review"[Publication Type])',
};

export interface PubMedArticleCard {
  pmid: string;
  title: string;
  journal: string;
  pubDate: string;
  authors: string;
  pubTypes: string[];
  url: string;
}

/**
 * GET /api/clinical/pubmed?specialty=cardiology&filter=guideline&q=optional
 * 100% FREE 0-token live NIH NCBI PubMed E-utilities daily feed!
 */
export async function GET(req: NextRequest) {
  try {
    const pubGuard = guardPublicSourceRequest(req, { route: 'pubmed-feed', maxPerMin: 40 });
    if (!pubGuard.ok) return pubGuard.response;
    const { searchParams } = new URL(req.url);
    const specialty = searchParams.get('specialty') || 'all';
    const filter = searchParams.get('filter') || 'all';
    const customQ = (searchParams.get('q') || '').trim();

    const specTerm = SPECIALTY_QUERIES[specialty]?.term || SPECIALTY_QUERIES.all.term;
    const typeTerm = TYPE_FILTERS[filter] || TYPE_FILTERS.all;

    const term = customQ
      ? `(${customQ}) ${typeTerm}`
      : `${specTerm} ${typeTerm}`;

    const esearchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&sort=pub+date&retmax=12&term=${encodeURIComponent(term)}`;
    const searchRes = await fetch(esearchUrl, {
      headers: { 'User-Agent': 'HMU-Residency-Prep/3.0 (Clinical-Radar)' },
      next: { revalidate: 1800 }, // cache 30 minutes
    });

    if (!searchRes.ok) {
      return NextResponse.json(
        { error: `PubMed NIH tạm thời không phản hồi (HTTP ${searchRes.status}).` },
        { status: 502 }
      );
    }

    const searchData = await searchRes.json();
    const idList: string[] = searchData?.esearchresult?.idlist || [];

    if (idList.length === 0) {
      return NextResponse.json({
        ok: true,
        specialty,
        filter,
        totalFound: 0,
        articles: [],
      });
    }

    const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${idList.join(',')}`;
    const sumRes = await fetch(summaryUrl, {
      headers: { 'User-Agent': 'HMU-Residency-Prep/3.0 (Clinical-Radar)' },
      next: { revalidate: 1800 },
    });

    if (!sumRes.ok) {
      return NextResponse.json({ error: 'Không thể tải tóm tắt bài báo từ PubMed.' }, { status: 502 });
    }

    const sumData = await sumRes.json();
    const resultObj = sumData?.result || {};

    const articles: PubMedArticleCard[] = idList
      .map((pmid) => {
        const rec = resultObj[pmid];
        if (!rec || !rec.title) return null;
        const authorArr: Array<{ name?: string }> = Array.isArray(rec.authors) ? rec.authors : [];
        const authors =
          authorArr.length > 3
            ? `${authorArr.slice(0, 3).map((a) => a.name).join(', ')} et al.`
            : authorArr.map((a) => a.name).join(', ');

        return {
          pmid,
          title: String(rec.title).replace(/\.$/, ''),
          journal: String(rec.fulljournalname || rec.source || 'PubMed'),
          pubDate: String(rec.pubdate || ''),
          authors: authors || 'Nhóm tác giả',
          pubTypes: Array.isArray(rec.pubtype) ? rec.pubtype : [],
          url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
        };
      })
      .filter((x): x is PubMedArticleCard => x !== null);

    return NextResponse.json({
      ok: true,
      specialty,
      filter,
      totalFound: Number(searchData?.esearchresult?.count || articles.length),
      articles,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi kết nối PubMed NIH.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/clinical/pubmed
 * Fetches real PubMed abstract via NIH efetch XML + produces a crisp 30-second Vietnamese PICO & Practice-Change summary!
 */
export async function POST(req: NextRequest) {
  try {
    const guard = await guardAiApiRequest(req, { route: 'pubmed-summary', maxPerMin: 20, maxBodyBytes: 80_000 });
    if (!guard.ok) return guard.response;
    const apiKey = guard.apiKey;

    const body = await req.json();
    const pmid = String(body.pmid || '').replace(/\D/g, '');
    const title = String(body.title || '');
    const journal = String(body.journal || '');
    const model = typeof body.model === 'string' ? body.model : undefined;

    if (!pmid) {
      return NextResponse.json({ error: 'Thiếu mã PMID bài báo.' }, { status: 400 });
    }

    // Fetch real abstract XML from NIH PubMed
    let abstractText = '';
    try {
      const efetchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&retmode=xml&id=${pmid}`;
      const xmlRes = await fetch(efetchUrl, {
        headers: { 'User-Agent': 'HMU-Residency-Prep/3.0 (Clinical-Radar)' },
      });
      if (xmlRes.ok) {
        const xml = await xmlRes.text();
        const matches = Array.from(xml.matchAll(/<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/g));
        abstractText = matches
          .map((m) => m[1].replace(/<[^>]+>/g, '').trim())
          .join('\n')
          .slice(0, 6000);
      }
    } catch {}

    const prompt = `Bạn là bác sĩ chuyên gia Y học chứng cứ (EBM). Hãy tóm tắt bài báo PubMed sau sang tiếng Việt SIÊU SÚC TÍCH để bác sĩ đọc trong 30 giây trước khi đi buồng:
- PMID: ${pmid}
- Tạp chí: ${journal}
- Tiêu đề gốc: ${title}
- Abstract gốc từ PubMed NIH:
${abstractText || '(Không có abstract đầy đủ trên PubMed — hãy tóm tắt bối cảnh lâm sàng dựa trên tiêu đề và nêu rõ chưa có full-text abstract để bác sĩ tự mở link PubMed kiểm chứng.)'}

Trả về Markdown ngắn gọn gồm đúng 4 mục:
1. **🎯 Câu hỏi nghiên cứu (PICO / Mục tiêu)**
2. **📊 Kết quả chính (Số liệu OR/HR/p-value nếu có trong abstract)**
3. **🩺 Điểm mới thay đổi thực hành lâm sàng (Take-home message)**
4. **⚠️ Lưu ý / Giới hạn cần thận trọng khi áp dụng tại VN**`;

    const candidates = buildModelFallbackChain(model, 'quiz');
    const tryModels = async (list: string[]) => {
      let lastErr = 'Không gọi được Gemini.';
      for (const m of list) {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.25, maxOutputTokens: 2048 },
            }),
          }
        );
        if (!res.ok) {
          lastErr = `HTTP ${res.status} (${m})`;
          continue;
        }
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || '')
          .join('')
          .trim();
        if (text) return { summary: text, model: m };
      }
      throw new Error(lastErr);
    };

    try {
      const out = await tryModels(candidates);
      return NextResponse.json({ ok: true, hasAbstract: abstractText.length > 30, ...out });
    } catch {
      const discovered = await discoverLiveGeminiModels(apiKey);
      const fresh = discovered.filter((m) => !candidates.includes(m));
      if (fresh.length === 0) throw new Error('Không thể tóm tắt bài báo lúc này.');
      const out = await tryModels(fresh);
      return NextResponse.json({ ok: true, hasAbstract: abstractText.length > 30, ...out });
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi tóm tắt bài báo.' },
      { status: 500 }
    );
  }
}
