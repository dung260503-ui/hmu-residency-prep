import { NextRequest, NextResponse } from 'next/server';
import { guardPublicSourceRequest } from '@/lib/apiSecurity';

export const maxDuration = 30;

interface MedicalAtlasImage {
  id: string;
  title: string;
  url: string;
  thumbUrl: string;
  caption: string;
  source: 'Wikimedia Commons' | 'NIH Open-i';
  license: string;
}

// Fast built-in Vietnamese -> English medical terminology mapping for accurate 0-token atlas lookups
const VI_TO_EN_MEDICAL: Array<[RegExp, string]> = [
  [/xương khớp chi trên|chi trên/i, 'upper limb bones humerus radius ulna shoulder anatomy'],
  [/xương khớp chi dưới|chi dưới/i, 'lower limb femur tibia fibula knee hip anatomy'],
  [/cơ chi trên/i, 'muscles of upper limb arm forearm anatomy'],
  [/cơ chi dưới/i, 'muscles of lower limb thigh leg anatomy'],
  [/mạch máu chi trên/i, 'arteries of upper limb brachial radial ulnar anatomy'],
  [/mạch máu chi dưới/i, 'arteries of lower limb femoral popliteal anatomy'],
  [/thần kinh chi trên/i, 'brachial plexus median radial ulnar nerve anatomy'],
  [/thần kinh chi dưới/i, 'lumbar sacral plexus sciatic femoral nerve anatomy'],
  [/chấn thương sọ não/i, 'epidural subdural hematoma brain CT traumatic brain injury'],
  [/đột quỵ|tai biến mạch máu não/i, 'ischemic hemorrhagic stroke brain CT MRI anatomy'],
  [/nhồi máu cơ tim|hội chứng vành cấp/i, 'myocardial infarction STEMI ECG coronary artery'],
  [/suy tim/i, 'heart failure echocardiography pulmonary edema chest xray'],
  [/rối loạn nhịp|điện tâm đồ/i, 'electrocardiogram ECG arrhythmia conduction system heart'],
  [/tăng huyết áp/i, 'hypertension blood pressure vascular pathophysiology'],
  [/viêm phổi/i, 'pneumonia chest radiograph consolidation lung'],
  [/lao phổi/i, 'pulmonary tuberculosis chest xray cavitation'],
  [/hen phế quản/i, 'asthma airway inflammation bronchus pathophysiology'],
  [/bệnh phổi tắc nghẽn|copd/i, 'COPD emphysema chronic bronchitis chest xray'],
  [/tràn khí màng phổi/i, 'pneumothorax chest xray collapsed lung'],
  [/tràn dịch màng phổi/i, 'pleural effusion chest xray meniscus sign'],
  [/xơ gan/i, 'liver cirrhosis portal hypertension anatomy'],
  [/viêm loét dạ dày|tiêu hóa/i, 'peptic ulcer stomach duodenum endoscopy anatomy'],
  [/viêm tụy cấp/i, 'acute pancreatitis CT abdomen pancreas anatomy'],
  [/viêm ruột thừa/i, 'acute appendicitis CT appendix anatomy'],
  [/tắc ruột/i, 'bowel obstruction abdominal xray air fluid levels'],
  [/sỏi mật|đường mật/i, 'gallstones cholelithiasis biliary tree ERCP anatomy'],
  [/hội chứng thận hư|cầu thận/i, 'glomerulus nephrotic syndrome kidney nephron histology'],
  [/suy thận|bệnh thận/i, 'kidney nephron anatomy renal physiology'],
  [/đái tháo đường/i, 'diabetes mellitus insulin pancreas pathophysiology'],
  [/tuyến giáp|basedow/i, 'thyroid gland anatomy Graves disease histology'],
  [/lupus/i, 'systemic lupus erythematosus malar rash immunology'],
  [/viêm khớp dạng thấp/i, 'rheumatoid arthritis hand xray joint erosion'],
  [/gút|gout/i, 'gout uric acid monosodium urate crystals joint'],
  [/thoái hóa khớp/i, 'osteoarthritis knee xray joint space narrowing'],
  [/thai|sản khoa|chuyển dạ/i, 'pregnancy uterus placenta fetal presentation obstetrics anatomy'],
  [/giải phẫu não|não/i, 'human brain cerebral cortex brainstem anatomy'],
  [/cột sống|tủy sống/i, 'vertebral column spinal cord cross section anatomy'],
  [/tim mạch|giải phẫu tim/i, 'human heart chambers valves coronary anatomy'],
  [/hô hấp|phổi/i, 'respiratory system lungs trachea bronchi anatomy'],
  [/gan.*tụy|gan.*mật/i, 'liver gallbladder pancreas biliary duct anatomy'],
  [/tiết niệu/i, 'urinary system kidney ureter bladder anatomy'],
  [/sinh dục nam/i, 'male reproductive system anatomy'],
  [/sinh dục nữ/i, 'female reproductive system uterus ovary anatomy'],
  [/thị giác|mắt/i, 'human eye retina optic nerve anatomy'],
  [/tai|tiền đình/i, 'human ear cochlea vestibular system anatomy'],
  [/đông máu|xuất huyết/i, 'coagulation cascade hemostasis platelets diagram'],
  [/thiếu máu|hồng cầu/i, 'red blood cell erythropoiesis peripheral blood smear anemia'],
  [/bỏng/i, 'burn depth skin layers rule of nines'],
  [/sốc|nhiễm khuẩn huyết/i, 'sepsis shock hemodynamic pathophysiology'],
];

