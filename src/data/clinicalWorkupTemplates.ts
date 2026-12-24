export interface InstantWorkupTemplate {
  id: string;
  canonicalTitle: string;
  keywords: string[]; // Lowercase Vietnamese/clinical triggers for instant 0ms matching
  red_flags: string[];
  history_questions: Array<{ id: string; question: string; clinical_purpose: string }>;
  exam_items: Array<{ id: string; maneuver: string; clinical_purpose: string }>;
  workup_tier1: Array<{ test: string; purpose: string; key_finding: string }>;
  workup_tier2: Array<{ test: string; purpose: string; when_to_order: string }>;
  avoid_overtesting: string[];
  related_lesson_keywords: string[];
  references: string[];
}

export const INSTANT_WORKUP_TEMPLATES: InstantWorkupTemplate[] = [
  {
    id: 'dyspnea',
    canonicalTitle: 'Khó thở cấp / Suy hô hấp',
    keywords: ['khó thở', 'hụt hơi', 'thở gấp', 'suy hô hấp', 'thở dốc', 'spo2', 'ngạt thở'],
    red_flags: [
      'SpO₂ < 90%, tím môi/đầu chi, thở ngáp cá hoặc tần số thở > 30 l/p hay < 10 l/p',
      'Co kéo cơ hô hấp phụ mạnh, thở nghịch thường bụng–ngực, không nói hết câu ngắn',
      'Rối loạn ý thức (vật vã kích thích hoặc lơ mơ ngủ gà — dấu hiệu tăng CO₂ / thiếu Oxy nặng!)',
      'Tụt huyết áp (HATT < 90 mmHg), tĩnh mạch cổ nổi, lệch khí quản (nghi TKMP áp lực / Chèn ép tim / PE lớn)',
      'Tiếng rít thanh quản thì hít vào (Stridor) — tắc nghẽn đường thở trên đe dọa ngừng thở',
    ],
    history_questions: [
      { id: 'h1', question: 'Khởi phát đột ngột từng giây–phút hay tăng dần trong vài giờ–ngày?', clinical_purpose: 'Đột ngột: PE, tràn khí màng phổi, dị vật, phù phổi cấp; Từ từ: viêm phổi, suy tim, tràn dịch MP.' },
      { id: 'h2', question: 'Có đau ngực (kiểu màng phổi hay đè ép), sốt, ho khạc đờm mủ/bọt hồng/máu không?', clinical_purpose: 'Đờm bọt hồng (phù phổi cấp), sốt đờm mủ (viêm phổi/COPD), đau kiểu màng phổi + ho máu (PE).' },
      { id: 'h3', question: 'Có phải ngồi dậy mới thở được (khó thở khi nằm / kịch phát về đêm) hay phù 2 chân?', clinical_purpose: 'Hướng mạnh tới Suy tim sung huyết / quá tải dịch.' },
      { id: 'h4', question: 'Tiền sử Hen, COPD, hút thuốc lá, bệnh tim mạch hoặc mới dùng thuốc/ăn đồ lạ?', clinical_purpose: 'Phân biệt đợt cấp Hen/COPD, suy tim mất bù, hay sốc phản vệ (khó thở + nổi mày đay).' },
      { id: 'h5', question: 'Yếu tố nguy cơ huyết khối: bất động kéo dài, mới phẫu thuật, ung thư, đi chuyến bay dài?', clinical_purpose: 'Sàng lọc Thuyên tắc động mạch phổi (PE — Wells score).' },
      { id: 'h6', question: 'Có dùng thuốc hít/xịt cắt cơn, lợi tiểu hoặc bỏ thuốc gần đây không?', clinical_purpose: 'Tìm yếu tố thúc đẩy đợt cấp (không tuân thủ điều trị).' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Đánh giá gắng sức hô hấp, tím tái, khả năng nói câu dài & vị trí khí quản', clinical_purpose: 'Phân độ nặng suy hô hấp và loại trừ tràn khí màng phổi áp lực.' },
      { id: 'e2', maneuver: 'Nghe phổi 2 bên: ran ẩm/nổ 2 đáy, ran rít/ngáy lan tỏa, hay giảm/mất rì rào phế nang 1 bên', clinical_purpose: 'Ran ẩm 2 đáy (phù phổi), ran rít (hen/COPD), mất RRPN + gõ vang (TKMP), gõ đục (tràn dịch/đông đặc).' },
      { id: 'e3', maneuver: 'Khám tim & tuần hoàn: tiếng ngựa phi T3, tiếng thổi, tĩnh mạch cổ nổi (JVP), phản hồi gan–TM cổ', clinical_purpose: 'Xác định nguồn gốc tim mạch (suy tim cấp, bệnh van tim, chèn ép tim).' },
      { id: 'e4', maneuver: 'Khám 2 chi dưới: phù đối xứng 2 bên hay sưng đau nóng đỏ lệch 1 bên bắp chân?', clinical_purpose: 'Phù 2 bên (suy tim/thận); sưng lệch 1 bên (DVT → nghi ngờ PE).' },
      { id: 'e5', maneuver: 'Kiểm tra da niêm mạc: nổi mày đay, phù mạch môi/lưỡi hay da niêm nhợt nhạt?', clinical_purpose: 'Loại trừ Sốc phản vệ hoặc thiếu máu nặng gây khó thở.' },
      { id: 'e6', maneuver: 'Đánh giá tri giác (GCS) & dấu run vỗ cánh (Asterixis)', clinical_purpose: 'Phát hiện sớm bệnh não do tăng CO₂ máu (đợt cấp COPD).' },
    ],
    workup_tier1: [
      { test: 'ECG 12 chuyển đạo + SpO₂ liên tục', purpose: 'Loại trừ ACS, loạn nhịp nhanh/rung nhĩ, dấu hiệu quá tải thất phải (S1Q3T3 trong PE).', key_finding: 'ST chênh, rung nhĩ đáp ứng thất nhanh, nhịp nhanh xoang.' },
      { test: 'Khí máu động mạch (ABG) + Lactat (nếu SpO₂ < 92% hoặc thở gắng sức)', purpose: 'Đánh giá mức độ thiếu Oxy (PaO₂/FiO₂), toan hô hấp (ứ CO₂) hay toan chuyển hóa.', key_finding: 'PaO₂ < 60 mmHg, PaCO₂ > 45 mmHg + pH < 7.35.' },
      { test: 'X-quang ngực tại giường (hoặc Siêu âm phổi POCUS)', purpose: 'Phát hiện nhanh phù phổi cấp, tràn khí/tràn dịch màng phổi, đông đặc viêm phổi.', key_finding: 'Đường Kerley B / hình cánh bướm, mất vân phổi ngoại vi, đám mờ đông đặc.' },
      { test: 'CTM, Sinh hóa (Creatinin, Điện giải, Glucose) + NT-proBNP / Troponin hs', purpose: 'Phân biệt khó thở do tim vs phổi, loại trừ thiếu máu nặng, toan chuyển hóa (DKA).', key_finding: 'NT-proBNP tăng cao (suy tim), Troponin tăng (ACS), Hb giảm sâu.' },
    ],
    workup_tier2: [
      { test: 'D-dimer (Wells ≤ 4) hoặc CT Động mạch phổi — CTPA (Wells > 4)', purpose: 'Loại trừ hoặc chẩn đoán xác định Thuyên tắc phổi (PE).', when_to_order: 'Khi khó thở đột ngột, nhịp tim nhanh, X-quang phổi sạch bất tương xứng với mức giảm SpO₂.' },
      { test: 'Siêu âm tim cấp cứu tại giường', purpose: 'Đánh giá EF, vận động vùng, van tim, áp lực ĐM phổi, dịch màng ngoài tim.', when_to_order: 'Khi NT-proBNP tăng, tụt HA chưa rõ nguyên nhân hoặc nghi chèn ép tim/PE lớn.' },
      { test: 'Cấy đờm / Procalcitonin / PCR virus hô hấp', purpose: 'Định hướng căn nguyên nhiễm khuẩn & hướng dẫn kháng sinh.', when_to_order: 'Khi sốt, có tổn thương đông đặc phổi hoặc đợt cấp COPD nặng nhập viện.' },
    ],
    avoid_overtesting: [
      'Không chỉ định D-dimer đại trà ở BN đã rõ nguyên nhân (phù phổi cấp, cơn hen điển hình) hoặc Wells > 4 (làm thẳng CTPA).',
      'Không làm đo chức năng hô hấp (Hô hấp ký) trong lúc BN đang khó thở cấp tính.',
    ],
    related_lesson_keywords: ['suy hô hấp', 'khó thở', 'suy tim', 'hen phế quản', 'COPD', 'viêm phổi'],
    references: ['Phác đồ Cấp cứu Hô hấp – BV Bạch Mai', 'ESC Acute Heart Failure Guidelines', 'GINA / GOLD 2025'],
  },
  {
    id: 'chest_pain',
    canonicalTitle: 'Đau ngực cấp tính',
    keywords: ['đau ngực', 'tức ngực', 'đau thắt ngực', 'nhồi máu cơ tim', 'đau sau xương ức'],
    red_flags: [
      'Đau bóp nghẹt/đè ép sau xương ức > 15–20 phút, lan vai trái/hàm/cánh tay kèm vã mồ hôi, buồn nôn (ACS/STEMI)',
      'Đau xé ngực đột ngột dữ dội nhất ngay từ giây đầu, lan ra sau lưng + chênh lệch HA 2 tay > 20 mmHg (Bóc tách ĐMC!)',
      'Tụt HA, mạch nhanh/chậm nặng, SpO₂ tụt, da lạnh ẩm (Sốc tim / PE lớn / TKMP áp lực / Chèn ép tim)',
      'Khởi phát sau nôn ói dữ dội + tràn khí dưới da vùng cổ (Vỡ thực quản — Hội chứng Boerhaave)',
    ],
    history_questions: [
      { id: 'h1', question: 'Tính chất & vị trí cơn đau: đè ép lan tỏa, xé rách, hay đau nhói chói theo nhịp hít vào?', clinical_purpose: 'Đè ép (ACS), xé lan lưng (bóc tách ĐMC), đau nhói tăng khi hít sâu/ho (PE, màng phổi, màng ngoài tim).' },
      { id: 'h2', question: 'Thời điểm khởi phát, kéo dài bao lâu, có tăng khi gắng sức & giảm khi nghỉ/ngậm Nitroglycerin?', clinical_purpose: 'Đau thắt ngực điển hình vs hội chứng vành cấp không đỡ khi nghỉ.' },
      { id: 'h3', question: 'Có giảm khi ngồi cúi người ra trước hoặc tăng khi ấn trực tiếp thành ngực không?', clinical_purpose: 'Đỡ khi cúi ra trước (viêm màng ngoài tim); đau khu trú khi ấn (cơ xương thành ngực — nhưng chưa loại trừ ACS!).' },
      { id: 'h4', question: 'Triệu chứng kèm theo: vã mồ hôi lạnh, khó thở, hồi hộp, ngất, sốt hay ợ chua/nôn?', clinical_purpose: 'Vã mồ hôi + buồn nôn tăng mạnh xác suất NMCT cấp.' },
      { id: 'h5', question: 'Yếu tố nguy cơ tim mạch: THA, ĐTĐ, rối loạn lipid, hút thuốc, tiền sử đặt stent/NMCT gia đình?', clinical_purpose: 'Tính thang điểm HEART Score phân tầng nguy cơ ACS.' },
      { id: 'h6', question: 'Yếu tố nguy cơ PE (nằm bất động, mổ, ung thư) hoặc tiền sử phình ĐMC / Marfan?', clinical_purpose: 'Sàng lọc 2 sát thủ thầm lặng: PE và Bóc tách ĐMC.' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Đo Huyết áp CẢ HAI TAY và bắt mạch quay/mạch bẹn 2 bên', clinical_purpose: 'Chênh lệch HATT > 20 mmHg hoặc mất mạch chi gợi ý Bóc tách động mạch chủ cấp!' },
      { id: 'e2', maneuver: 'Nghe tim: tiếng thổi mới (hở van 2 lá / hở van ĐMC), tiếng cọ màng ngoài tim, tiếng T3', clinical_purpose: 'Biến chứng cơ học NMCT, bóc tách gốc ĐMC (hở van ĐMC cấp), viêm màng ngoài tim.' },
      { id: 'e3', maneuver: 'Nghe phổi 2 bên: ran ẩm đáy phổi (phân độ Killip) hay mất rì rào phế nang 1 bên', clinical_purpose: 'Suy tim cấp biến chứng NMCT hoặc tràn khí màng phổi.' },
      { id: 'e4', maneuver: 'Khám thành ngực & da: ấn đau khớp ức sườn? Có mụn nước theo dải liên sườn (Zona)?', clinical_purpose: 'Đau cơ xương (Tietze) hoặc Zona giai đoạn sớm.' },
      { id: 'e5', maneuver: 'Khám thượng vị & 2 bắp chân', clinical_purpose: 'Loại trừ đau thượng vị do tiêu hóa (loét/viêm tụy) hoặc DVT chi dưới.' },
    ],
    workup_tier1: [
      { test: 'ECG 12 chuyển đạo TRONG VÒNG 10 PHÚT đầu (lặp lại mỗi 15–30p nếu còn đau!)', purpose: 'Phát hiện STEMI để tái tưới máu khẩn (PCI/TSH), thiếu máu cơ tim, viêm màng ngoài tim.', key_finding: 'ST chênh lên ≥ 2 chuyển đạo liên tiếp, ST chênh xuống, T âm sâu, block nhánh trái mới.' },
      { test: 'Troponin hs (0h và lặp lại sau 1–3h theo phác đồ ESC)', purpose: 'Chẩn đoán xác định hoặc loại trừ Nhồi máu cơ tim cấp (NSTEMI).', key_finding: 'Troponin hs tăng và/hoặc có động học tăng/giảm có ý nghĩa.' },
      { test: 'X-quang ngực thẳng', purpose: 'Tìm trung thất giãn rộng (bóc tách ĐMC), tràn khí màng phổi, phù phổi, viêm phổi.', key_finding: 'Trung thất rộng > 8cm, viền tràn khí, bóng tim to.' },
      { test: 'CTM, Sinh hóa (Creatinin, Điện giải, Glucose, Đông máu cơ bản)', purpose: 'Chuẩn bị trước can thiệp mạch vành / dùng chống đông, loại trừ thiếu máu.', key_finding: 'eGFR trước chụp cản quang, tiểu cầu & INR trước chống đông.' },
    ],
    workup_tier2: [
      { test: 'CT Angiography ngực (CTA ĐMC hoặc CTPA ĐM phổi)', purpose: 'Tiêu chuẩn vàng xác định Bóc tách ĐMC hoặc Thuyên tắc phổi.', when_to_order: 'Khi đau kiểu xé lan lưng, chênh HA 2 tay, hoặc Wells PE > 4 / D-dimer dương tính.' },
      { test: 'Siêu âm tim qua thành ngực tại giường', purpose: 'Tìm rối loạn vận động vùng, tràn dịch màng ngoài tim, giãn thất phải.', when_to_order: 'Khi ECG không điển hình, tụt HA hoặc nghe tiếng thổi tim mới.' },
    ],
    avoid_overtesting: [
      'Không trì hoãn chụp mạch vành cấp cứu (STEMI) để chờ kết quả Troponin!',
      'Không làm D-dimer ở BN đau ngực kiểu vành điển hình rõ ràng (tỷ lệ dương tính giả rất cao).',
    ],
    related_lesson_keywords: ['nhồi máu cơ tim', 'mạch vành', 'điện tâm đồ', 'đau ngực', 'bóc tách'],
    references: ['ESC 2023 Acute Coronary Syndromes Guidelines', 'Phác đồ Viện Tim mạch Quốc gia Việt Nam'],
  },
  {
    id: 'abdominal_pain',
    canonicalTitle: 'Đau bụng cấp (Ngoại khoa & Nội khoa)',
    keywords: ['đau bụng', 'hố chậu phải', 'thượng vị', 'hạ sườn phải', 'bụng ngoại khoa', 'viêm ruột thừa', 'viêm tụy'],
    red_flags: [
      'Bụng cứng như gỗ, cảm ứng phúc mạc lan tỏa / phản ứng thành bụng mạnh (Thủng tạng rỗng / Viêm phúc mạc)',
      'Tụt huyết áp, mạch nhanh, da niêm nhợt (Chửa ngoài tử cung vỡ / Vỡ phình ĐMC bụng / Chảy máu ổ bụng)',
      'Nữ trong độ tuổi sinh đẻ đau bụng dưới + trễ kinh/ra máu âm đạo → BẮT BUỘC loại trừ Chửa ngoài tử cung vỡ!',
      'Đau dữ dội BẤT TƯƠNG XỨNG với khám bụng mềm ở BN lớn tuổi/rung nhĩ (Thiếu máu mạc treo cấp!)',
      'Sốt cao rét run + Vàng da + Đau HSP + Tụt HA/Lú lẫn (Ngũ chứng Reynolds — Viêm đường mật cấp nặng!)',
    ],
    history_questions: [
      { id: 'h1', question: 'Vị trí khởi phát, hướng lan và sự di chuyển của cơn đau (vd: thượng vị → hố chậu phải)?', clinical_purpose: 'Di chuyển thượng vị → HCP (viêm ruột thừa); thượng vị lan sau lưng (viêm tụy); HSP lan vai phải (túi mật).' },
      { id: 'h2', question: 'Đau đột ngột như dao đâm hay đau quặn từng cơn tăng dần?', clinical_purpose: 'Như dao đâm (thủng ổ loét/vỡ phình ĐMC); quặn từng cơn (tắc ruột, sỏi mật, sỏi niệu quản).' },
      { id: 'h3', question: 'Có buồn nôn, nôn (dịch mật/máu/phân), bí trung đại tiện hay tiêu chảy không?', clinical_purpose: 'Bí trung đại tiện + chướng bụng (tắc ruột); nôn nhiều không đỡ đau (viêm tụy cấp).' },
      { id: 'h4', question: 'Có sốt, rét run, vàng da vàng mắt, nước tiểu sẫm màu hay tiểu buốt/tiểu máu?', clinical_purpose: 'Tam chứng Charcot (sỏi OMC/viêm đường mật), cơn đau quặn thận.' },
      { id: 'h5', question: 'Với BN nữ: ngày kinh cuối, chu kỳ kinh, khả năng mang thai, khí hư/ra máu âm đạo?', clinical_purpose: 'Không bao giờ bỏ sót Chửa ngoài tử cung vỡ, xoắn nang buồng trứng, viêm phần phụ.' },
      { id: 'h6', question: 'Tiền sử mổ ổ bụng cũ, dùng NSAID/Corticoid, uống rượu bia, sỏi mật hoặc bệnh tim/rung nhĩ?', clinical_purpose: 'Sẹo mổ cũ (tắc ruột do dính), rượu (viêm tụy), NSAID (thủng dạ dày), rung nhĩ (tắc mạch mạc treo).' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Nhìn bụng: chướng, sẹo mổ cũ, dấu rắn bò, bầm tím quanh rốn/mạn sườn (Cullen/Grey-Turner)', clinical_purpose: 'Tắc ruột cơ học, viêm tụy cấp hoại tử xuất huyết.' },
      { id: 'e2', maneuver: 'Nghe nhu động ruột trước khi sờ: tăng âm sắc kim loại hay mất hoàn toàn (im lặng)?', clinical_purpose: 'Tắc ruột cơ học sớm (tăng) vs liệt ruột/viêm phúc mạc (mất).' },
      { id: 'e3', maneuver: 'Sờ từ vùng KHÔNG đau đến vùng đau: điểm McBurney, Murphy, co cứng thành bụng, phản ứng dội (Blumberg)', clinical_purpose: 'Phát hiện hội chứng viêm phúc mạc cần mổ cấp cứu.' },
      { id: 'e4', maneuver: 'Khám các lỗ thoát vị (bẹn, đùi, rốn) và vỗ hông lưng 2 bên', clinical_purpose: 'Tuyệt đối không bỏ sót thoát vị bẹn/đùi nghẹt & viêm bể thận/sỏi thận!' },
      { id: 'e5', maneuver: 'Bắt mạch bẹn 2 bên & sờ khối đập theo nhịp tim vùng giữa bụng (ở BN > 60t)', clinical_purpose: 'Sàng lọc Phình động mạch chủ bụng dọa vỡ.' },
    ],
    workup_tier1: [
      { test: 'Test thai nước tiểu / Beta-hCG (BẮT BUỘC ở mọi phụ nữ tuổi sinh đẻ!)', purpose: 'Loại trừ ngay chửa ngoài tử cung vỡ trước khi chụp CT hoặc dùng thuốc.', key_finding: 'Beta-hCG dương tính + dịch tự do ổ bụng = Cấp cứu sản khoa!' },
      { test: 'Siêu âm ổ bụng tổng quát tại giường (FAST/POCUS)', purpose: 'Phát hiện nhanh dịch tự do ổ bụng, sỏi mật/thành túi mật dày, ruột thừa viêm, phình ĐMC bụng, ứ nước thận.', key_finding: 'Dịch ổ bụng, ruột thừa > 6mm không đè xẹp, sỏi túi mật + Murphy siêu âm (+).' },
      { test: 'CTM, CRP, Sinh hóa (Men gan, Bilirubin, Lipase/Amylase, Creatinin, Điện giải, Lactat)', purpose: 'Đánh giá nhiễm trùng, viêm tụy cấp (Lipase > 3× ULN), tắc mật, thiếu máu ruột (Lactat tăng).', key_finding: 'BC tăng chuyển trái, Lipase > 3× ULN, Lactat tăng cao.' },
      { test: 'Tổng phân tích nước tiểu + ECG (nếu đau thượng vị ở BN > 45t / ĐTĐ!)', purpose: 'Loại trừ nhiễm khuẩn tiết niệu/sỏi thận và NMCT thành dưới giả đau thượng vị.', key_finding: 'Hồng cầu/Bạch cầu niệu; ST chênh lên DII, DIII, aVF.' },
    ],
    workup_tier2: [
      { test: 'X-quang bụng không chuẩn bị đứng (hoặc CT bụng có thuốc cản quang)', purpose: 'Tìm liềm hơi dưới hoành (thủng tạng rỗng), mức nước–hơi (tắc ruột) hoặc chẩn đoán xác định nguyên nhân khó.', when_to_order: 'Khi nghi thủng tạng, tắc ruột, hoặc siêu âm chưa kết luận rõ.' },
      { test: 'CT mạch máu ổ bụng (CTA)', purpose: 'Tiêu chuẩn vàng chẩn đoán thiếu máu mạc treo cấp / vỡ phình ĐMC bụng.', when_to_order: 'Đau dữ dội bất tương xứng khám bụng mềm, rung nhĩ, Lactat tăng.' },
    ],
    avoid_overtesting: [
      'Không chỉ định đồng thời cả Amylase và Lipase nếu viện đã có Lipase (Lipase đặc hiệu và nhạy hơn hẳn cho viêm tụy cấp).',
      'Không chụp CT bụng ở phụ nữ mang thai khi Siêu âm đã đủ hướng dẫn hoặc có thể thay bằng MRI.',
    ],
    related_lesson_keywords: ['viêm ruột thừa', 'viêm tụy cấp', 'tắc ruột', 'thủng ổ loét', 'chửa ngoài tử cung'],
    references: ['Giáo trình Bệnh học Ngoại khoa – ĐH Y Hà Nội', 'WSES Acute Abdomen Guidelines'],
  },
  {
    id: 'fever_sepsis',
    canonicalTitle: 'Sốt cao / Nghi Nhiễm khuẩn huyết',
    keywords: ['sốt', 'rét run', 'nhiễm khuẩn huyết', 'sepsis', 'nhiễm trùng'],
    red_flags: [
      'Huyết áp tâm thu ≤ 100 mmHg (hoặc MAP < 65), nhịp thở ≥ 22 l/p, lú lẫn (qSOFA ≥ 2 — Nhiễm khuẩn huyết!)',
      'Ban xuất huyết hoại tử hình bản đồ tiến triển nhanh, cổ cứng, sợ ánh sáng (Viêm màng não / Nhiễm khuẩn huyết não mô cầu!)',
      'Bệnh nhân suy giảm miễn dịch / đang hóa trị có Sốt giảm bạch cầu hạt (Neutropenic Fever — kháng sinh IV trong 1 giờ!)',
      'Sốt + Đau dữ dội vùng mô mềm/chi kèm bọng nước xuất huyết, lép bép dưới da (Viêm cân mạc hoại tử)',
      'Da nổi vân tím (Mottling), thời gian đổ đầy mao mạch > 3 giây, thiểu niệu < 0.5 ml/kg/giờ',
    ],
    history_questions: [
      { id: 'h1', question: 'Sốt bao nhiêu ngày, nhiệt độ cao nhất, có cơn rét run lập cập (gợi ý vãng khuẩn huyết)?', clinical_purpose: 'Phân biệt sốt cấp < 7 ngày (virus/vi khuẩn cấp) vs sốt kéo dài; rét run gợi ý nhiễm khuẩn huyết.' },
      { id: 'h2', question: 'Rà soát ổ nhiễm khuẩn từ đầu đến chân: đau đầu/họng, ho đờm, đau bụng/tiêu chảy, tiểu buốt, vết thương da?', clinical_purpose: 'Xác định ổ nhiễm khuẩn tiên phát để chọn đúng phổ kháng sinh & kiểm soát ổ nhiễm.' },
      { id: 'h3', question: 'Tiền sử dịch tễ: vùng có Sốt xuất huyết Dengue, Sốt rét, tiếp xúc gia súc/nước lũ (Leptospira/Whitmore)?', clinical_purpose: 'Đặc thù bệnh truyền nhiễm cực hay gặp tại Việt Nam.' },
      { id: 'h4', question: 'Có đặt sonde tiểu, catheter tĩnh mạch, van tim nhân tạo, hay mới nằm viện/dùng kháng sinh 90 ngày qua?', clinical_purpose: 'Đánh giá nguy cơ vi khuẩn đa kháng bệnh viện (MRSA, Pseudomonas, ESBL) và Viêm nội tâm mạc.' },
      { id: 'h5', question: 'Bệnh nền: ĐTĐ, xơ gan, dùng Corticoid kéo dài, hóa trị ung thư, HIV?', clinical_purpose: 'Nhóm suy giảm miễn dịch diễn tiến sốc nhiễm khuẩn cực nhanh.' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Đánh giá tưới máu ngoại vi: vân tím đầu gối (Mottling), CRT > 3s, chi lạnh, tri giác', clinical_purpose: 'Nhận diện sốc nhiễm khuẩn giai đoạn sớm.' },
      { id: 'e2', maneuver: 'Khám dấu hiệu màng não (cổ cứng, Kernig, Brudzinski) & toàn thân tìm ban xuất huyết/vết loét mò đốt (eschar)', clinical_purpose: 'Không bỏ sót Viêm màng não, Sốt mò (Scrub typhus — hay gặp ở VN!), Dengue.' },
      { id: 'e3', maneuver: 'Khám hô hấp, nghe tim (tiếng thổi mới?), khám bụng (điểm đau/gan lách to), vỗ hông lưng', clinical_purpose: 'Khu trú ổ nhiễm trùng (phổi, nội tâm mạc, đường mật, tiết niệu).' },
      { id: 'e4', maneuver: 'Kiểm tra kỹ chân/vùng tỳ đè/vị trí kim luồn tĩnh mạch (đặc biệt BN ĐTĐ)', clinical_purpose: 'Phát hiện ổ áp xe, viêm mô tế bào, nhiễm khuẩn catheter.' },
    ],
    workup_tier1: [
      { test: 'CTM + CRP / Procalcitonin + Sinh hóa gan thận + Điện giải', purpose: 'Phân biệt nhiễm khuẩn vs virus (Dengue giảm tiểu cầu + cô đặc máu), đánh giá suy tạng (SOFA).', key_finding: 'BC tăng/giảm sâu, tiểu cầu giảm, Bilirubin/Creatinin tăng.' },
      { test: 'Cấy máu 2 bộ (từ 2 vị trí khác nhau) TRƯỚC khi tiêm kháng sinh + Lactat máu', purpose: 'Bắt buộc trong Gói 1 Giờ Sepsis (không trì hoãn kháng sinh > 45 phút vì chờ cấy!).', key_finding: 'Lactat > 2 mmol/L (giảm tưới máu); ≥ 4 mmol/L (nguy cơ tử vong rất cao).' },
      { test: 'Tổng phân tích nước tiểu (+ Cấy nước tiểu nếu có triệu chứng) & X-quang ngực', purpose: 'Sàng lọc 2 ổ nhiễm khuẩn phổ biến nhất: Phổi và Đường tiết niệu.', key_finding: 'Nitrit/BC niệu dương tính; đám mờ phổi.' },
    ],
    workup_tier2: [
      { test: 'Test nhanh NS1 / IgM Dengue (ngày 1–5) hoặc Test Sốt rét / Cúm', purpose: 'Chẩn đoán sớm căn nguyên đặc thù theo mùa dịch tại Việt Nam.', when_to_order: 'Sốt cao đột ngột, đau mỏi người, giảm bạch cầu/tiểu cầu, không rõ ổ nhiễm khuẩn.' },
      { test: 'Chọc dò dịch não tủy (sau CT sọ nếu có chỉ định) hoặc Siêu âm tim', purpose: 'Xác định Viêm màng não mủ hoặc Viêm nội tâm mạc nhiễm khuẩn.', when_to_order: 'Khi có cổ cứng/rối loạn ý thức hoặc sốt kéo dài có tiếng thổi tim/cấy máu (+) tụ cầu.' },
    ],
    avoid_overtesting: [
      'Không chỉ định cấy máu ở BN sốt nhẹ ngoại trú đã rõ viêm đường hô hấp trên do virus hoặc viêm bàng quang đơn thuần.',
      'Không dùng Procalcitonin đơn độc để trì hoãn kháng sinh khi lâm sàng rõ sốc nhiễm khuẩn.',
    ],
    related_lesson_keywords: ['nhiễm khuẩn huyết', 'sốc nhiễm khuẩn', 'sốt xuất huyết', 'viêm màng não', 'kháng sinh'],
    references: ['Surviving Sepsis Campaign 2021–2025', 'Hướng dẫn Chẩn đoán & Điều trị Bộ Y tế VN'],
  },
  {
    id: 'stroke_weakness',
    canonicalTitle: 'Yếu liệt nửa người / Nghi Đột quỵ cấp',
    keywords: ['yếu liệt', 'liệt nửa người', 'đột quỵ', 'méo miệng', 'nói khó', 'tê nửa người', 'tai biến'],
    red_flags: [
      'BẮT BUỘC XÁC ĐỊNH GIỜ KHỞI PHÁT ("Last Known Well") — Cửa sổ vàng Tiêu sợi huyết ≤ 4.5 giờ & Lấy huyết khối cơ học ≤ 6–24 giờ!',
      'Đau đầu dữ dội + nôn vọt + tụt GCS nhanh + đồng tử giãn 1 bên (Xuất huyết não lớn / Thoát vị não)',
      'Bấm đường huyết mao mạch NGAY (Hạ đường huyết giả đột quỵ 100% có thể phục hồi trong 5 phút!)',
      'Rối loạn nuốt / sặc / mất phản xạ bảo vệ đường thở (nguy cơ viêm phổi hít & ngừng thở)',
    ],
    history_questions: [
      { id: 'h1', question: 'Thời điểm chính xác lần cuối thấy BN hoàn toàn bình thường (Last Known Well)?', clinical_purpose: 'Quyết định sống còn có đủ cửa sổ Tiêu sợi huyết (rTPA ≤ 4.5h) / Can thiệp mạch không.' },
      { id: 'h2', question: 'Triệu chứng khởi phát đột ngột tối đa ngay hay tiến triển tăng dần trong vài ngày?', clinical_purpose: 'Đột ngột tối đa (đột quỵ mạch máu); từ từ nhiều ngày (u não, tụ máu dưới màng cứng mạn, áp xe).' },
      { id: 'h3', question: 'Đang dùng thuốc chống đông (Warfarin, Rivaroxaban, Dabigatran...) hay mới phẫu thuật/xuất huyết gần đây?', clinical_purpose: 'Chống chỉ định tuyệt đối của tiêu sợi huyết đường tĩnh mạch!' },
      { id: 'h4', question: 'Có đau đầu dữ dội, co giật, sốt, hay tiền sử chấn thương đầu trong 1 tháng qua?', clinical_purpose: 'Phân biệt xuất huyết não, xuất huyết dưới nhện, động kinh (liệt Todd), tụ máu dưới màng cứng.' },
      { id: 'h5', question: 'Tiền sử THA, Rung nhĩ, ĐTĐ, van tim nhân tạo, đột quỵ cũ?', clinical_purpose: 'Định hướng cơ chế (huyết khối từ tim do rung nhĩ vs xơ vữa mạch lớn/nhỏ).' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Đánh giá nhanh FAST + Thang điểm NIHSS (ý thức, nhìn, thị trường, liệt mặt, cơ lực tay–chân, cảm giác, ngôn ngữ)', clinical_purpose: 'Định lượng mức độ nặng đột quỵ và theo dõi đáp ứng tái tưới máu.' },
      { id: 'e2', maneuver: 'Kiểm tra đồng tử 2 bên, phản xạ ánh sáng, dấu hiệu màng não', clinical_purpose: 'Phát hiện sớm tăng áp lực nội sọ / chèn ép thân não.' },
      { id: 'e3', maneuver: 'Đo sinh hiệu: đặc biệt Huyết áp & Nhịp tim (bắt mạch xem loạn nhịp hoàn toàn?)', clinical_purpose: 'KHÔNG hạ HA quá mạnh ở đột quỵ thiếu máu (< 220/120 hoặc < 185/110 nếu tiêu sợi huyết!).' },
      { id: 'e4', maneuver: 'Test nuốt an toàn tại giường (TRƯỚC KHI cho uống bất kỳ viên thuốc hay ngụm nước nào!)', clinical_purpose: 'Ngăn ngừa viêm phổi hít — nguyên nhân tử vong hàng đầu sau đột quỵ.' },
    ],
    workup_tier1: [
      { test: 'Đường huyết mao mạch TẠI GIƯỜNG NGAY LẬP TỨC', purpose: 'Loại trừ hạ đường huyết giả đột quỵ trước khi đẩy đi chụp CT.', key_finding: 'Glucose < 3.0 mmol/L → Bù Glucose IV ngay!' },
      { test: 'CT Sọ não KHÔNG tiêm thuốc cản quang KHẨN (mục tiêu Door-to-CT ≤ 25 phút!)', purpose: 'Phân biệt NHANH NHẤT Xuất huyết não vs Nhồi máu não để quyết định tiêu sợi huyết.', key_finding: 'Tăng tỷ trọng nhu mô/dưới nhện (xuất huyết) vs bình thường/giảm tỷ trọng sớm (nhồi máu).' },
      { test: 'CTM (Tiểu cầu), Đông máu cơ bản (INR/PT/aPTT), Creatinin, Điện giải, ECG 12 chuyển đạo', purpose: 'Sàng lọc chống chỉ định tiêu sợi huyết (Tiểu cầu < 100 G/L, INR > 1.7) và phát hiện rung nhĩ.', key_finding: 'INR, tiểu cầu, rung nhĩ trên ECG.' },
    ],
    workup_tier2: [
      { test: 'CTA Mạch máu não – cổ (hoặc MRI não DWI/FLAIR)', purpose: 'Tìm tắc động mạch lớn (ICA, M1, thân nền) để lấy huyết khối cơ học (Thrombectomy) hoặc đánh giá đột quỵ thức giấc.', when_to_order: 'Khi NIHSS ≥ 6 trong cửa sổ can thiệp mạch hoặc không rõ giờ khởi phát (Wake-up stroke).' },
    ],
    avoid_overtesting: [
      'Tuyệt đối KHÔNG chờ đầy đủ kết quả sinh hóa/đông máu mới tiêm rTPA nếu BN không dùng chống đông và không có tiền sử rối loạn đông máu (chỉ cần Đường huyết + CT sọ không xuất huyết!).',
    ],
    related_lesson_keywords: ['đột quỵ', 'tai biến mạch máu não', 'rối loạn ý thức', 'tăng huyết áp'],
    references: ['AHA/ASA Acute Ischemic Stroke Guidelines', 'Phác đồ Trung tâm Đột quỵ BV Bạch Mai'],
  },
  {
    id: 'gi_bleed',
    canonicalTitle: 'Xuất huyết tiêu hóa (Nôn ra máu / Phân đen)',
    keywords: ['nôn ra máu', 'phân đen', 'xuất huyết tiêu hóa', 'đi ngoài ra máu', 'xhth'],
    red_flags: [
      'Tụt huyết áp (HATT < 90 mmHg), mạch nhanh > 110–120 l/p, da xanh niêm nhợt, vã mồ hôi, ngất tư thế (Sốc mất máu!)',
      'Nôn ra máu đỏ tươi lượng nhiều liên tục kèm xơ gan/cổ trướng (Nghi vỡ giãn tĩnh mạch thực quản — tử vong rất cao!)',
      'Rối loạn ý thức / lơ mơ (Bệnh não gan khởi phát sau XHTH hoặc sốc mất máu nặng)',
      'Đang dùng thuốc chống đông (Warfarin, DOAC) hoặc kháng tiểu cầu kép',
    ],
    history_questions: [
      { id: 'h1', question: 'Tính chất chất nôn (đỏ tươi, máu cục hay bã cà phê?) và phân (đen sệt như nhựa đường khắm hay đỏ tươi)?', clinical_purpose: 'Phân biệt XHTH cao (trên góc Treitz) vs XHTH thấp; máu đỏ tươi lượng lớn gợi ý chảy máu động mạch/TMTQ.' },
      { id: 'h2', question: 'Ước lượng số lần, số lượng máu mất và có hoa mắt chóng mặt khi đứng dậy không?', clinical_purpose: 'Đánh giá mức độ mất máu & tính thang điểm Glasgow-Blatchford.' },
      { id: 'h3', question: 'Có tiền sử xơ gan, viêm gan B/C, nghiện rượu hoặc từng nội soi thắt tĩnh mạch thực quản không?', clinical_purpose: 'Phân tầng NGAY 2 nhánh điều trị hoàn toàn khác nhau: XHTH do tăng áp cửa (cần Terlipressin/Octreotide + Kháng sinh!) vs Loét dạ dày (PPI liều cao).' },
      { id: 'h4', question: 'Có dùng thuốc giảm đau NSAID, Aspirin, Corticoid, thuốc nam/thuốc khớp không rõ nguồn gốc hay chống đông?', clinical_purpose: 'Nguyên nhân hàng đầu gây loét dạ dày tá tràng chảy máu tại Việt Nam.' },
      { id: 'h5', question: 'Có nôn khan dữ dội nhiều lần trước khi nôn ra máu đỏ tươi không?', clinical_purpose: 'Gợi ý hội chứng rách tâm vị thực quản (Mallory-Weiss).' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Đánh giá huyết động (mạch, HA nằm–ngồi nếu ổn), màu sắc da niêm mạc, CRT', clinical_purpose: 'Quyết định hồi sức 2 đường truyền lớn & truyền hồng cầu khối khẩn.' },
      { id: 'e2', maneuver: 'Tìm dấu hiệu bệnh gan mạn / tăng áp cửa: vàng da, sao mạch, bàn tay son, cổ trướng, tuần hoàn bàng hệ, lách to', clinical_purpose: 'Xác định XHTH do vỡ giãn TMTQ ngay tại giường.' },
      { id: 'e3', maneuver: 'Khám bụng loại trừ co cứng/phản ứng thành bụng & thăm trực tràng (xác nhận phân đen/máu thật)', clinical_purpose: 'Loại trừ thủng tạng phối hợp và xác nhận màu phân trực tiếp (tránh nhầm phân đen do uống sắt/Bismuth!).' },
    ],
    workup_tier1: [
      { test: 'CTM (Hb, Hct, Tiểu cầu) + Nhóm máu ABO/Rh & Dự trù máu chéo NGAY', purpose: 'Đánh giá thiếu máu (lưu ý Hb giai đoạn cấp có thể chưa kịp tụt!) và chuẩn bị truyền máu.', key_finding: 'Hb < 70 g/L (ngưỡng truyền máu chung; < 80 g/L nếu bệnh mạch vành).' },
      { test: 'Đông máu cơ bản (PT/INR, aPTT, Fibrinogen) + Sinh hóa (Ure, Creatinin, Men gan, Albumin, Bilirubin)', purpose: 'Phát hiện rối loạn đông máu, suy gan; tỷ lệ Ure/Creatinin tăng gợi ý XHTH cao.', key_finding: 'Ure tăng cao trong khi Creatinin bình thường; INR kéo dài.' },
      { test: 'ECG 12 chuyển đạo + Lactat máu (nếu mạch nhanh / tụt HA / BN lớn tuổi)', purpose: 'Phát hiện thiếu máu cơ tim thứ phát do mất máu cấp & đánh giá độ nặng sốc.', key_finding: 'ST chênh xuống do thiếu máu cơ tim loại 2; Lactat tăng.' },
    ],
    workup_tier2: [
      { test: 'Nội soi Thực quản – Dạ dày – Tá tràng cấp cứu (trong vòng 12h nếu nghi giãn TMTQ, ≤ 24h nếu loét)', purpose: 'Chẩn đoán xác định điểm chảy máu (phân độ Forrest) và cầm máu trực tiếp (kẹp clip, tiêm cầm máu, thắt vòng cao su).', when_to_order: 'Ngay sau khi hồi sức huyết động tạm ổn định (không soi khi đang sốc tụt HA chưa kiểm soát đường thở!).' },
    ],
    avoid_overtesting: [
      'Không truyền máu quá mức (giữ đích Hb 70–90 g/L, tránh truyền lên > 100 g/L ở BN vỡ giãn TMTQ vì làm tăng áp lực cửa gây chảy máu tái phát!).',
      'Không cần đặt sonde dạ dày rửa nước đá thường quy ở mọi ca XHTH.',
    ],
    related_lesson_keywords: ['xuất huyết tiêu hóa', 'xơ gan', 'loét dạ dày', 'truyền máu'],
    references: ['ACG / ESGE Upper GI Bleeding Guidelines', 'Baveno VII Portal Hypertension Consensus'],
  },
  {
    id: 'headache',
    canonicalTitle: 'Đau đầu cấp tính / Nghi Xuất huyết dưới nhện',
    keywords: ['đau đầu', 'nhức đầu', 'sét đánh', 'xuất huyết dưới nhện', 'viêm màng não'],
    red_flags: [
      'Đau đầu dữ dội đạt đỉnh trong < 1 phút ("như sét đánh", cơn đau đầu tồi tệ nhất đời) → Xuất huyết dưới nhện (SAH)!',
      'Kèm sốt, cổ cứng, sợ ánh sáng, ban xuất huyết hoặc rối loạn ý thức (Viêm màng não / Viêm não)',
      'Kèm yếu liệt khu trú, nhìn đôi, sụp mi giãn đồng tử (vỡ phình ĐM thông sau), phù gai thị',
      'Khởi phát mới ở người > 50 tuổi kèm đau hàm khi nhai, giảm thị lực (Viêm động mạch thái dương!) hoặc BN ung thư/HIV/mang thai (Tiền sản giật / Huyết khối xoang TM não)',
    ],
    history_questions: [
      { id: 'h1', question: 'Tốc độ đạt đỉnh của cơn đau: bùng phát trong vài giây hay tăng dần nhiều giờ?', clinical_purpose: 'Đạt đỉnh trong < 1 phút là cờ đỏ số 1 của Xuất huyết dưới nhện (SAH).' },
      { id: 'h2', question: 'Vị trí, tính chất đau (giật theo mạch đập 1 bên, bó chặt quanh đầu hay đau sau gáy)?', clinical_purpose: 'Phân biệt Migraine, đau đầu căng thẳng, đau đầu cụm vs nguyên nhân thứ phát nguy hiểm.' },
      { id: 'h3', question: 'Có sốt, nôn vọt, nhìn mờ/nhìn đôi, tê yếu chi hay co giật kèm theo không?', clinical_purpose: 'Tìm dấu hiệu tăng áp lực nội sọ, nhiễm trùng TKTW, tổn thương khu trú.' },
      { id: 'h4', question: 'Có chấn thương đầu gần đây, đang mang thai/sau sinh, dùng thuốc tránh thai hay thuốc chống đông?', clinical_purpose: 'Tụ máu dưới màng cứng, tiền sản giật, huyết khối xoang tĩnh mạch não (CVST).' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Đo Huyết áp, nhiệt độ & đánh giá GCS + dấu thần kinh khu trú', clinical_purpose: 'Loại trừ cơn THA cấp cứu, sốt nhiễm trùng, đột quỵ.' },
      { id: 'e2', maneuver: 'Khám dấu hiệu màng não (cổ cứng, Kernig, Brudzinski) & dây TK sọ (đặc biệt dây III, VI)', clinical_purpose: 'Phát hiện SAH, viêm màng não, phình mạch chèn ép dây III.' },
      { id: 'e3', maneuver: 'Soi đáy mắt (tìm phù gai thị) & sờ động mạch thái dương 2 bên (nếu > 50 tuổi)', clinical_purpose: 'Tăng áp lực nội sọ / Viêm động mạch tế bào khổng lồ.' },
    ],
    workup_tier1: [
      { test: 'CT Sọ não KHÔNG tiêm thuốc cản quang cấp cứu (nếu có bất kỳ Cờ Đỏ SNOOP4 nào!)', purpose: 'Độ nhạy > 98% phát hiện xuất huyết dưới nhện trong 6 giờ đầu, phát hiện khối choán chỗ/xuất huyết não.', key_finding: 'Tăng tỷ trọng trong các bể đáy / rãnh cuộn não.' },
      { test: 'CTM, CRP, Sinh hóa, Đông máu (+ Tổng phân tích nước tiểu nếu BN mang thai > 20 tuần!)', purpose: 'Đánh giá nhiễm trùng, tiền sản giật (protein niệu), chuẩn bị chọc dịch não tủy.', key_finding: 'BC tăng, tiểu cầu giảm, protein niệu (tiền sản giật).' },
    ],
    workup_tier2: [
      { test: 'Chọc dò dịch não tủy (LP) — tìm hồng cầu không giảm qua 3 ống / sắc tố vàng (Xanthochromia) hoặc tế bào–đường–đạm', purpose: 'Loại trừ SAH khi CT âm tính sau > 6h, hoặc chẩn đoán xác định Viêm màng não.', when_to_order: 'Khi nghi SAH nhưng CT > 6h âm tính, hoặc nghi Viêm màng não (sau loại trừ khối choán chỗ).' },
      { test: 'CTA / MRA mạch não hoặc MRV xoang tĩnh mạch', purpose: 'Tìm túi phình động mạch não hoặc huyết khối xoang tĩnh mạch não.', when_to_order: 'Khi CT có SAH hoặc nghi huyết khối tĩnh mạch não ở phụ nữ trẻ/sau sinh.' },
    ],
    avoid_overtesting: [
      'Không chụp CT/MRI sọ não thường quy cho đau đầu Migraine hoặc đau đầu căng thẳng điển hình kéo dài nhiều năm, khám thần kinh hoàn toàn bình thường và không có Cờ Đỏ SNOOP4.',
    ],
    related_lesson_keywords: ['đau đầu', 'viêm màng não', 'đột quỵ', 'chấn thương sọ não'],
    references: ['AHA/ASA Subarachnoid Hemorrhage Guidelines', 'Tiêu chuẩn SNOOP4 Red Flags'],
  },
  {
    id: 'seizure',
    canonicalTitle: 'Co giật / Sốt cao co giật',
    keywords: ['co giật', 'động kinh', 'sốt co giật', 'cơn giật'],
    red_flags: [
      'Cơn co giật kéo dài > 5 phút hoặc nhiều cơn liên tiếp không hồi phục ý thức giữa các cơn (Trạng thái động kinh — cắt cơn ngay!)',
      'Hạ đường huyết nặng, hạ Natri máu nặng (< 120 mmol/L), hoặc sốt + cổ cứng / thóp phồng (Viêm màng não)',
      'Bệnh nhân mang thai > 20 tuần hoặc sau sinh co giật → SẢN GIẬT (Eclampsia — dùng MgSO₄ ngay!)',
      'Suy hô hấp, tím tái, chấn thương đầu kèm theo sau ngã',
    ],
    history_questions: [
      { id: 'h1', question: 'Mô tả cơn giật: toàn thể hay cục bộ 1 tay/mặt, kéo dài bao lâu, có cắn lưỡi/tiểu dầm/lơ mơ sau cơn?', clinical_purpose: 'Phân biệt co giật thực sự vs ngất (syncope) hay cơn giả động kinh; ở trẻ em phân biệt sốt co giật đơn thuần vs phức tạp.' },
      { id: 'h2', question: 'Có sốt, đau đầu, nôn, bỏ ăn hay nhiễm trùng tai–mũi–họng/hô hấp trước cơn không?', clinical_purpose: 'Phân biệt sốt cao co giật lành tính (trẻ 6 tháng–5 tuổi) vs Viêm màng não/Viêm não.' },
      { id: 'h3', question: 'Tiền sử động kinh (có quên uống thuốc?), nghiện rượu (hội chứng cai?), chấn thương đầu, ĐTĐ hay mang thai?', clinical_purpose: 'Tìm nguyên nhân kích phát có thể đảo ngược ngay.' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Đánh giá ABC (đường thở, nhịp thở, SpO₂, mạch, HA, nhiệt độ) & bấm Đường huyết mao mạch NGAY', clinical_purpose: 'Ổn định sống còn & loại trừ hạ đường huyết ngay giây đầu.' },
      { id: 'e2', maneuver: 'Khám thần kinh sau cơn: đồng tử, dấu màng não (cổ cứng, thóp phồng ở trẻ nhỏ), liệt khu trú (liệt Todd?)', clinical_purpose: 'Loại trừ viêm màng não & tổn thương cấu trúc não.' },
      { id: 'e3', maneuver: 'Khám tìm ổ nhiễm trùng (họng, tai giữa, phổi, ban da) & dấu chấn thương đầu/cột sống', clinical_purpose: 'Xác định nguyên nhân gây sốt hoặc biến chứng chấn thương do ngã.' },
    ],
    workup_tier1: [
      { test: 'Đường huyết mao mạch TẠI GIƯỜNG + Điện giải đồ (Na⁺, K⁺, Ca²⁺, Mg²⁺)', purpose: 'Phát hiện nguyên nhân chuyển hóa gây co giật đảo ngược được ngay (hạ đường, hạ Na⁺, hạ Ca²⁺).', key_finding: 'Glucose < 3.0, Na⁺ < 120, Ca²⁺ ion hóa giảm.' },
      { test: 'CTM, CRP (nếu có sốt) + Test thai / Protein niệu (nếu nữ tuổi sinh đẻ!)', purpose: 'Sàng lọc nhiễm trùng nặng và Sản giật.', key_finding: 'Bạch cầu/CRP tăng cao; Protein niệu + THA (sản giật).' },
    ],
    workup_tier2: [
      { test: 'CT Sọ não cấp cứu', purpose: 'Loại trừ xuất huyết não, u não, chấn thương sọ não.', when_to_order: 'Co giật lần đầu ở người lớn, co giật cục bộ, có dấu thần kinh khu trú, chấn thương đầu hoặc không tỉnh sau cơn.' },
      { test: 'Chọc dò dịch não tủy (LP) / Điện não đồ (EEG)', purpose: 'Loại trừ Viêm màng não (LP) hoặc đánh giá động kinh (EEG).', when_to_order: 'Khi sốt + dấu màng não/lơ mơ kéo dài, hoặc trẻ < 12 tháng sốt co giật chưa tiêm đủ vắc xin Hib/Phế cầu.' },
    ],
    avoid_overtesting: [
      'Không chụp CT sọ não hay làm EEG thường quy cho trẻ 6 tháng – 5 tuổi bị Sốt cao co giật đơn thuần điển hình (toàn thể, < 15 phút, 1 cơn/24h, sau cơn trẻ tỉnh táo hoàn toàn và không dấu màng não).',
    ],
    related_lesson_keywords: ['co giật', 'động kinh', 'viêm màng não', 'tiền sản giật'],
    references: ['AAP Febrile Seizures Guideline', 'AES Status Epilepticus Guideline', 'Giáo trình Nhi khoa ĐHYHN'],
  },
  {
    id: 'syncope_dizziness',
    canonicalTitle: 'Ngất / Chóng mặt cấp',
    keywords: ['ngất', 'xỉu', 'chóng mặt', 'hoa mắt', 'choáng váng', 'mất ý thức thoáng qua'],
    red_flags: [
      'Ngất KHI ĐANG GẮNG SỨC hoặc đang nằm, không có triệu chứng báo trước, kèm đau ngực/hồi hộp (Ngất do tim — nguy cơ đột tử!)',
      'Tiền sử gia đình có người đột tử trẻ tuổi (< 40t), suy tim nặng, hoặc ECG có QT kéo dài / Brugada / Block AV độ cao',
      'Chóng mặt kèm dấu hiệu "5D" thần kinh trung ương: nhìn Đôi (Diplopia), nói khó (Dysarthria), nuốt khó (Dysphagia), thất điều đi không vững (Ataxia), yếu/tê mặt–chi → Đột quỵ hố sau (tiểu não/thân não)!',
      'Tụt huyết áp tư thế nặng + da niêm nhợt (mất máu ẩn — XHTH / chửa ngoài tử cung vỡ)',
    ],
    history_questions: [
      { id: 'h1', question: 'Cảm giác thực sự là gì: quay cuồng như đi thuyền (Vertigo), tối sầm sắp ngất (Presyncope), hay mất thăng bằng?', clinical_purpose: 'Phân định đúng 3 nhóm bệnh hoàn toàn khác nhau ngay từ phút đầu.' },
      { id: 'h2', question: 'Hoàn cảnh xuất hiện: đứng lâu/đau/nóng (phản xạ phế vị), đứng dậy đột ngột (tụt HA tư thế), hay đang gắng sức?', clinical_purpose: 'Ngất khi gắng sức là cờ đỏ số 1 của hẹp van ĐMC nặng / bệnh cơ tim phì đại / loạn nhịp thất.' },
      { id: 'h3', question: 'Có thay đổi khi xoay đầu trên giường (BPPV), kèm ù tai/giảm thính lực hay đau đầu/yếu chi không?', clinical_purpose: 'Phân biệt chóng mặt ngoại biên lành tính (BPPV, viêm TK tiền đình) vs đột quỵ hố sau.' },
      { id: 'h4', question: 'Thuốc đang dùng: hạ áp, lợi tiểu, thuốc kéo dài QT (kháng sinh Macrolid/Quinolon, chống loạn nhịp)?', clinical_purpose: 'Tụt HA tư thế do thuốc hoặc xoắn đỉnh do thuốc.' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Đo Huyết áp tư thế (nằm → đứng sau 1–3 phút) & bắt mạch đếm nhịp tim', clinical_purpose: 'Hạ HATT ≥ 20 hoặc HATTr ≥ 10 mmHg khi đứng = Hạ HA tư thế.' },
      { id: 'e2', maneuver: 'Nghe tim kỹ (tìm tiếng thổi tâm thu ở ổ van ĐMC lan lên cổ!) & khám da niêm', clinical_purpose: 'Không bỏ sót hẹp van ĐMC khít và thiếu máu cấp.' },
      { id: 'e3', maneuver: 'Nếu chóng mặt liên tục: làm nghiệm pháp HINTS (Head Impulse, Nystagmus, Test of Skew) & khám dáng đi/tiểu não', clinical_purpose: 'HINTS nhạy hơn cả MRI sớm trong phân biệt đột quỵ hố sau vs viêm TK tiền đình ngoại biên!' },
    ],
    workup_tier1: [
      { test: 'ECG 12 chuyển đạo (BẮT BUỘC cho mọi ca Ngất!)', purpose: 'Phát hiện loạn nhịp chậm/nhanh, block AV, hội chứng Brugada, WPW, QTc kéo dài, NMCT.', key_finding: 'QTc > 500ms, block AV độ II–III, Brugada type 1, sóng Delta.' },
      { test: 'Đường huyết mao mạch + CTM (Hb) + Điện giải đồ (K⁺, Mg²⁺, Na⁺) + Test thai (nữ)', purpose: 'Loại trừ hạ đường huyết, thiếu máu mất máu, rối loạn điện giải gây loạn nhịp, chửa ngoài tử cung.', key_finding: 'Hb giảm, K⁺/Mg²⁺ thấp, Beta-hCG (+).' },
    ],
    workup_tier2: [
      { test: 'MRI Não (ưu tiên hơn CT sọ khi nghi đột quỵ hố sau!)', purpose: 'CT sọ rất dễ bỏ sót nhồi máu tiểu não/thân não; MRI DWI phát hiện rõ.', when_to_order: 'Khi chóng mặt kèm yếu tố nguy cơ mạch máu, HINTS trung ương hoặc đi không vững.' },
      { test: 'Siêu âm tim / Holter ECG 24–48 giờ', purpose: 'Tìm bệnh tim cấu trúc & cơn loạn nhịp kịch phát.', when_to_order: 'Ngất nghi do tim hoặc ECG bất thường.' },
    ],
    avoid_overtesting: [
      'Không chụp CT sọ não thường quy ở BN ngất phản xạ phế vị (vasovagal) điển hình không chấn thương đầu và khám thần kinh bình thường.',
    ],
    related_lesson_keywords: ['rối loạn nhịp', 'hẹp van động mạch chủ', 'đột quỵ', 'tiền đình'],
    references: ['ESC Syncope Guidelines', 'HINTS Exam Protocol — UpToDate'],
  },
  {
    id: 'edema_oliguria',
    canonicalTitle: 'Phù toàn thân / Tiểu ít (Hội chứng thận – tim – gan)',
    keywords: ['phù', 'tiểu ít', 'vô niệu', 'phù chân', 'phù mặt', 'thận hư', 'suy thận'],
    red_flags: [
      'Phù kèm khó thở dữ dội, ran ẩm 2 phổi, SpO₂ < 92% (Quá tải dịch / Phù phổi cấp!)',
      'Vô niệu (< 100 ml/24h) hoặc thiểu niệu (< 400 ml/24h) kèm tăng Kali máu / toan chuyển hóa nặng (Chỉ định lọc máu cấp cứu AEIOU!)',
      'Phù sưng nóng đỏ đau MỘT BÊN chân (Huyết khối tĩnh mạch sâu DVT — nguy cơ thuyên tắc phổi!)',
      'Phụ nữ mang thai > 20 tuần phù tăng nhanh + THA + đau đầu/nhìn mờ (Tiền sản giật nặng!)',
    ],
    history_questions: [
      { id: 'h1', question: 'Phù đối xứng 2 bên hay lệch 1 bên? Khởi phát ở mi mắt sáng sớm hay ở 2 cổ chân chiều tối?', clinical_purpose: 'Mi mắt sáng sớm (thận); 2 chân chiều tối + khó thở nằm (tim); bụng to cổ trướng trước (gan); lệch 1 bên (DVT/viêm mô tế bào).' },
      { id: 'h2', question: 'Nước tiểu thế nào: ít đi, nhiều bọt lâu tan (protein niệu), màu đỏ/xá xị (đái máu)?', clinical_purpose: 'Hội chứng thận hư (tiểu nhiều bọt) vs Viêm cầu thận cấp (tiểu đỏ/xá xị + THA).' },
      { id: 'h3', question: 'Tiền sử bệnh tim, gan (viêm gan B/C, rượu), thận, ĐTĐ, hay mới dùng thuốc NSAID/cản quang/thuốc nam?', clinical_purpose: 'Phân tầng nguyên nhân trước thận – tại thận – sau thận và độc tính thuốc.' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Ấn phù mắt cá/mặt trước xương chày (phù trắng mềm ấn lõm?), đo cân nặng & bilan dịch vào–ra', clinical_purpose: 'Đánh giá mức độ ứ dịch và đáp ứng lợi tiểu.' },
      { id: 'e2', maneuver: 'Khám tĩnh mạch cổ nổi (JVP), nghe phổi tìm ran ẩm, khám bụng tìm cổ trướng/cầu bàng quang', clinical_purpose: 'Loại trừ phù phổi cấp & bí tiểu tắc nghẽn sau thận (cầu bàng quang!).' },
    ],
    workup_tier1: [
      { test: 'Sinh hóa (Creatinin/eGFR, Ure, Điện giải Na⁺/K⁺, Albumin, Men gan) + Tổng phân tích nước tiểu', purpose: 'Chẩn đoán ngay AKI/CKD, tăng K⁺ máu, giảm Albumin máu, protein/hồng cầu niệu.', key_finding: 'K⁺ ≥ 6.0 (cấp cứu!), Albumin < 30 g/L + Protein niệu (+++).' },
      { test: 'Siêu âm ổ bụng – hệ tiết niệu (xem kích thước thận, ứ nước, dịch cổ trướng) + ECG nếu K⁺ tăng', purpose: 'Loại trừ tắc nghẽn đường tiểu (thận ứ nước) & đánh giá gan xơ.', key_finding: 'Thận ứ nước 2 bên / cầu bàng quang → đặt sonde tiểu ngay!' },
    ],
    workup_tier2: [
      { test: 'Tỷ lệ Protein/Creatinin niệu (uPCR) hoặc Đạm niệu 24h · NT-proBNP · Siêu âm Doppler TM chi dưới', purpose: 'Định lượng hội chứng thận hư (> 3.5g/24h), suy tim hay DVT.', when_to_order: 'Theo định hướng nguyên nhân sau Tầng 1.' },
    ],
    avoid_overtesting: [
      'Không chỉ định chụp CT có cản quang cho BN đang phù/suy thận cấp chưa rõ eGFR khi siêu âm đã đánh giá được tắc nghẽn.',
    ],
    related_lesson_keywords: ['hội chứng thận hư', 'tổn thương thận cấp', 'bệnh thận mạn', 'suy tim', 'xơ gan'],
    references: ['KDIGO AKI & Glomerular Diseases Guidelines', 'Giáo trình Nội khoa ĐHYHN'],
  },
  {
    id: 'jaundice',
    canonicalTitle: 'Vàng da, vàng mắt',
    keywords: ['vàng da', 'vàng mắt', 'tắc mật', 'viêm đường mật', 'viêm gan'],
    red_flags: [
      'Vàng da + Sốt cao rét run + Đau hạ sườn phải + Tụt HA / Lú lẫn (Ngũ chứng Reynolds — Viêm đường mật cấp nặng cần dẫn lưu mật khẩn!)',
      'Vàng da cấp kèm lơ mơ/ngủ gà, run vỗ cánh + INR ≥ 1.5 (Suy gan cấp — Acute Liver Failure!)',
      'Vàng da tiến triển không đau ở BN > 55t kèm sụt cân, túi mật to căng (Dấu hiệu Courvoisier — nghi U đầu tụy / U đường mật!)',
    ],
    history_questions: [
      { id: 'h1', question: 'Có đau hạ sườn phải, sốt rét run, ngứa da, phân bạc màu, nước tiểu sẫm màu như nước vối?', clinical_purpose: 'Phân biệt vàng da tắc mật sau gan (phân bạc màu, ngứa) vs tổn thương tế bào gan vs tan máu.' },
      { id: 'h2', question: 'Tiền sử rượu bia, viêm gan B/C, truyền máu, hoặc uống Paracetamol liều cao/thuốc lao/thuốc nam?', clinical_purpose: 'Xác định nguyên nhân viêm gan cấp do thuốc (DILI), rượu hay virus.' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Đánh giá tri giác & dấu run vỗ cánh (Asterixis) — tìm bệnh não gan', clinical_purpose: 'Dấu hiệu quyết định chẩn đoán Suy gan cấp đe dọa tính mạng.' },
      { id: 'e2', maneuver: 'Khám bụng: điểm Murphy, gan to/cứng, túi mật to, lách to, cổ trướng, sao mạch', clinical_purpose: 'Phân biệt xơ gan mất bù, tắc mật do sỏi vs u đầu tụy.' },
    ],
    workup_tier1: [
      { test: 'Bilirubin toàn phần & trực tiếp, AST/ALT, ALP, GGT, Albumin, PT/INR, CTM', purpose: 'Phân biệt ngay 3 nhóm: Trước gan (Bili gián tiếp + thiếu máu), Tại gan (AST/ALT tăng vọt), Sau gan (Bili trực tiếp + ALP/GGT tăng mạnh).', key_finding: 'INR ≥ 1.5 (suy chức năng tổng hợp gan nặng!).' },
      { test: 'Siêu âm gan mật tụy (ĐẦU TAY cho mọi ca vàng da tắc mật!)', purpose: 'Xem giãn đường mật trong/ngoài gan, sỏi OMC, khối u đầu tụy, cấu trúc gan xơ.', key_finding: 'Ống mật chủ giãn > 8mm, sỏi kẹt.' },
    ],
    workup_tier2: [
      { test: 'HBsAg, Anti-HCV, Anti-HAV IgM (nếu men gan tăng cao) · MRCP / CT bụng cản quang (nếu giãn đường mật)', purpose: 'Chẩn đoán căn nguyên virus hoặc xác định vị trí tắc mật chuẩn bị ERCP.', when_to_order: 'Tùy theo kết quả bộ gan mật & siêu âm Tầng 1.' },
    ],
    avoid_overtesting: [
      'Không chụp CT bụng ngay trước khi làm Siêu âm gan mật (Siêu âm nhạy rất cao với sỏi túi mật & giãn đường mật, không nhiễm xạ).',
    ],
    related_lesson_keywords: ['xơ gan', 'viêm gan', 'sỏi mật', 'hóa sinh gan mật'],
    references: ['Tokyo Guidelines (TG18) Acute Cholangitis', 'EASL / AASLD Clinical Practice Guidelines'],
  },
  {
    id: 'hemoptysis',
    canonicalTitle: 'Ho ra máu',
    keywords: ['ho ra máu', 'khạc ra máu', 'ho máu'],
    red_flags: [
      'Ho ra máu SÉT ĐÁNH / LƯỢNG NHIỀU (> 100–200 ml/lần hoặc > 500 ml/24h) hoặc kèm suy hô hấp, tụt HA → Nguy cơ chết ngạt do ngập máu đường thở!',
      'ĐẶT NGAY BN NẰM NGHIÊNG VỀ BÊN PHỔI TỔN THƯƠNG (nếu biết bên) để bảo vệ phổi lành khỏi sặc máu!',
    ],
    history_questions: [
      { id: 'h1', question: 'Xác nhận đúng là HO ra máu (đỏ tươi, có bọt khí, lẫn đờm) hay NÔN ra máu / chảy máu mũi–họng?', clinical_purpose: 'Tránh nhầm lẫn nghiêm trọng với xuất huyết tiêu hóa cao hoặc chảy máu mũi sau.' },
      { id: 'h2', question: 'Ước lượng lượng máu & tiền sử Lao phổi, giãn phế quản, hút thuốc lá lâu năm (ung thư phổi), hẹp van 2 lá?', clinical_purpose: '4 nguyên nhân kinh điển nhất gây ho ra máu tại Việt Nam.' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Đánh giá đường thở, SpO₂, huyết động, nghe phổi xác định bên tổn thương & soi kiểm tra mũi họng', clinical_purpose: 'Xử trí bảo vệ phổi lành & loại trừ chảy máu vùng tai mũi họng.' },
    ],
    workup_tier1: [
      { test: 'X-quang ngực thẳng + CTM (Hb, Tiểu cầu) + Đông máu (INR/aPTT) + Nhóm máu', purpose: 'Định vị tổn thương phổi (hang lao, khối u, thâm nhiễm) & kiểm tra rối loạn đông máu.', key_finding: 'Hang đỉnh phổi (lao), khối u, giảm tiểu cầu/INR kéo dài.' },
    ],
    workup_tier2: [
      { test: 'CT Ngực có thuốc cản quang (CTA động mạch phế quản) & Xét nghiệm đờm AFB / GeneXpert MTB', purpose: 'Lập bản đồ gây tắc động mạch phế quản (BAE) cầm máu và chẩn đoán lao phổi/ung thư phổi.', when_to_order: 'Ho máu lượng trung bình–nhiều, tái diễn hoặc BN > 40t hút thuốc lá.' },
    ],
    avoid_overtesting: [
      'Không trì hoãn bảo vệ đường thở / nút mạch phế quản ở ca ho máu nặng để chờ nội soi phế quản thường quy.',
    ],
    related_lesson_keywords: ['lao phổi', 'ung thư phổi', 'giãn phế quản', 'ho ra máu'],
    references: ['Phác đồ Bệnh viện Phổi Trung ương', 'ERS Hemoptysis Management'],
  },
  {
    id: 'urinary_flank',
    canonicalTitle: 'Đau hông lưng / Tiểu buốt / Tiểu máu',
    keywords: ['tiểu buốt', 'tiểu rắt', 'tiểu máu', 'đau hông lưng', 'quặn thận', 'sỏi thận', 'nhiễm trùng tiểu'],
    red_flags: [
      'Sỏi niệu quản gây tắc nghẽn KÈM SỐT CAO RÉT RUN → CẤP CỨU TIẾT NIỆU (Sỏi kẹt nhiễm trùng gây sốc nhiễm khuẩn — phải dẫn lưu bể thận/đặt JJ khẩn!)',
      'Đau hông lưng dữ dội ở BN > 60t hút thuốc + tụt HA (Coi chừng VỠ PHÌNH ĐMC BỤNG giả cơn đau quặn thận!)',
      'Bí tiểu cấp đau tức hạ vị + cầu bàng quang căng to (hoặc kèm tê vùng yên ngựa → Hội chứng chùm đuôi ngựa!)',
    ],
    history_questions: [
      { id: 'h1', question: 'Đau quặn từng cơn dữ dội vùng thắt lưng lan xuống bẹn/sinh dục, có sốt rét run hay nôn không?', clinical_purpose: 'Phân biệt cơn đau quặn thận đơn thuần vs Viêm bể thận cấp tắc nghẽn (cấp cứu!).' },
      { id: 'h2', question: 'Tiểu buốt, tiểu rắt, tiểu máu toàn bãi hay đầu/cuối bãi? Có cục máu đông?', clinical_purpose: 'Tiểu máu không đau ở người > 50t hút thuốc phải tầm soát U bàng quang/thận!' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Vỗ hông lưng (dấu chạm thận/rung thận), ấn điểm niệu quản, khám cầu bàng quang & đo nhiệt độ', clinical_purpose: 'Phân biệt nhiễm khuẩn tiết niệu trên (viêm bể thận) vs dưới (viêm bàng quang).' },
    ],
    workup_tier1: [
      { test: 'Tổng phân tích nước tiểu (BC, Nitrit, HC) + Siêu âm hệ tiết niệu', purpose: 'Xác nhận nhiễm khuẩn tiết niệu, hồng cầu niệu, thận ứ nước và sỏi cản quang/không cản quang.', key_finding: 'Thận ứ nước + sốt = Hội chẩn Ngoại tiết niệu dẫn lưu ngay!' },
      { test: 'Creatinin máu + CTM/CRP (nếu sốt, đau nhiều, lớn tuổi hoặc 1 thận duy nhất)', purpose: 'Phát hiện AKI sau thận và đánh giá mức độ nhiễm trùng.', key_finding: 'Creatinin tăng, BC tăng cao.' },
    ],
    workup_tier2: [
      { test: 'CT Hệ tiết niệu không tiêm thuốc cản quang (liều thấp) · Cấy nước tiểu làm kháng sinh đồ', purpose: 'Tiêu chuẩn vàng xác định kích thước/vị trí sỏi; Cấy nước tiểu bắt buộc ở viêm bể thận cấp / NKTN phức tạp.', when_to_order: 'Khi đau không rõ nguyên nhân, nghi sỏi kẹt cần can thiệp hoặc viêm bể thận cấp.' },
    ],
    avoid_overtesting: [
      'Không cần cấy nước tiểu hay siêu âm thường quy ở phụ nữ trẻ khỏe mạnh bị viêm bàng quang cấp không biến chứng (chỉ tiểu buốt rắt, không sốt, không đau lưng).',
    ],
    related_lesson_keywords: ['nhiễm khuẩn tiết niệu', 'sỏi tiết niệu', 'tổn thương thận cấp'],
    references: ['EAU Urolithiasis & Urological Infections Guidelines', 'IDSA UTI Guidelines'],
  },
  {
    id: 'acute_joint',
    canonicalTitle: 'Sưng nóng đỏ đau khớp cấp (Đơn khớp / Đa khớp)',
    keywords: ['đau khớp', 'sưng khớp', 'gout', 'gút', 'viêm khớp', 'tràn dịch khớp'],
    red_flags: [
      'VIÊM ĐƠN KHỚP CẤP KÈM SỐT / HẠN CHẾ VẬN ĐỘNG NẶNG → BẮT BUỘC CHỌC DỊCH KHỚP LOẠI TRỪ VIÊM KHỚP NHIỄM KHUẨN (Septic Arthritis — phá hủy sụn khớp trong 24–48h!)',
      'Đau khớp háng/gối cấp không tỳ nén được ở trẻ em kèm sốt (Viêm khớp nhiễm khuẩn / Viêm tủy xương cấp)',
    ],
    history_questions: [
      { id: 'h1', question: 'Đau 1 khớp (đơn khớp) hay nhiều khớp đối xứng? Khởi phát đột ngột ban đêm (ngón chân cái)?', clinical_purpose: 'Đơn khớp cấp ban đêm (Gout cấp / Nhiễm khuẩn khớp); đa khớp đối xứng > 6 tuần (Viêm khớp dạng thấp).' },
      { id: 'h2', question: 'Có sốt, vết thương gần khớp, mới tiêm khớp, hay có tiền sử Gout / ăn tiệc rượu bia hải sản?', clinical_purpose: 'Phân biệt viêm khớp nhiễm khuẩn (tiêm khớp không vô khuẩn!) vs cơn Gout cấp.' },
    ],
    exam_items: [
      { id: 'e1', maneuver: 'Khám sưng nóng đỏ, dấu hiệu bập bềnh xương bánh chè (tràn dịch khớp), biên độ vận động chủ động & thụ động', clinical_purpose: 'Đau dữ dội ngay cả khi cử động thụ động nhẹ gợi ý mạnh Viêm khớp nhiễm khuẩn!' },
    ],
    workup_tier1: [
      { test: 'Chọc hút dịch khớp (BẮT BUỘC ở viêm đơn khớp cấp có tràn dịch!): Đếm tế bào, Nhuộm Gram, Cấy, Soi tinh thể', purpose: 'Tiêu chuẩn vàng phân biệt Viêm khớp nhiễm khuẩn (BC > 50.000/mm³) vs Gout (tinh thể Urát hình kim lưỡng chiết âm).', key_finding: 'Lưu ý: Có tinh thể Gout VẪN có thể đồng nhiễm vi khuẩn — luôn nhuộm Gram & cấy!' },
      { test: 'CTM, CRP, Acid Uric máu, Creatinin (trước khi chọn NSAID hay Colchicin!)', purpose: 'Đánh giá viêm & chức năng thận (Acid Uric máu có thể BÌNH THƯỜNG ngay trong cơn Gout cấp!).', key_finding: 'eGFR < 30 → Chống chỉ định NSAID & thận trọng tối đa Colchicin!' },
    ],
    workup_tier2: [
      { test: 'Siêu âm khớp / X-quang khớp (và RF / Anti-CCP nếu viêm đa khớp mạn tính)', purpose: 'Phát hiện tràn dịch khớp sâu (khớp háng), dấu đường đôi (Gout), bào mòn xương.', when_to_order: 'Khi nghi gãy xương/viêm tủy hoặc viêm đa khớp kéo dài.' },
    ],
    avoid_overtesting: [
      'Không dựa vào Acid Uric máu bình thường để loại trừ cơn Gout cấp (tới 30–40% cơn Gout cấp có Acid Uric máu không tăng!).',
    ],
    related_lesson_keywords: ['gout', 'viêm khớp', 'thoái hóa khớp', 'lupus'],
    references: ['ACR / EULAR Gout & Septic Arthritis Guidelines', 'Giáo trình Cơ Xương Khớp BV Bạch Mai'],
  },
];

/**
 * Matches a Vietnamese chief complaint string against our 0ms offline clinical protocols.
 * Returns null if no strong match (triggers ultra-fast AI workup fallback).
 */
export function matchInstantWorkupTemplate(rawComplaint: string): InstantWorkupTemplate | null {
  const lower = rawComplaint.toLowerCase().trim();
  if (!lower) return null;

  let best: { tpl: InstantWorkupTemplate; score: number } | null = null;
  for (const tpl of INSTANT_WORKUP_TEMPLATES) {
    let score = 0;
    for (const kw of tpl.keywords) {
      if (lower.includes(kw)) {
        score += kw.length >= 6 ? 4 : 2;
      }
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { tpl, score };
    }
  }
  return best ? best.tpl : null;
}