function translateMedicalQueryToEn(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'human anatomy medical diagram';
  // If already mostly ASCII/English, keep directly
  if (/^[\x00-\x7F\s]+$/.test(trimmed)) return trimmed;

  for (const [pattern, en] of VI_TO_EN_MEDICAL) {
    if (pattern.test(trimmed)) return en;
  }

  // Fallback: keep Vietnamese + add medical diagram keyword
  return `${trimmed} medical anatomy diagram`;
}

async function searchWikimediaCommons(query: string): Promise<MedicalAtlasImage[]> {
  try {
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: `${query} filetype:bitmap|drawing`,
      gsrnamespace: '6',
      gsrlimit: '10',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata|mime',
      iiurlwidth: '640',
      format: 'json',
      origin: '*',
    });

    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params.toString()}`, {
      headers: { 'User-Agent': 'HMUResidencyPrep/3.0 (medical education app)' },
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    const pages = data?.query?.pages ? Object.values(data.query.pages) : [];

    const out: MedicalAtlasImage[] = [];
    for (const rawPage of pages as Array<Record<string, any>>) {
      const info = Array.isArray(rawPage.imageinfo) ? rawPage.imageinfo[0] : null;
      if (!info?.url) continue;
      const mime = String(info.mime || '');
      if (!mime.startsWith('image/')) continue;
      const title = String(rawPage.title || '')
        .replace(/^File:/i, '')
        .replace(/\.[a-z0-9]+$/i, '')
        .replace(/_/g, ' ')
        .trim();
      const rawDesc = String(info?.extmetadata?.ImageDescription?.value || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 220);
      const license = String(info?.extmetadata?.LicenseShortName?.value || 'CC / Public Domain');

      out.push({
        id: `wm-${rawPage.pageid || out.length}`,
        title: title || 'Hình minh họa y khoa',
        url: String(info.thumburl || info.url),
        thumbUrl: String(info.thumburl || info.url),
        caption: rawDesc || title,
        source: 'Wikimedia Commons',
        license,
      });
    }
    return out.slice(0, 8);
  } catch {
    return [];
  }
}

async function searchNihOpenI(query: string): Promise<MedicalAtlasImage[]> {
  try {
    const params = new URLSearchParams({
      query,
      m: '1',
      n: '6',
      it: 'xg,m,ct,mr,us,ph,mc',
    });
    const res = await fetch(`https://openi.nlm.nih.gov/api/search?${params.toString()}`, {
      headers: { 'User-Agent': 'HMUResidencyPrep/3.0' },
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    const list = Array.isArray(data?.list) ? data.list : [];
    const out: MedicalAtlasImage[] = [];
    for (const item of list as Array<Record<string, any>>) {
      const imgPath = item.imgLarge || item.imgThumbLarge || item.imgThumb;
      if (!imgPath) continue;
      const fullUrl = String(imgPath).startsWith('http')
        ? String(imgPath)
        : `https://openi.nlm.nih.gov${String(imgPath).startsWith('/') ? '' : '/'}${imgPath}`;
      const caption = String(item?.img?.caption || item?.title || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 240);
      out.push({
        id: `nih-${item.uid || out.length}`,
        title: String(item.title || 'Hình ảnh lâm sàng NIH').slice(0, 120),
        url: fullUrl,
        thumbUrl: fullUrl,
        caption: caption || String(item.title || ''),
        source: 'NIH Open-i',
        license: 'NIH / PubMed Central Open Access',
      });
    }
    return out.slice(0, 6);
  } catch {
    return [];
  }
}

export async function POST(req: NextRequest) {
  try {
    const pubGuard = guardPublicSourceRequest(req, { route: 'medical-images', maxPerMin: 35 });
    if (!pubGuard.ok) return pubGuard.response;
    const body = await req.json();
    const rawQuery = String(body.query || body.lesson_title || '').trim();
    if (!rawQuery) {
      return NextResponse.json({ error: 'Thiếu từ khóa tìm kiếm hình ảnh y khoa.' }, { status: 400 });
    }

    const enQuery = translateMedicalQueryToEn(rawQuery);
    const [wikiImages, nihImages] = await Promise.all([
      searchWikimediaCommons(enQuery),
      searchNihOpenI(enQuery),
    ]);

    const combined = [...wikiImages, ...nihImages];
    return NextResponse.json({
      query_used: enQuery,
      images: combined,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể tìm kiếm kho ảnh y khoa lúc này.' },
      { status: 500 }
    );
  }
}
