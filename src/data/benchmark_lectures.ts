/**
 * 3 Bài giảng chuẩn mẫu theo phong cách Clinical Reasoning-Based Teaching (Global Master Prompt v3.0):
 * - STT 001 (M01.01): Xương khớp chi trên — Nhóm Kiến thức cơ sở gắn lâm sàng
 * - STT 196 (M03.09): Suy tim mạn tính — Nhóm Bệnh lý Nội khoa phức tạp (Bảng thuốc 9 cột + Mermaid + Ca 9 bước)
 * - STT 085 (M11.01): Nhiễm khuẩn huyết và sốc nhiễm khuẩn — Nhóm Cấp cứu – Hồi sức (Hour-1 Bundle Mermaid + Bảng thuốc 9 cột + Ca 9 bước)
 */

export const BENCHMARK_LECTURES_BY_STT: Record<string, string> = {
  '001': `# Xương khớp chi trên

## PHẦN 1. ĐỊNH VỊ BÀI HỌC VÀ LIÊN KẾT CHƯƠNG TRÌNH

- **STT chính thức:** 001
- **Mã bài chính thức:** \`M01.01\`
- **Tên bài:** Xương khớp chi trên
- **Module chính:** \`M01\` – Cơ sở Y học, Dự phòng & Kỹ năng Lâm sàng
- **Vị trí trong chương trình đào tạo:** Đây là bài mở đầu của toàn bộ hệ thống giải phẫu ứng dụng cơ xương khớp, đặt nền móng trực tiếp cho cụm chấn thương chỉnh hình và thần kinh – mạch máu ngoại biên.
- **Các bài liên kết chéo trong chương trình 321 bài:**
  - Cùng Module \`M01\`: STT 003 (\`M01.03\` – Cơ chi trên), STT 005 (\`M01.05\` – Mạch máu chi trên), STT 007 (\`M01.07\` – Thần kinh chi trên), STT 033 (\`M01.33\` – Sinh lý xương, quá trình liền xương và sinh lý cơ).
  - Liên kết lâm sàng Ngoại – Chấn thương (\`M18\` & \`M16\`): STT 217 (\`M18.09\` – Gãy xương do chấn thương), STT 218 (\`M18.10\` – Trật khớp), STT 223 (\`M18.15\` – Trật khớp vai), STT 224 (\`M16.02\` – Gãy trên lồi cầu xương cánh tay trẻ em), STT 225 (\`M18.16\` – Vết thương bàn tay).

> [!IMPORTANT]
> **Vì sao bác sĩ nội trú phải nắm vững bài này?** Không một bác sĩ chấn thương chỉnh hình hay cấp cứu nào khám bệnh nhân gãy xương cánh tay chỉ để nhìn phim X-quang. Mọi mốc xương, rãnh thần kinh, bao khớp và hệ mạch nuôi xương đều quyết định ngay 3 câu hỏi sống còn tại phòng cấp cứu: **(1) Thần kinh – mạch máu nào đang bị đe dọa? (2) Biến dạng gãy có phục hồi được chức năng sấp ngửa/cầm nắm không? (3) Nguy cơ hoại tử vô mạch và khớp giả nằm ở đâu?**

---

## PHẦN 2. MỤC TIÊU HỌC TẬP

### 2.1. Kiến thức nền tảng và bệnh học
- Phân tích được cấu trúc giải phẫu chức năng của đai vai (xương đòn, xương vai), xương cánh tay, hai xương cẳng tay và khối xương cổ tay gắn trực tiếp với cơ sinh học vận động và cấp máu.
- Giải thích được **tại sao** một số vị trí giải phẫu cố định lại là điểm yếu gãy xương, điểm dễ trật khớp và điểm dễ tổn thương thần kinh – mạch máu nhất của chi trên.

### 2.2. Kỹ năng tiếp cận, khám và diễn giải cận lâm sàng
- Xác định chính xác các mốc xương bề mặt (mỏm cùng vai, mỏm quạ, 3 mốc tam giác Hueter ở khuỷu, hố lào giải phẫu) và giải thích ý nghĩa khi các mốc này thay đổi.
- Lựa chọn đúng tư thế X-quang và chỉ định MRI/CT khi nghi ngờ gãy kín đáo (như gãy xương thuyền) mà X-quang ban đầu bình thường.

### 2.3. Năng lực ra quyết định lâm sàng và xử trí
- Thực hiện khám thần kinh – mạch máu có định hướng theo từng tầng tổn thương xương trước và sau bất động.
- Nhận diện sớm các tình huống nguy hiểm cần xử trí khẩn (chèn ép khoang, tổn thương động mạch cánh tay, trật khớp kèm tổn thương thần kinh nách/quay/giữa).

**Sau khi hoàn thành bài này, người học cần làm được gì khi gặp người bệnh thực tế?**
Khi đứng trước một bệnh nhân ngã chống tay đau vai, khuỷu hoặc cổ tay, bạn phải lập tức nhìn xuyên qua lớp da để định vị được mốc giải phẫu nào biến dạng, dây thần kinh nào đi sát ổ gãy để khám trước tiên, và biết khi nào không được phép chủ quan cho bệnh nhân về dù X-quang chưa thấy đường gãy.

---

## PHẦN 3. BÀI GIẢNG LÝ THUYẾT CHUYÊN SÂU

*Hãy bắt đầu bằng một tình huống thường trực ở phòng cấp cứu:* Một nam 24 tuổi ngã xe máy đập vai phải và chống bàn tay duỗi quá mức xuống đường. Bệnh nhân vào viện ôm tay, vai mất độ cong tròn, khuỷu sưng đau và ấn rất đau hố lào cổ tay. Trước khi gọi tên các mặt xương như sách giải phẫu thuần túy, hãy tự hỏi: **Tại sao lực từ bàn tay lại có thể truyền lên gây gãy xương thuyền, gãy đầu dưới xương quay, trật khớp khuỷu, gãy xương đòn hoặc trật khớp vai?**

### A. Nền tảng khoa học cơ sở ứng dụng

Chi trên của con người đánh đổi **độ vững** để lấy **biên độ vận động tối đa** nhằm phục vụ cầm nắm tinh tế. Chính thiết kế cơ sinh học này giải thích toàn bộ bệnh học chấn thương chi trên:

1. **Đai vai & Khớp vai (Khớp ổ chảo – cánh tay):**
   - **Tại sao khớp vai là khớp dễ trật nhất cơ thể người (chiếm ~50% tổng số trật khớp), và vì sao hơn 95% là trật ra trước – dưới?**
   - Hãy nhìn diện khớp: chỏm xương cánh tay lớn gấp 3–4 lần diện tích ổ chảo nông của xương vai (ví như quả bóng golf đặt trên cái giá đỡ nhỏ). Sụn viền ổ chảo (*glenoid labrum*) giúp làm sâu thêm ổ chảo, còn phía trên được mái cùng – quạ và gân chóp xoay (trên gai, dưới gai, tròn bé, dưới vai) che chắn vững chắc. Ngược lại, **vùng bao khớp trước – dưới là điểm yếu giải phẫu duy nhất** không có cơ dày che phủ. Khi cánh tay ở tư thế **dạng + xoay ngoài + đưa ra sau**, chỏm xương cánh tay bị đòn bẩy bật thẳng qua điểm yếu trước – dưới, dễ xé sụn viền trước – dưới (**tổn thương Bankart**) và gây khuyết lún mặt sau – ngoài chỏm (**tổn thương Hill-Sachs**).

2. **Xương cánh tay & 4 điểm thắt cổ chai thần kinh – mạch máu:**
   - **Cổ phẫu thuật xương cánh tay** (nơi chuyển tiếp giữa đầu trên xốp và thân xương đặc) nằm sát **thần kinh nách** và động mạch mũ cánh tay sau. Do đó, gãy cổ phẫu thuật hoặc trật khớp vai ra trước – dưới luôn có nguy cơ liệt cơ Delta và mất cảm giác mặt ngoài vai.
   - **Rãnh thần kinh quay (1/3 giữa mặt sau thân xương cánh tay):** Thần kinh quay và động mạch cánh tay sâu áp trực tiếp lên màng xương. **Tại sao gãy 1/3 giữa thân xương cánh tay lại gây bàn tay rủ (*wrist drop*)?** Vì thần kinh quay chi phối toàn bộ nhóm cơ duỗi cổ tay, duỗi ngón tay và cơ ngửa; khi tổn thương ở 1/3 giữa thân xương, nhánh vận động cơ tam đầu tách cao hơn thường còn bảo tồn, nhưng cổ tay và các khớp bàn – ngón không duỗi được, kèm tê vùng kẽ ngón I–II mu tay.
   - **Rãnh ròng rọc – khuỷu (sau mỏm trên lồi cầu trong):** Thần kinh trụ chạy nông ngay sát xương, dễ tổn thương khi gãy mỏm trên lồi cầu trong hoặc gãy lồi cầu ngoài gây vẹo khuỷu ra ngoài muộn (*tardy ulnar nerve palsy*).
   - **Mặt trước trên lồi cầu xương cánh tay:** **Động mạch cánh tay** và **thần kinh giữa** (đặc biệt nhánh gian cốt trước) nằm ngay trước đầu gãy; khi gãy trên lồi cầu xương cánh tay di lệch ra sau (thường gặp nhất ở trẻ em), đầu gãy gần sắc nhọn đâm ra trước chèn ép trực tiếp động mạch cánh tay.

3. **Hai xương cẳng tay & Cấp máu ngược dòng xương thuyền:**
   - **Tại sao cẳng tay cần hai xương quay – trụ nối nhau qua màng gian cốt và khớp quay – trụ trên/dưới?** Vì động tác **sấp – ngửa** là sự quay của xương quay quanh trục cố định của xương trụ (xương quay cong sinh lý ra ngoài). Do hai xương tạo thành một vòng kín, **gãy thân một xương có di lệch ngắn trục gần như luôn kéo theo trật một khớp quay – trụ**:
     - Gãy 1/3 trên xương trụ + trật chỏm quay = **Gãy Monteggia** (dễ tổn thương nhánh gian cốt sau của thần kinh quay).
     - Gãy 1/3 dưới xương quay + trật khớp quay – trụ dưới = **Gãy Galeazzi**.
   - **Tại sao gãy eo xương thuyền (*scaphoid*) cực kỳ dễ hoại tử vô mạch cực gần?** Vì nhánh nuôi chính từ động mạch quay đi vào xương thuyền theo hướng **ngược dòng từ cực xa lên cực gần**. Khi đường gãy cắt ngang eo xương thuyền, toàn bộ nguồn máu nuôi cực gần bị cắt đứt hoàn toàn.

> [!IMPORTANT]
> **Clinical Pearl (Mốc khám không bao giờ được quên):** Xương cánh tay có 3 thần kinh gắn chặt theo 3 tầng: **Trên cùng (cổ phẫu thuật) → TK nách**; **Giữa (1/3 giữa thân) → TK quay**; **Dưới (trên lồi cầu / mỏm trên lồi cầu trong) → ĐM cánh tay, TK giữa & TK trụ**. Nhớ đúng trục giải phẫu này giúp bạn không bao giờ khám sót tổn thương kèm theo ở phòng cấp cứu.

### B. Tổng quan bệnh học và cơ chế bệnh sinh

Trong chấn thương xương khớp chi trên, cơ chế chấn thương quyết định hình thái tổn thương:
- **Cơ chế gián tiếp (ngã chống bàn tay duỗi quá mức – FOOSH):** Lực dọc trục truyền từ mô cái → xương thuyền → đầu dưới xương quay → khớp khuỷu → xương cánh tay → xương đòn. Tùy lứa tuổi và mật độ xương:
  - *Trẻ em:* Xương mềm, vùng hành xương trên lồi cầu mảnh → hay gặp **gãy trên lồi cầu xương cánh tay** và **gãy xương đòn**.
  - *Người trẻ (20–40 tuổi):* Lực lớn, xương quay chắc → lực dồn vào **xương thuyền** (gãy eo xương thuyền) hoặc gây **trật khớp vai**.
  - *Người cao tuổi loãng xương:* Đầu dưới xương quay mất mật độ bè xương → **gãy đầu dưới xương quay (Pouteau-Colles)** di lệch ra sau – ngoài tạo biến dạng hình lưng thìa/lưỡi lê.
- **Cơ chế trực tiếp:** Đánh trực tiếp vào mặt ngoài cẳng tay (tư thế giơ tay đỡ đòn) gây gãy đơn độc thân xương trụ (*nightstick fracture*) hoặc Monteggia; va đập trực tiếp vào vai gây gãy 1/3 giữa xương đòn (nơi xương chuyển từ cong lồi sang cong lõm, không có cơ bám che chở).

### C. Tiếp cận lâm sàng

1. **Hỏi bệnh trọng tâm:** Tư thế tay lúc ngã (duỗi hay gấp cổ tay? dạng xoay ngoài vai?), cơ chế năng lượng cao hay thấp, thời điểm chấn thương, có tê bì hay yếu ngón tay ngay sau ngã hay mới xuất hiện sau khi nẹp bột?
2. **Kỹ thuật khám các mốc giải phẫu cốt lõi (5 bước chuẩn):**
   - **Khám khớp vai:** Quan sát dấu hiệu **vai vuông (mất độ cong cơ Delta)**, rãnh delta – ngực đầy, cánh tay dạng nhẹ và xoay ngoài không khép sát thân được (**dấu hiệu Berger**). Bắt buộc kiểm tra cảm giác vùng da cơ Delta (**TK nách**) và mạch quay trước khi nắn trật.
   - **Khám khớp khuỷu – Tam giác & đường thẳng Hueter:** Khi khuỷu gấp 90°, mỏm trên lồi cầu trong, mỏm trên lồi cầu ngoài và mỏm khuỷu tạo **tam giác cân Hueter**; khi duỗi 180°, 3 mốc nằm trên một **đường thẳng Hueter**. **Ý nghĩa lâm sàng:** Trong **trật khớp khuỷu ra sau**, tam giác Hueter bị đảo ngược/biến dạng hoàn toàn; ngược lại, trong **gãy trên lồi cầu xương cánh tay**, tam giác Hueter vẫn **được bảo tồn** (do đường gãy nằm phía trên cả 3 mốc)!
   - **Khám hố lào giải phẫu (Anatomical Snuffbox):** Giới hạn ngoài bởi gân dạng dài & duỗi ngắn ngón cái, giới hạn trong bởi gân duỗi dài ngón cái; đáy là **xương thuyền** và có nhánh động mạch quay chạy qua. Ấn đau chói đáy hố lào + đau khi dồn trục ngón I gợi ý rất mạnh gãy xương thuyền.
   - **Khám thần kinh 3 dây chính ở bàn tay (nhanh trong 30 giây):**
     - *TK quay:* Duỗi cổ tay/ngón cái (dấu "like 👍") + cảm giác kẽ ngón I–II mu tay.
     - *TK giữa:* Đối chiếu ngón cái – ngón út (dấu "OK 👌" kiểm tra TK gian cốt trước) + cảm giác đầu ngón II.
     - *TK trụ:* Dạng – khép các ngón tay chống lực (cơ gian cốt) + cảm giác đầu ngón V.

> [!WARNING]
> **RED FLAGS — Dấu hiệu cảnh báo đỏ phải xử trí cấp cứu ngay:**
> 1. **Mất mạch quay / bàn tay lạnh tái / thời gian đổ đầy mao mạch > 3 giây** sau gãy trên lồi cầu xương cánh tay hoặc trật khuỷu → nghi tổn thương hoặc co thắt động mạch cánh tay.
> 2. **Đau dữ dội tăng dần không đáp ứng giảm đau + đau chói khi duỗi thụ động các ngón tay + khoang cẳng tay căng cứng** → **Hội chứng chèn ép khoang** (phải giải ép cân ngay, KHÔNG chờ mất mạch vì mất mạch là dấu hiệu muộn!).
> 3. **Gãy hở** có thông ổ gãy ra ngoài da → nguy cơ nhiễm trùng xương khớp cấp.

### D. Chẩn đoán

1. **Tư duy lựa chọn chẩn đoán hình ảnh theo câu hỏi lâm sàng:**
   - **X-quang chuẩn 2 bình diện (Thẳng – Nghiêng) lấy đủ 2 khớp trên và dưới ổ gãy:**
     - *Tại sao phải lấy đủ 2 khớp?* Để không bao giờ bỏ sót trật chỏm quay trong gãy Monteggia hoặc trật khớp quay – trụ dưới trong gãy Galeazzi!
     - *Khi nghi trật khớp vai:* Bắt buộc chụp thêm tư thế **Y-view (xương vai nghiêng)** hoặc **Axillary view**, vì trật khớp vai ra sau rất dễ bị bỏ sót trên phim thẳng đơn thuần (chỏm quay trong tạo hình "bóng đèn" *lightbulb sign*).
   - **Tư thế chuyên biệt xương thuyền (*Scaphoid view* — cổ tay nghiêng trụ) và MRI:**
     - *Tại sao X-quang ban đầu âm tính chưa loại trừ được gãy xương thuyền?* Khoảng 15–20% gãy xương thuyền không di lệch không thấy đường gãy trong 7–10 ngày đầu do chưa có hiện tượng tiêu xương bờ ổ gãy. **Quyết định đúng:** Nếu lâm sàng ấn đau hố lào rõ mà X-quang âm tính → **bất động nẹp ngón cái và chụp MRI sớm (tiêu chuẩn vàng) hoặc chụp lại X-quang sau 10–14 ngày**.

2. **Bảng Chẩn đoán phân biệt trực diện các chấn thương dễ nhầm ở chi trên:**

| Đặc điểm phân biệt | Trật khớp khuỷu ra sau | Gãy trên lồi cầu xương cánh tay | Gãy đầu dưới xương quay (Colles) | Gãy eo xương thuyền |
| :--- | :--- | :--- | :--- | :--- |
| **Lứa tuổi điển hình** | Thanh niên, người lớn | Trẻ em (5–10 tuổi) | Người cao tuổi loãng xương | Người trẻ (20–40 tuổi) |
| **Tam giác Hueter** | **Biến dạng / đảo ngược** | **Còn bảo tồn** | Bình thường | Bình thường |
| **Điểm đau chói nhất** | Khe khớp khuỷu, mỏm khuỷu nhô sau | Trên 2 lồi cầu xương cánh tay | Trên mỏm trâm quay 2–3 cm | **Đáy hố lào giải phẫu** |
| **Biến dạng đặc trưng** | Dấu nhát rìu sau khuỷu, lò xo | Sưng nề lớn vùng khuỷu | **Lưng thìa / hình lưỡi lê** | Ít biến dạng ngoài da |
| **Tổn thương đi kèm nguy hiểm** | ĐM cánh tay, TK trụ/giữa | **ĐM cánh tay, TK gian cốt trước** | Hội chứng ống cổ tay cấp (TK giữa) | **Hoại tử vô mạch cực gần** |

*Phân tích giá trị phân biệt cao nhất:* Giữa trật khớp khuỷu và gãy trên lồi cầu xương cánh tay (đều sưng to vùng khuỷu sau ngã chống tay), **sự bảo tồn hay biến dạng của tam giác Hueter** có sức nặng phân biệt lâm sàng cao nhất trước khi có X-quang, vì đường gãy trên lồi cầu nằm hoàn toàn phía trên 3 mốc xương tạo nên tam giác này.

### E. Điều trị

- **Nguyên tắc chung của chấn thương xương khớp chi trên:** (1) Bảo tồn tính mạng và tưới máu chi trước; (2) Nắn chỉnh giải phẫu chính xác (đặc biệt với mặt khớp và độ cong sinh lý của 2 xương cẳng tay để bảo tồn biên độ sấp – ngửa); (3) Bất động vững nhưng không gây chèn ép; (4) Tập phục hồi chức năng sớm chống cứng khớp vai/khuỷu/ngón tay.
- **Chỉ định bảo tồn vs phẫu thuật:**
  - *Gãy 1/3 giữa xương đòn ít di lệch:* Đeo đai số 8 hoặc túi treo tay (tỷ lệ liền cao). Chỉ định mổ khi gãy hở, dọa chọc thủng da, tổn thương mạch dưới đòn/đám rối cánh tay, hoặc ngắn chồng > 2 cm di lệch hoàn toàn ở người trẻ hoạt động cao.
  - *Gãy 1/3 giữa thân xương cánh tay kèm liệt TK quay nguyên phát:* **Clinical Decision Point quan trọng!** Phần lớn (~80–90%) là tổn thương đụng dập dẫn truyền (*neurapraxia*) tự hồi phục sau 3–4 tháng → **chỉ định theo dõi bảo tồn + đeo nẹp nâng cổ tay**, KHÔNG mổ thám sát thần kinh ngay. Chỉ mổ thám sát sớm nếu: gãy hở, tổn thương mạch máu, hoặc **liệt TK quay mới xuất hiện sau khi nắn kín** (nghi kẹt thần kinh vào giữa hai đầu xương gãy – dấu hiệu Holstein-Lewis).
  - *Gãy 2 xương cẳng tay ở người lớn:* Hầu hết có chỉ định **kết hợp xương nẹp vít vững chắc** nhằm khôi phục chính xác độ dài và độ cong quay – trụ cho động tác sấp ngửa.

### F. Biến chứng và tiên lượng

- **Biến chứng sớm:** Tổn thương thần kinh (nách, quay, giữa, trụ), tổn thương động mạch cánh tay, hội chứng chèn ép khoang cẳng tay (dẫn đến **co rút thiếu máu Volkmann** nếu bỏ sót).
- **Biến chứng muộn:** Hoại tử vô mạch (cực gần xương thuyền, chỏm xương cánh tay gãy 4 mảnh), khớp giả (xương thuyền, 1/3 dưới xương cánh tay), cứng khớp khuỷu/đông cứng khớp vai, vẹo khuỷu vào trong (*cubitus varus*) sau gãy trên lồi cầu trẻ em, hội chứng đau vùng phức tạp (CRPS).

### G. Đặc điểm ở các đối tượng đặc biệt

- **Trẻ em:** Sụn tiếp hợp mở và màng xương dày giúp khả năng tự chỉnh trục tốt trong mặt phẳng gấp – duỗi, nhưng **không tự chỉnh được di lệch xoay**; rất dễ gặp gãy cành tươi (*greenstick*) và tổn thương sụn tiếp hợp phân loại Salter-Harris (loại III–IV ảnh hưởng mặt khớp cần nắn giải phẫu tuyệt đối).
- **Người cao tuổi loãng xương:** Ngã năng lượng thấp cũng đủ gây gãy cổ phẫu thuật xương cánh tay hoặc gãy Pouteau-Colles; ưu tiên phục hồi chức năng sớm và đánh giá tầm soát điều trị loãng xương dự phòng gãy tái phát.

### H. Quy trình thực hành lâm sàng

1. Tiếp nhận cấp cứu → đánh giá toàn trạng ABCDE (loại trừ chấn thương sọ não, ngực, bụng kèm theo nếu tai nạn giao thông).
2. Bộc lộ toàn bộ chi trên 2 bên để so sánh mốc giải phẫu.
3. **Khám mạch quay & 3 dây thần kinh (quay, giữa, trụ) + TK nách TRƯỚC KHI chạm nắn hay bất động**, ghi rõ vào bệnh án.
4. Giảm đau hợp lý và bất động tạm thời theo nguyên tắc bất động trên – dưới 1 khớp.
5. Chỉ định X-quang đủ 2 bình diện lấy trọn 2 khớp liền kề (+ tư thế đặc biệt nếu nghi vai/xương thuyền).
6. Kiểm tra lại mạch máu – thần kinh **NGAY SAU KHI nắn/nẹp bột**.
7. Hướng dẫn bệnh nhân theo dõi dấu hiệu chèn ép khoang và tái khám đúng hẹn (đặc biệt ngày thứ 10–14 với nghi ngờ gãy xương thuyền).

> [!WARNING]
> **Sai lầm thường gặp (Common Mistakes):**
> - *Sai lầm thực hành:* Thấy X-quang cổ tay bình thường liền chẩn đoán "bong gân cổ tay" dù bệnh nhân đau chói hố lào → bỏ sót gãy xương thuyền gây khớp giả & hoại tử vô mạch cực gần.
> - *Sai lầm thi cử:* Chọn mổ thám sát thần kinh quay ngay lập tức cho mọi ca gãy kín 1/3 giữa xương cánh tay có bàn tay rủ. *(Sửa tư duy: Liệt nguyên phát trong gãy kín thường là neurapraxia → điều trị bảo tồn và theo dõi trước!)*

---

## PHẦN 4. BẢNG THUỐC VÀ ĐIỀU TRỊ TRỌNG TÂM

*Ghi nhận sư phạm:* Bài \`M01.01 – Xương khớp chi trên\` thuộc nhóm **Kiến thức cơ sở giải phẫu ứng dụng** (không phải bài điều trị nội khoa đặc hiệu), do đó **không áp dụng bảng thuốc 9 cột** tại bài này (giảm đau, kháng sinh dự phòng gãy hở và chống loãng xương được trình bày chi tiết tại các bài \`M01.58\`, \`M18.09\`, \`M18.21\` và \`M02.05\`).

---

## PHẦN 5. SƠ ĐỒ VÀ THUẬT TOÁN RA QUYẾT ĐỊNH

\`\`\`mermaid
flowchart TD
    A["Bệnh nhân chấn thương chi trên (Ngã chống tay / Đập vai)"] --> B["Khám mạch quay + 3 TK (Quay, Giữa, Trụ) + TK nách"]
    B --> C{"Có mất mạch / Chèn ép khoang / Gãy hở?"}
    C -- "Có" --> D["Cấp cứu ngoại khoa khẩn: Nắn chỉnh / Giải ép / Kháng sinh sớm"]
    C -- "Không" --> E["Định vị mốc giải phẫu & X-quang 2 bình diện đủ 2 khớp"]
    E --> F{"Vị trí tổn thương chính?"}
    F -- "Cổ phẫu thuật / Trật vai" --> G["Khám kỹ TK nách (vùng cơ Delta) + Chụp Y-view"]
    F -- "1/3 giữa thân cánh tay" --> H["Khám kỹ TK quay (duỗi cổ tay) — Bảo tồn nếu liệt nguyên phát gãy kín"]
    F -- "Đau hố lào cổ tay" --> I{"X-quang Scaphoid view thấy đường gãy?"}
    I -- "Thấy" --> J["Bất động nẹp ngón cái hoặc phẫu thuật vít nén tùy di lệch"]
    I -- "Bình thường" --> K["KHÔNG chẩn đoán bong gân — Nẹp ngón cái + MRI sớm / Chụp lại 10-14 ngày"]
\`\`\`

**Cách đọc sơ đồ & ý nghĩa lâm sàng:** Luồng tư duy luôn ưu tiên **loại trừ nguy cơ mất chi (mạch máu – chèn ép khoang – gãy hở)** trước khi đi vào chẩn đoán giải phẫu chi tiết, và đặt điểm quyết định riêng cho 3 vùng hay mắc bẫy nhất của chi trên: cổ phẫu thuật/vai, 1/3 giữa cánh tay và hố lào cổ tay.

---

## PHẦN 6. CA LÂM SÀNG MINH HỌA & THE CLINICAL TAKE-HOME

**Diễn biến ca bệnh theo thời gian:**
- *Thời điểm 0 phút (Phòng cấp cứu):* Nam 26 tuổi ngã xe máy đập trực tiếp mặt ngoài cánh tay phải. Đau nhiều giữa cánh tay, biến dạng gập góc rõ. Khám: mạch quay bắt rõ đều 2 bên, bàn tay ấm, nhưng bệnh nhân **không thể duỗi cổ tay phải và không duỗi được các khớp bàn – ngón tay**, tê nhẹ vùng kẽ ngón I–II mu tay phải.
- *Thời điểm 25 phút (Có X-quang):* Phim X-quang cánh tay phải thẳng – nghiêng lấy đủ khớp vai và khuỷu thấy **gãy chéo xoắn 1/3 giữa – dưới thân xương cánh tay phải**, di lệch ngang 1 thân xương, không có tổn thương khớp vai hay khuỷu.

**Phân tích 9 bước chuẩn lâm sàng:**
1. **Tóm tắt vấn đề:** Nam 26 tuổi, chấn thương kín 1/3 giữa – dưới cánh tay phải, biến dạng chi + bàn tay rủ + tê kẽ ngón I–II mu tay, mạch ngoại vi còn tốt.
2. **Xác định hội chứng:** Hội chứng gãy thân xương dài kín + Hội chứng liệt thần kinh quay ngoại biên tầng cánh tay.
3. **Chẩn đoán ưu tiên:** Gãy kín 1/3 giữa – dưới thân xương cánh tay phải có biến chứng liệt thần kinh quay nguyên phát.
4. **Chẩn đoán phân biệt:** Đứt gân duỗi cổ tay (không gây mất cảm giác kẽ ngón I–II), tổn thương đám rối thần kinh cánh tay bó sau (sẽ liệt cả cơ Delta do TK nách).
5. **Lựa chọn xét nghiệm & lý do:** X-quang cánh tay phải thẳng – nghiêng lấy đủ khớp vai và khuỷu để đánh giá hình thái ổ gãy (nguy cơ gãy Holstein-Lewis kẹt TK quay) và loại trừ trật khớp kèm theo.
6. **Diễn giải kết quả:** Gãy chéo xoắn 1/3 giữa – dưới (vị trí rãnh xoắn thần kinh quay), mạch quay còn → loại trừ tổn thương động mạch cánh tay.
7. **Chẩn đoán xác định:** Gãy kín 1/3 giữa – dưới thân xương cánh tay phải kèm liệt thần kinh quay nguyên phát (khả năng cao là *neurapraxia*).
8. **Lựa chọn xử trí cụ thể:** Giảm đau, nắn chỉnh nhẹ nhàng và bất động nẹp chữ U / nẹp Sarmiento kèm **nẹp động nâng cổ tay tư thế chức năng (duỗi 20–30°)** để tránh co rút cơ gấp; theo dõi hồi phục thần kinh (chưa có chỉ định mổ thám sát thần kinh ngay trừ khi gãy hở hoặc liệt nặng lên sau nắn).
9. **Theo dõi và tiên lượng:** Tái khám kiểm tra dấu hiệu Tinel di chuyển xuống xa; nếu sau 3–4 tháng không có dấu hiệu hồi phục cơ cánh tay quay (lâm sàng/điện cơ EMG), xét chỉ định phẫu thuật thám sát thần kinh quay.

### THE CLINICAL TAKE-HOME — Những điều bác sĩ nội trú phải mang theo
- **3 cơ chế giải phẫu cốt lõi phải hiểu:** (1) Điểm yếu bao khớp trước – dưới tạo nên >95% trật khớp vai ra trước – dưới; (2) Hai xương cẳng tay tạo vòng kín nên gãy ngắn trục 1 xương luôn kéo trật 1 khớp quay – trụ (Monteggia/Galeazzi); (3) Cấp máu ngược dòng từ cực xa lên cực gần khiến gãy eo xương thuyền dễ hoại tử vô mạch cực gần.
- **3 quyết định lâm sàng phải làm đúng:** Khám đủ mạch + 3 dây TK trước/sau bất động; chụp X-quang đủ 2 khớp trên – dưới; bất động nẹp ngón cái + MRI/chụp lại sau 10–14 ngày khi đau hố lào dù X-quang đầu bình thường.
- **Dấu hiệu cấm bỏ sót:** Mất mạch quay và đau tăng khi duỗi thụ động ngón tay (chèn ép khoang).
- **Sai lầm hay mất điểm thi:** Nhầm tam giác Hueter (bảo tồn ở gãy trên lồi cầu, biến dạng ở trật khuỷu) và chỉ định mổ thám sát TK quay ngay ở gãy kín liệt nguyên phát.

---

## PHẦN 7. TÀI LIỆU THAM KHẢO VÀ ĐỐI CHIẾU HƯỚNG DẪN

1. **Bộ môn Giải phẫu – Trường Đại học Y Hà Nội:** *Bài giảng Giải phẫu học (Tập 1 – Chi trên, Chi dưới)*, Nhà xuất bản Y học — Nguồn nền tảng về mốc xương, khớp, rãnh thần kinh quay và mạch máu chi trên.
2. **Bộ môn Ngoại – Trường Đại học Y Hà Nội:** *Bài giảng Bệnh học Ngoại khoa (Chấn thương Chỉnh hình)* — Nguồn chuẩn về tam giác Hueter, gãy Monteggia/Galeazzi, gãy trên lồi cầu và gãy Pouteau-Colles.
3. **Bộ Y tế Việt Nam:** *Hướng dẫn chẩn đoán và điều trị các bệnh cơ xương khớp & chấn thương chỉnh hình* — Chuẩn hóa quy trình tiếp cận cấp cứu chi và chỉ định bất động.
4. **Netter FH:** *Atlas of Human Anatomy* — Đối chiếu hình ảnh mạch máu ngược dòng xương thuyền và mối liên hệ thần kinh nách/quay/trụ.
5. **Rockwood and Green's:** *Fractures in Adults* — Đối chiếu chỉ định bảo tồn vs thám sát thần kinh quay trong gãy thân xương cánh tay (Holstein-Lewis) và tiêu chuẩn MRI chẩn đoán sớm gãy xương thuyền.`,

  '196': `# Suy tim mạn tính

## PHẦN 1. ĐỊNH VỊ BÀI HỌC VÀ LIÊN KẾT CHƯƠNG TRÌNH

- **STT chính thức:** 196
- **Mã bài chính thức:** \`M03.09\`
- **Tên bài:** Suy tim mạn tính
- **Module chính:** \`M03\` – Tim mạch
- **Vị trí trong chương trình đào tạo:** Đây là bài tổng hợp đỉnh cao của Module Tim mạch, nơi hội tụ hậu quả cuối cùng của hầu hết bệnh lý tim mạch (tăng huyết áp, bệnh mạch vành, bệnh van tim, rối loạn nhịp) và đòi hỏi tư duy phối hợp sinh lý tuần hoàn – dược lý tim mạch – quản lý bệnh đồng mắc.
- **Các bài liên kết chéo trong chương trình 321 bài:**
  - Nền tảng cơ sở (\`M01\`): STT 012 (\`M01.12\` – Giải phẫu hệ tim mạch), STT 025 (\`M01.25\` – Sinh lý hệ tim mạch), STT 030 (\`M01.30\` – Điều hòa cân bằng nước, điện giải và kiềm toan), STT 069 (\`M01.69\` – Đọc điện tâm đồ có hệ thống).
  - Cùng Module \`M03\`: STT 192 (\`M03.05\` – Tăng huyết áp), STT 193 (\`M03.06\` – Hội chứng mạch vành cấp), STT 194 (\`M03.07\` – Hội chứng mạch vành mạn), STT 195 (\`M03.08\` – Hẹp van động mạch chủ), STT 191 (\`M03.04\` – Một số rối loạn nhịp tim thường gặp).
  - Liên chuyên khoa: STT 184 (\`M06.06\` – Bệnh thận mạn), STT 167 (\`M08.01\` – Đái tháo đường), STT 091 (\`M17.09\` – Rối loạn kali).

---

## PHẦN 2. MỤC TIÊU HỌC TẬP

### 2.1. Kiến thức nền tảng và bệnh học
- Giải thích được cơ chế sinh lý bệnh cốt lõi của suy tim (giảm cung lượng tim, tăng áp lực đổ đầy, hoạt hóa hệ giao cảm – RAAS – hệ peptide lợi niệu và tái cấu trúc cơ tim).
- Phân biệt được 3 kiểu hình theo phân suất tống máu thất trái (**HFrEF, HFmrEF, HFpEF**) và lý giải tại sao bệnh nhân có EF bảo tồn vẫn có thể phù phổi và tử vong.

### 2.2. Kỹ năng tiếp cận, khám và diễn giải cận lâm sàng
- Khai thác và lý giải cơ chế của từng dấu hiệu sung huyết (khó thở khi nằm, tĩnh mạch cổ nổi, ran ẩm) và dấu hiệu giảm tưới máu (chi lạnh, thiểu niệu, tụt huyết áp).
- Chỉ định và biện luận đúng **NT-proBNP/BNP, siêu âm tim, ECG, điện giải – eGFR**, nhận diện chính xác các yếu tố gây dương tính giả và âm tính giả.

### 2.3. Năng lực ra quyết định lâm sàng và xử trí
- Xây dựng phác đồ **Tứ trụ điều trị HFrEF (ARNI/ACEi + Chẹn beta + MRA + SGLT2i)** và chiến lược điều trị **HFpEF**, phân biệt rõ **thuốc giảm triệu chứng (lợi tiểu)** với **thuốc cải thiện tiên lượng sống còn**.
- Nhận diện chống chỉ định, hiệu chỉnh liều theo eGFR/Kali/huyết áp và nhận biết dấu hiệu mất bù cần nhập viện cấp cứu.

**Sau khi hoàn thành bài này, người học cần làm được gì khi gặp người bệnh thực tế?**
Trước một bệnh nhân khó thở, phù chân hoặc mệt mỏi kéo dài, bạn phải đánh giá ngay được tình trạng sung huyết vs tưới máu (**khô/ẩm – ấm/lạnh**), xác định đúng kiểu hình EF và căn nguyên nền, khởi trị và chỉnh liều an toàn các thuốc cải thiện tiên lượng thay vì chỉ tăng dần lợi tiểu quai.

---

## PHẦN 3. BÀI GIẢNG LÝ THUYẾT CHUYÊN SÂU

*Hãy bắt đầu từ bệnh phòng Tim mạch:* Một bệnh nhân nam 68 tuổi, tiền sử tăng huyết áp và nhồi máu cơ tim cũ 2 năm, vào khám vì khó thở tăng dần 3 tuần nay, đêm phải kê 3 gối mới ngủ được, hai cẳng chân phù mềm ấn lõm. Khám thấy mạch 96 lần/phút, huyết áp 125/75 mmHg, tĩnh mạch cổ nổi ở tư thế 45°, ran ẩm nhỏ hạt hai đáy phổi.

Trước khi đọc định nghĩa sách giáo khoa, hãy đặt mình vào vị trí bác sĩ nội trú đang đứng cạnh giường bệnh và trả lời 3 câu hỏi dẫn dắt:
1. **Tại sao bệnh nhân cứ nằm xuống là khó thở dữ dội hơn (khó thở khi nằm – *orthopnea*)?** Khi nằm ngang, ~300–500 mL máu từ tĩnh mạch chi dưới và tạng ổ bụng đổ dồn trở về tim phải (tăng tiền tải đột ngột). Thất trái suy yếu không đủ khả năng tống hoặc tiếp nhận lượng máu tăng thêm này → **áp lực cuối tâm trương thất trái (LVEDP) tăng vọt** → truyền ngược lên nhĩ trái và hệ mao mạch phổi → áp lực thủy tĩnh mao mạch phổi vượt áp lực keo → dịch thoát ra mô kẽ phổi làm phổi cứng lại, tăng công hô hấp và kích thích thụ thể J gây cảm giác ngạt thở. Ngồi dậy làm máu dồn xuống chân theo trọng lực nên dễ thở trở lại!
2. **Tại sao cùng là suy tim nhưng một người EF chỉ 30% (HFrEF), còn người khác EF tới 60% (HFpEF) vẫn phù phổi?** Vì tim có 2 nhiệm vụ ngang nhau: **bơm máu đi (tâm thu)** và **giãn ra hút máu về ở áp lực thấp (tâm trương)**. Ở HFpEF (thường gặp trên nền tăng huyết áp lâu năm, béo phì, đái tháo đường, tuổi cao), cơ tim phì đại và xơ hóa cứng như "quả bóng cao su dày", thất trái vẫn bóp ra 60% lượng máu chứa được, nhưng **lượng máu chứa được rất ít và phải đẩy ở áp lực đổ đầy rất cao** → ứ huyết ngược dòng lên phổi y hệt suy tim tâm thu!
3. **Tại sao lợi tiểu quai làm bệnh nhân dễ thở ngay trong vài giờ nhưng không thể thay thế các thuốc nền tảng?** Vì lợi tiểu quai chỉ "rút nước" (giảm tiền tải và triệu chứng sung huyết), thậm chí còn kích thích phản xạ tăng hoạt hóa hệ RAAS và giao cảm; ngược lại, chỉ các nhóm thuốc chẹn trục thần kinh – thể dịch (ARNI/ACEi, chẹn beta, MRA) và SGLT2i mới chặn được vòng xoắn tái cấu trúc cơ tim và giảm tỷ lệ tử vong.

### A. Nền tảng khoa học cơ sở ứng dụng

- **Định luật Frank–Starling và cung lượng tim ($CO = HR \times SV$):** Ở tim bình thường, tăng tiền tải (độ giãn sợi cơ tim cuối tâm trương) làm tăng lực co bóp. Ở tim suy, đường cong Frank–Starling dịch xuống dưới và nằm ngang: tăng thêm tiền tải không còn tăng thể tích nhát bóp mà chỉ làm **tăng áp lực đổ đầy gây sung huyết phổi và tĩnh mạch hệ thống**.
- **Hệ thần kinh – thể dịch (Cơ chế bù trừ ban đầu → Cơ chế phá hủy mạn tính):** Khi cung lượng tim giảm, áp cảm thụ quan xoang cảnh và bộ máy cận cầu thận lập tức hoạt hóa **hệ giao cảm** (tăng nhịp tim, co mạch) và **hệ RAAS** (Angiotensin II co tiểu động mạch, tăng hậu tải; Aldosterone giữ Na⁺ và nước, gây xơ hóa cơ tim). Ban đầu cơ chế này giúp giữ huyết áp tưới máu não – thận, nhưng kéo dài sẽ làm tăng tiêu thụ oxy cơ tim, tăng hậu tải, chết tế bào cơ tim theo chương trình và giãn buồng tim tiến triển (**tái cấu trúc thất trái**).
- **Hệ Peptide lợi niệu (ANP, BNP):** Khi thành tâm thất bị căng giãn do tăng áp lực/thể tích, tế bào cơ tâm thất tiết tiền chất proBNP tách thành **BNP** (có hoạt tính sinh học: giãn mạch, thải Na⁺, ức chế RAAS) và **NT-proBNP** (trơ sinh học, thời gian bán thải dài hơn). Đây chính là nền tảng của xét nghiệm chẩn đoán và cũng là đích tác động của **Sacubitril** (ức chế enzym neprilysin phân hủy BNP).

### B. Tổng quan bệnh học và cơ chế bệnh sinh

- **Định nghĩa toàn cầu (ESC / AHA / Bộ Y tế):** Suy tim là một hội chứng lâm sàng gồm các triệu chứng cơ năng và/hoặc thực thể gây ra bởi bất thường cấu trúc và/hoặc chức năng tim, được chứng thực bằng **tăng nồng độ peptide lợi niệu** và/hoặc **bằng chứng khách quan của sung huyết phổi hay hệ thống**.
- **Phân loại theo Phân suất tống máu thất trái (LVEF):**
  - **HFrEF (Suy tim EF giảm):** $LVEF \le 40\%$.
  - **HFmrEF (Suy tim EF giảm nhẹ):** $LVEF\ 41\% - 49\%$.
  - **HFpEF (Suy tim EF bảo tồn):** $LVEF \ge 50\%$ kèm bằng chứng khách quan rối loạn chức năng tâm trương / tăng áp lực đổ đầy.
  - **HFimpEF (Suy tim có EF cải thiện):** Tiền sử $LVEF \le 40\%$, tăng $\ge 10$ điểm và hiện $> 40\%$ (*Clinical Pearl:* **Tuyệt đối không được ngừng phác đồ tứ trụ ở bệnh nhân HFimpEF** vì tỷ lệ tái suy tim sau ngừng thuốc lên tới ~40% trong thử nghiệm TRED-HF!).
- **Phân độ chức năng NYHA (I → IV):** Đánh giá mức độ hạn chế vận động (NYHA I: không hạn chế; II: hạn chế nhẹ khi gắng sức thường; III: hạn chế nhiều khi gắng sức nhẹ; IV: khó thở cả khi nghỉ ngơi).

### C. Tiếp cận lâm sàng

1. **Triệu chứng và giá trị lâm sàng:**
   - *Cơ năng đặc hiệu cao:* Khó thở khi nằm (*orthopnea*), khó thở kịch phát về đêm (*PND*), giảm dung nạp gắng sức.
   - *Thực thể đặc hiệu cao:* **Tĩnh mạch cổ nổi (JVP tăng > 8 cmH₂O)** và **phản hồi gan – tĩnh mạch cổ dương tính** (phản ánh trực tiếp áp lực nhĩ phải cao), **tiếng ngựa phi T3** (dòng máu đổ nhanh vào tâm thất giãn/đầy ở đầu tâm trương), mỏm tim lệch trái – xuống dưới.
   - *Ít đặc hiệu hơn:* Phù mắt cá chân (có thể do suy tĩnh mạch, bệnh thận, xơ gan, thuốc chẹn kênh canxi nhóm DHP), ran ẩm hai đáy phổi (nhiều bệnh nhân suy tim mạn thích nghi tăng dẫn lưu bạch huyết phổi nên **không nghe thấy ran ẩm dù áp lực mao mạch phổi bít đã rất cao!**).
2. **Đánh giá 4 kiểu hình huyết động Stevenson (Ấm/Lạnh × Khô/Ẩm):**
   - **Ẩm (Sung huyết):** Khó thở nằm, tĩnh mạch cổ nổi, ran ẩm, phù, gan to.
   - **Lạnh (Giảm tưới máu):** Chi lạnh ẩm, tụt huyết áp / áp lực mạch hẹp, lơ mơ, thiểu niệu (< 0,5 mL/kg/giờ), tăng lactat máu.

> [!WARNING]
> **RED FLAGS — Dấu hiệu mất bù cấp / sốc tim cần nhập viện cấp cứu hoặc ICU ngay:**
> - Nhịp thở > 25 lần/phút, SpO₂ < 90% khí trời, ho khạc bọt hồng (phù phổi cấp).
> - Huyết áp tâm thu < 90 mmHg hoặc giảm > 30 mmHg kèm chi lạnh, thiểu niệu, lú lẫn (kiểu hình **Lạnh – Ẩm** / sốc tim).
> - Rối loạn nhịp nhanh thất, rung nhĩ đáp ứng thất > 130 lần/phút hoặc nhịp chậm < 40 lần/phút có rối loạn huyết động.

### D. Chẩn đoán

1. **Tư duy lựa chọn xét nghiệm theo câu hỏi lâm sàng:**
   - **NT-proBNP / BNP:** *Câu hỏi lâm sàng:* Khó thở này có phải do suy tim không?
     - *Giá trị mạnh nhất là **loại trừ suy tim*** (độ nhạy rất cao): Trong bối cảnh không cấp tính, **BNP < 35 pg/mL** hoặc **NT-proBNP < 125 pg/mL** hầu như loại trừ suy tim (theo ESC / Bộ Y tế).
     - *Dương tính giả (tăng không do suy tim):* Tuổi cao, **bệnh thận mạn** (giảm thải trừ NT-proBNP), rung nhĩ, thuyên tắc phổi, nhiễm khuẩn huyết, thiếu máu nặng.
     - *Âm tính giả (thấp giả tạo dù đang suy tim):* **Béo phì (BMI ≥ 30)** do tăng thanh thải peptide tại mô mỡ!
   - **Siêu âm tim qua thành ngực (Tiêu chuẩn vàng xác nhận kiểu hình):** Trả lời ngay 4 câu hỏi: LVEF bao nhiêu? Có rối loạn chức năng tâm trương ($E/e'$, thể tích nhĩ trái, áp lực ĐM phổi)? Có bệnh van tim hay rối loạn vận động vùng do mạch vành?
   - **ECG 12 chuyển đạo:** Suy tim rất hiếm khi có ECG hoàn toàn bình thường; phát hiện rung nhĩ, dày thất trái, sóng Q hoại tử cũ, block nhánh trái hoàn toàn (QRS ≥ 150 ms → cân nhắc tái đồng bộ tim CRT).
   - **Sinh hóa máu (Creatinin/eGFR, Na⁺, K⁺, Ferritin & độ bão hòa transferrin TSAT, HbA1c, TSH):** Đánh giá bệnh đồng mắc, nguyên nhân đảo ngược được (cường/suy giáp, thiếu máu thiếu sắt) và mức nền an toàn trước khi khởi trị ARNI/ACEi/MRA.

2. **Bảng Chẩn đoán phân biệt khó thở mạn / bán cấp dễ nhầm với suy tim:**

| Đặc điểm | Suy tim mạn mất bù | Đợt cấp COPD | Hội chứng thận hư / Xơ gan | Thiếu máu nặng / Cường giáp |
| :--- | :--- | :--- | :--- | :--- |
| **Đặc điểm khó thở** | Khó thở khi nằm, PND, tăng về đêm | Khó thở gắng sức kéo dài, khò khè, ho đờm | Chỉ khó thở nếu tràn dịch màng phổi/báng lớn | Khó thở gắng sức, hồi hộp đánh trống ngực |
| **Tĩnh mạch cổ nổi (JVP)** | **Tăng rõ** | Bình thường (trừ khi đã có tâm phế mạn) | Bình thường / thấp | Bình thường |
| **Nghe phổi & Tim** | Ran ẩm đáy phổi, **tiếng T3**, mỏm tim lệch | Ran rít, ran ngáy, thì thở ra kéo dài | Giảm rì rào phế nang đáy (TDMP) | Thổi tâm thu cơ năng, mạch nhanh |
| **NT-proBNP** | **Tăng rõ** | Bình thường hoặc tăng nhẹ nếu suy tim phải | Bình thường (trừ quá tải dịch nặng) | Tăng nhẹ (suy tim cung lượng cao) |
| **Xét nghiệm quyết định** | **Siêu âm tim** | **Đo chức năng hô hấp (FEV1/FVC < 0,7)** | Albumin máu giảm, protein niệu / siêu âm gan | Công thức máu, TSH, FT4 |

*Phân tích sức nặng phân biệt:* Trên lâm sàng, **khó thở khi nằm + tĩnh mạch cổ nổi + tiếng T3** kết hợp **NT-proBNP và siêu âm tim** là bộ công cụ quyết định để tách suy tim khỏi COPD (vốn hay cùng tồn tại trên bệnh nhân nam hút thuốc lá lớn tuổi).

### E. Điều trị

1. **Nguyên tắc cốt lõi — Tách bạch 2 mục tiêu:**
   - **Mục tiêu 1 (Giảm sung huyết & triệu chứng):** Lợi tiểu quai (Furosemide / Torsemide) ở liều thấp nhất đủ giữ trạng thái **đẳng thể tích (khô)**, kết hợp hạn chế muối (< 5 g/ngày) và theo dõi cân nặng mỗi sáng.
   - **Mục tiêu 2 (Giảm tử vong & tái nhập viện – Thay đổi diễn tiến bệnh):**
     - **Với HFrEF ($LVEF \le 40\%$):** Khởi trị sớm **TỨ TRỤ NỀN TẢNG** (ESC 2021–2023 & Bộ Y tế VN):
       1. **ARNI (Sacubitril/Valsartan)** ưu tiên hơn **ACEi** (hoặc ARB nếu không dung nạp ACEi). *Chú ý sinh tử:* Phải ngừng ACEi ít nhất **36 giờ** trước khi chuyển sang ARNI để tránh phù mạch đe dọa tính mạng do tích tụ bradykinin!
       2. **Chẹn beta giao cảm chứng minh giảm tử vong** (chỉ 4 thuốc: **Bisoprolol, Carvedilol, Metoprolol succinate phóng thích chậm, Nebivolol**). Khởi trị liều rất thấp khi bệnh nhân đã ổn định hết phù phổi/không sốc ("khởi chậm, tăng chậm").
       3. **Đối kháng thụ thể Mineralocorticoid – MRA** (Spironolactone hoặc Eplerenone).
       4. **Ức chế SGLT2** (Dapagliflozin hoặc Empagliflozin) — có lợi ích giảm tử vong tim mạch và nhập viện **bất kể bệnh nhân có đái tháo đường hay không**!
     - **Với HFpEF ($LVEF \ge 50\%$) và HFmrEF:** **SGLT2i (Dapagliflozin/Empagliflozin)** hiện là khuyến cáo Class I (ESC 2023 / Bộ Y tế) kết hợp lợi tiểu kiểm soát sung huyết và điều trị triệt để bệnh đồng mắc (THA, rung nhĩ, béo phì, ĐTĐ, thiếu sắt).
2. **Thiết bị & Can thiệp (HFrEF sau ≥ 3 tháng điều trị nội khoa tối ưu):**
   - **ICD (Máy phá rung tự động):** Khi $LVEF \le 35\%$ (NYHA II–III) để dự phòng đột tử do loạn nhịp thất.
   - **CRT (Tái đồng bộ tim):** Khi $LVEF \le 35\%$, nhịp xoang, **block nhánh trái hoàn toàn với QRS ≥ 150 ms**.

> [!IMPORTANT]
> **Clinical Decision Point — Creatinin tăng nhẹ sau khởi trị ACEi/ARNI hoặc SGLT2i có phải ngừng thuốc ngay không?**
> **KHÔNG!** Cả ACEi/ARNI (giãn tiểu động mạch đi) và SGLT2i (phản xạ cầu – ống thận co tiểu động mạch đến) đều làm giảm nhẹ áp lực lọc cầu thận ban đầu — đây chính là cơ chế **bảo vệ cầu thận lâu dài**. Mức tăng creatinin **< 30%** (hoặc giảm eGFR < 25%) sau khởi trị là **chấp nhận được** và không cần ngừng thuốc nếu Kali máu ổn định (< 5,5 mmol/L) và bệnh nhân không tụt huyết áp. Chỉ giảm liều/ngừng tạm khi creatinin tăng > 50% hoặc > 266 µmol/L hoặc $K^+ > 5,5\text{ mmol/L}$.

### F. Biến chứng và tiên lượng

- **Biến chứng cấp:** Phù phổi cấp huyết động, sốc tim, đột tử do rung thất/nhanh thất, hội chứng tim – thận cấp, tắc mạch hệ thống (đột quỵ do huyết khối buồng tim/rung nhĩ).
- **Biến chứng mạn:** Suy mòn do tim (*cardiac cachexia*), suy thận mạn tiến triển, tăng áp động mạch phổi thứ phát, xơ gan tim.
- **Yếu tố tiên lượng xấu:** Hạ natri máu ($Na^+ < 135\text{ mmol/L}$ phản ánh hoạt hóa nặng ADH & RAAS), tái nhập viện nhiều lần, NT-proBNP duy trì cao sau điều trị, tụt huyết áp không dung nạp tứ trụ, suy thận nặng.

### G. Đặc điểm ở các đối tượng đặc biệt

- **Bệnh nhân Bệnh thận mạn (CKD):** SGLT2i vẫn dùng an toàn và bảo vệ thận xuống đến eGFR ≥ 20 mL/phút/1,73m²; MRA chống chỉ định khởi trị khi eGFR < 30 hoặc $K^+ > 5,0\text{ mmol/L}$; luôn kiểm tra lại điện giải & creatinin sau 1–2 tuần mỗi lần chỉnh liều.
- **Bệnh nhân Hen phế quản / COPD:** COPD **không phải** chống chỉ định của chẹn beta chọn lọc $\beta_1$ (Bisoprolol, Metoprolol succinate); ngược lại, hen phế quản nặng đang co thắt cần rất thận trọng và tránh chẹn beta không chọn lọc.
- **Phụ nữ mang thai:** **Chống chỉ định tuyệt đối** ACEi, ARB, ARNI, MRA và SGLT2i (gây quái thai, thiểu ối, suy thận thai nhi); chuyển sang nhóm an toàn (Hydralazine + Isosorbide dinitrate, chẹn beta chọn lọc theo hội chẩn Sản – Tim mạch).

### H. Quy trình thực hành lâm sàng (10 bước bệnh phòng)

1. Tiếp nhận → đánh giá ngay SpO₂, nhịp thở, huyết áp, tưới máu ngoại vi (Ấm/Lạnh × Khô/Ẩm).
2. Xử trí cấp cứu ngay nếu phù phổi cấp hoặc tụt huyết áp (oxy/NIV, lợi tiểu TM, giãn mạch nếu HATT > 110 mmHg).
3. Tìm yếu tố thúc đẩy mất bù cấp theo quy tắc **CHAMPIT** (Hội chứng vành cấp, Cơn tăng huyết áp, Loạn nhịp, Nguyên nhân cơ học, Thuyên tắc phổi, Nhiễm trùng, Chèn ép tim) + kiểm tra tuân thủ thuốc/ăn mặn.
4. Làm ECG, X-quang ngực, NT-proBNP, điện giải, creatinin/eGFR, công thức máu, sắt/ferritin.
5. Siêu âm tim xác định chính xác kiểu hình HFrEF / HFmrEF / HFpEF.
6. Điều chỉnh lợi tiểu quai đạt trạng thái đẳng thể tích (theo dõi cân nặng hàng ngày & lượng nước tiểu).
7. Khởi trị sớm đủ **4 nhóm thuốc tứ trụ** (với HFrEF) ở liều thấp ngay trước khi ra viện khi huyết động ổn định.
8. Kiểm tra lại điện giải (K⁺), creatinin, huyết áp và nhịp tim sau 1–2 tuần rồi tăng dần lên liều đích.
9. Kiểm tra thuốc cần **TRÁNH tuyệt đối** ở HFrEF: **NSAIDs** (giữ muối nước, suy thận), **chẹn kênh canxi Non-DHP** (Verapamil/Diltiazem — ức chế co bóp cơ tim), **Thiazolidinediones** (Pioglitazone — giữ nước).
10. Giáo dục người bệnh tự cân mỗi sáng (tăng > 2 kg trong 3 ngày phải liên hệ bác sĩ), tiêm phòng cúm/phế cầu và tái khám định kỳ.

---

## PHẦN 4. BẢNG THUỐC VÀ ĐIỀU TRỊ TRỌNG TÂM

| Tên thuốc / Nhóm | Cơ chế tác dụng | Chỉ định | Liều dùng & Đường dùng | Chống chỉ định | Tác dụng không mong muốn | Tương tác quan trọng | Theo dõi điều trị | Hiệu chỉnh liều (nhóm đặc biệt) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Sacubitril / Valsartan (ARNI)** | Ức chế neprilysin (tăng BNP nội sinh giãn mạch, thải Na⁺) + chẹn thụ thể AT1 | HFrEF (ưu tiên đầu tay thay ACEi theo ESC/BYT) | Uống: khởi đầu 49/51 mg × 2 lần/ngày (hoặc 24/26 mg nếu HA thấp/suy thận); đích 97/103 mg × 2 lần/ngày | Tiền sử phù mạch; dùng chung ACEi (< 36 giờ); thai kỳ; hẹp ĐM thận 2 bên; $K^+ > 5,4$ | Tụt huyết áp, tăng K⁺ máu, tăng creatinin nhẹ, phù mạch (hiếm) | **CẤM dùng cách ACEi < 36 giờ**; tăng K⁺ khi phối hợp MRA/NSAIDs | HA, K⁺, creatinin/eGFR sau 1–2 tuần và mỗi lần tăng liều | Khởi liều thấp 24/26 mg × 2 nếu eGFR < 30, suy gan Child-Pugh B hoặc HATT 95–105 mmHg |
| **Enalapril (ACEi)** | Ức chế men chuyển → giảm Angiotensin II & Aldosterone, giảm tái cấu trúc | HFrEF, HFmrEF (khi chưa dùng ARNI) | Uống: khởi đầu 2,5 mg × 2 lần/ngày; đích 10–20 mg × 2 lần/ngày | Phù mạch, thai kỳ, hẹp ĐM thận 2 bên, $K^+ > 5,5$ | Ho khan (tăng bradykinin), tụt HA, tăng K⁺, suy thận cấp | NSAIDs (giảm hiệu quả + suy thận cấp), thuốc giữ K⁺ | HA, K⁺, creatinin sau 1–2 tuần | Giảm liều khởi đầu ở người cao tuổi, suy thận eGFR < 30 |
| **Bisoprolol (Chẹn beta chọn lọc $\beta_1$)** | Chẹn thụ thể $\beta_1$ cơ tim → giảm nhịp tim, giảm tiêu thụ O₂, chống loạn nhịp & tái cấu trúc | HFrEF ổn định (bắt buộc 1 trong 4 thuốc tứ trụ) | Uống: khởi đầu 1,25 mg/ngày; tăng gấp đôi mỗi ≥ 2 tuần tới đích 10 mg/ngày | Sốc tim, phù phổi cấp chưa ổn định, nhịp chậm < 50 l/p, block AV độ II–III không máy tạo nhịp, hen nặng co thắt | Mệt mỏi, nhịp chậm, tụt HA, nặng lên sung huyết thoáng qua khi mới tăng liều | Verapamil/Diltiazem, Digoxin, Amiodarone (nguy cơ block AV/nhịp chậm nặng) | Nhịp tim (đích 55–65 l/p), HA, dấu hiệu sung huyết mỗi lần chỉnh liều | Khởi liều 1,25 mg và kéo dài khoảng cách tăng liều ở suy gan/thận nặng |
| **Spironolactone (MRA)** | Đối kháng thụ thể Aldosterone ở ống góp → thải Na⁺, giữ K⁺, chống xơ hóa cơ tim | HFrEF (NYHA II–IV), HFmrEF | Uống: khởi đầu 12,5–25 mg/ngày; đích 25–50 mg/ngày | $K^+ > 5,0\text{ mmol/L}$, eGFR < 30 mL/phút/1,73m², bệnh Addison, thai kỳ | **Tăng K⁺ máu**, suy thận, vú to nam giới (đổi sang Eplerenone nếu gặp) | ACEi/ARNI, NSAIDs, Trimethoprim (tăng K⁺ máu đe dọa tính mạng) | K⁺ và creatinin sau 1 tuần, 4 tuần, rồi định kỳ mỗi 3 tháng | Không khởi trị nếu eGFR < 30; giảm nửa liều nếu $K^+$ 5,5–5,9 và ngừng nếu $K^+ \ge 6,0$ |
| **Dapagliflozin / Empagliflozin (SGLT2i)** | Ức chế tái hấp thu glucose + Na⁺ ở ống lượn gần → lợi tiểu thẩm thấu, giảm tiền/hậu tải, tối ưu chuyển hóa cơ tim | **Toàn bộ phổ suy tim (HFrEF, HFmrEF, HFpEF)** dù có hay không có ĐTĐ | Uống: 10 mg × 1 lần/ngày (không cần chỉnh liều tăng dần) | ĐTĐ típ 1, tiền sử DKA tái phát, nhiễm toan ceton, eGFR < 20 mL/phút (đối chiếu hướng dẫn cụ thể từng thuốc) | Nhiễm nấm sinh dục/tiết niệu, giảm thể tích nhẹ, DKA đường huyết bình thường (hiếm) | Phối hợp lợi tiểu quai có thể cần giảm nhẹ liều lợi tiểu nếu khô quá mức | Thể tích tuần hoàn, dấu hiệu nhiễm trùng tiết niệu, eGFR (chấp nhận giảm nhẹ ban đầu) | Không cần chỉnh liều từ eGFR ≥ 20 (Empagliflozin) / ≥ 25 (Dapagliflozin); ngừng tạm khi ốm nặng/nhịn ăn phẫu thuật |
| **Furosemide (Lợi tiểu quai)** | Ức chế đồng vận chuyển $Na^+-K^+-2Cl^-$ nhánh lên quai Henle → thải nước và điện giải mạnh | **Giảm triệu chứng sung huyết** ở mọi kiểu hình suy tim | Uống 20–40 mg/ngày (điều chỉnh theo đáp ứng); tiêm TM khi mất bù cấp (liều TM tương đương 1–2,5 lần liều uống hàng ngày) | Vô niệu không đáp ứng, giảm thể tích tuần hoàn nặng, hạ K⁺/Na⁺ nặng | Hạ K⁺, hạ Mg²⁺, hạ Na⁺, tăng acid uric (khởi phát gút), độc tai (liều TM rất cao) | **NSAIDs** làm mất tác dụng lợi tiểu; Aminoglycoside (tăng độc tai); Digoxin (hạ K⁺ gây ngộ độc Digoxin) | Cân nặng hàng ngày, lượng nước tiểu, K⁺, Na⁺, creatinin | Suy thận nặng cần liều cao hơn để đạt ngưỡng bài tiết vào lòng ống thận (đối chiếu phác đồ thực hành) |

---

## PHẦN 5. SƠ ĐỒ VÀ THUẬT TOÁN RA QUYẾT ĐỊNH

\`\`\`mermaid
flowchart TD
    A["Nghi ngờ Suy tim (Khó thở, phù, mệt, T3, JVP tăng)"] --> B["ECG 12 chuyển đạo + NT-proBNP / BNP"]
    B --> C{"NT-proBNP >= 125 pg/mL (hoặc BNP >= 35 pg/mL)?"}
    C -- "Không (Thấp dưới ngưỡng)" --> D["Ít khả năng suy tim — Tìm nguyên nhân khác (lưu ý béo phì âm tính giả)"]
    C -- "Có (Tăng trên ngưỡng)" --> E["Siêu âm tim qua thành ngực xác định LVEF & cấu trúc"]
    E --> F{"Phân loại kiểu hình theo LVEF"}
    F -- "HFrEF (LVEF <= 40%)" --> G["Khởi trị sớm TỨ TRỤ: ARNI/ACEi + Chẹn beta + MRA + SGLT2i + Lợi tiểu nếu ứ dịch"]
    F -- "HFmrEF (41-49%)" --> H["SGLT2i + Lợi tiểu nếu ứ dịch + Cân nhắc ARNI/ACEi, Chẹn beta, MRA"]
    F -- "HFpEF (LVEF >= 50%)" --> I["SGLT2i (Class I) + Lợi tiểu giảm sung huyết + Điều trị triệt để bệnh đồng mắc"]
    G --> J["Theo dõi K+, eGFR, HA sau 1-2 tuần & Tăng dần lên liều đích"]
    J --> K{"Sau >= 3 tháng tối ưu: LVEF vẫn <= 35%?"}
    K -- "Có" --> L["Đánh giá chỉ định ICD (dự phòng đột tử) và CRT (nếu LBBB, QRS >= 150 ms)"]
    K -- "Không" --> M["Duy trì lâu dài tứ trụ (KHÔNG ngừng thuốc dù EF cải thiện!)"]
\`\`\`

**Cách đọc sơ đồ & ý nghĩa lâm sàng:** Thuật toán bám sát trình tự thực hành tại phòng khám Tim mạch — dùng NT-proBNP làm bước sàng lọc loại trừ trước khi siêu âm tim phân tầng kiểu hình, sau đó tách nhánh điều trị dựa trên LVEF và luôn gắn bước theo dõi điện giải – chức năng thận và đánh giá ICD/CRT sau 3 tháng.

---

## PHẦN 6. CA LÂM SÀNG MINH HỌA & THE CLINICAL TAKE-HOME

**Diễn biến theo thời gian:**
- *Giai đoạn 1 (Phòng khám, 08:00):* Nam 66 tuổi, tiền sử nhồi máu cơ tim thành trước 18 tháng trước (tự ý bỏ thuốc 2 tháng nay), đến khám vì khó thở khi đi bộ 50 m, đêm phải ngồi dậy thở, phù 2 mắt cá chân. Sinh hiệu: Mạch 98 l/p, HA 128/78 mmHg, SpO₂ 95% khí trời, nhịp thở 20 l/p. Khám: tĩnh mạch cổ nổi nhẹ, ran ẩm ít hai đáy phổi, chi ấm. *(Hiện biết: triệu chứng ứ huyết rõ, tưới máu còn tốt — kiểu hình **Ấm – Ẩm**, không sốc. Chưa biết: LVEF hiện tại, chức năng thận, điện giải K⁺ và căn nguyên thúc đẩy).*
- *Giai đoạn 2 (09:00 – Có ECG & Xét nghiệm máu):* ECG nhịp xoang 96 l/p, sóng Q sâu từ V1–V4, QRS 110 ms. NT-proBNP = **2.450 pg/mL**, Creatinin = 102 µmol/L (eGFR 64 mL/phút), $K^+ = 4,3\text{ mmol/L}$, $Na^+ = 137\text{ mmol/L}$, Hb = 128 g/L, Ferritin = 68 ng/mL, TSAT = 16%.
- *Giai đoạn 3 (10:30 – Có Siêu âm tim):* Giảm vận động nặng thành trước – vách liên thất, buồng thất trái giãn ($LVIDd = 61\text{ mm}$), **$LVEF = 32\%$**, hở hai lá thứ phát mức độ nhẹ – vừa. *(Dữ kiện mới chốt kiểu hình **HFrEF thiếu máu cơ tim**, eGFR & K⁺ hoàn toàn an toàn để khởi trị đầy đủ tứ trụ, đồng thời phát hiện **thiếu sắt chức năng**!).*

**Phân tích 9 bước chuẩn lâm sàng:**
1. **Tóm tắt vấn đề:** Nam 66 tuổi, tiền sử NMCT cũ bỏ trị, vào viện vì hội chứng sung huyết phổi và hệ thống (NYHA III), huyết động ổn định (Ấm – Ẩm).
2. **Xác định hội chứng:** Hội chứng suy tim toàn bộ mất bù bán cấp trên nền bệnh tim thiếu máu cục bộ.
3. **Chẩn đoán ưu tiên:** Suy tim mạn tính có phân suất tống máu giảm (HFrEF, LVEF 32%) NYHA III do bệnh mạch vành, giai đoạn mất bù do bỏ trị.
4. **Chẩn đoán phân biệt:** Đợt cấp COPD, hội chứng mạch vành cấp tái phát (cần loại trừ nếu có đau ngực/ST thay đổi/Troponin động học), suy thận mạn quá tải dịch.
5. **Lựa chọn xét nghiệm & lý do:** ECG (tìm thiếu máu cục bộ mới/loạn nhịp), NT-proBNP (chứng thực tăng áp lực đổ đầy), siêu âm tim (xác định LVEF và bệnh van), eGFR – K⁺ – Ferritin/TSAT (an toàn khởi trị tứ trụ và tìm thiếu sắt).
6. **Diễn giải kết quả:** NT-proBNP 2.450 pg/mL + LVEF 32% khẳng định HFrEF; eGFR 64 và K⁺ 4,3 cho phép khởi trị đầy đủ ARNI + MRA + SGLT2i; Ferritin < 100 ng/mL xác định thiếu sắt cần bổ sung sắt đường tĩnh mạch để cải thiện triệu chứng.
7. **Chẩn đoán xác định:** Suy tim mạn HFrEF (LVEF 32%) NYHA III do bệnh động mạch vành sau NMCT cũ, kèm thiếu sắt.
8. **Lựa chọn xử trí cụ thể:**
   - Giảm sung huyết: Furosemide 40 mg/ngày (chỉnh giảm dần khi hết phù/hết ran ẩm).
   - Khởi trị sớm **Tứ trụ HFrEF:** Sacubitril/Valsartan 49/51 mg × 2 lần/ngày (bệnh nhân đã bỏ ACEi 2 tháng nên không cần chờ 36 giờ), Bisoprolol 1,25 mg/ngày (tăng dần mỗi 2 tuần), Spironolactone 25 mg/ngày, Dapagliflozin 10 mg/ngày.
   - Điều trị nền mạch vành (Aspirin + Statin cường độ cao) và bổ sung sắt tĩnh mạch (Ferric carboxymaltose theo phác đồ).
9. **Theo dõi và tiên lượng:** Tái khám sau 1–2 tuần kiểm tra HA, nhịp tim, K⁺, creatinin và cân nặng; tăng dần liều tứ trụ lên đích; siêu âm tim đánh giá lại sau ≥ 3 tháng để xem xét chỉ định ICD nếu LVEF vẫn ≤ 35%.

### THE CLINICAL TAKE-HOME — Những điều bác sĩ nội trú phải mang theo
- **4 cơ chế phải hiểu:** Suy tim là vòng xoắn thần kinh – thể dịch (RAAS + giao cảm → tái cấu trúc); khó thở nằm do tăng LVEDP truyền ngược mao mạch phổi; HFpEF suy do thất cứng tăng áp lực đổ đầy dù EF ≥ 50%; lợi tiểu chỉ rút dịch triệu chứng, không giảm tử vong.
- **4 quyết định phải làm đúng:** Khởi sớm Tứ trụ ở HFrEF; dùng SGLT2i xuyên suốt cả HFrEF/HFmrEF/HFpEF; luôn chờ **≥ 36 giờ** khi chuyển từ ACEi sang ARNI; không ngừng thuốc khi EF đã cải thiện (HFimpEF).
- **Dấu hiệu cấm bỏ sót:** Kiểu hình Lạnh – Ẩm (sốc tim) và yếu tố thúc đẩy CHAMPIT.
- **Sai lầm hay mất điểm:** Kê NSAIDs hoặc Verapamil/Diltiazem ở HFrEF; hoảng loạn ngừng ACEi/ARNI/SGLT2i khi creatinin chỉ tăng nhẹ < 30%.

---

## PHẦN 7. TÀI LIỆU THAM KHẢO VÀ ĐỐI CHIẾU HƯỚNG DẪN

1. **Bộ Y tế Việt Nam:** *Hướng dẫn chẩn đoán và điều trị Suy tim cấp và mạn* — Đồng bộ cao với ESC, khuyến cáo khởi trị sớm tứ trụ cho HFrEF và SGLT2i cho HFpEF.
2. **Trường Đại học Y Hà Nội:** *Bài giảng Bệnh học Nội khoa (Tim mạch)* — Chuẩn hóa tiếp cận triệu chứng lâm sàng, phân độ NYHA và chẩn đoán phân biệt.
3. **Viện Tim mạch Quốc gia – Bệnh viện Bạch Mai / Hội Tim mạch học Việt Nam (VNHA):** *Khuyến cáo về chẩn đoán và điều trị Suy tim* — Hướng dẫn thực hành chỉnh liều tứ trụ và theo dõi tại tuyến chuyên sâu.
4. **European Society of Cardiology (ESC):** *ESC Guidelines for the diagnosis and treatment of acute and chronic heart failure (2021 & Focused Update 2023)* — Nâng khuyến cáo SGLT2i lên Class I cho toàn bộ phổ EF (kể cả HFmrEF và HFpEF) và nhấn mạnh khởi trị sớm trước xuất viện.
5. **AHA / ACC / HFSA:** *Guideline for the Management of Heart Failure (2022)* — Đối chiếu phân giai đoạn A–D (nhấn mạnh phòng ngừa tiền suy tim giai đoạn A–B) song song với phân loại LVEF của ESC.`,

  '085': `# Nhiễm khuẩn huyết và sốc nhiễm khuẩn

## PHẦN 1. ĐỊNH VỊ BÀI HỌC VÀ LIÊN KẾT CHƯƠNG TRÌNH

- **STT chính thức:** 085
- **Mã bài chính thức:** \`M11.01\`
- **Tên bài:** Nhiễm khuẩn huyết và sốc nhiễm khuẩn
- **Module chính:** \`M11\` – Truyền nhiễm
- **Vị trí trong chương trình đào tạo:** Đây là một trong những cấp cứu nội khoa – hồi sức có tỷ lệ tử vong cao nhất (25–45% nếu sốc nhiễm khuẩn), nơi **mỗi giờ chậm trễ kháng sinh hoặc hồi sức huyết động làm tăng trực tiếp tỷ lệ tử vong**. Bài học kết nối trực tiếp Truyền nhiễm, Hồi sức cấp cứu và Dược lý kháng sinh.
- **Các bài liên kết chéo trong chương trình 321 bài:**
  - Nền tảng cơ sở (\`M01\`): STT 025 (\`M01.25\` – Sinh lý hệ tim mạch), STT 028 (\`M01.28\` – Sinh lý đông cầm máu), STT 060–061 (\`M01.60\`, \`M01.61\` – Kháng sinh), STT 064 (\`M01.64\` – Thuốc giống giao cảm).
  - Hồi sức cấp cứu (\`M17\`): STT 083 (\`M17.02\` – Hồi sức dịch, oxy liệu pháp), STT 084 (\`M17.03\` – Tiếp cận và phân loại sốc), STT 093 (\`M17.11\` – Toan chuyển hóa và khí máu động mạch).

---

## PHẦN 2. MỤC TIÊU HỌC TẬP

### 2.1. Kiến thức nền tảng và bệnh học
- Phân tích được cơ chế sinh lý bệnh của **rối loạn đáp ứng vật chủ** trong nhiễm khuẩn huyết (giãn mạch phân bố, tăng tính thấm mao mạch, rối loạn vi tuần hoàn, đông máu rải rác trong lòng mạch DIC và rối loạn chức năng ty thể).
- Nắm vững định nghĩa **Sepsis-3** (SOFA tăng ≥ 2 điểm) và tiêu chuẩn **Sốc nhiễm khuẩn** (cần vận mạch giữ MAP ≥ 65 mmHg + Lactat > 2 mmol/L dù đã hồi sức dịch đầy đủ).

### 2.2. Kỹ năng tiếp cận, khám và diễn giải cận lâm sàng
- Nhận diện nhanh dấu hiệu giảm tưới máu mô (da nổi vân tím, CRT kéo dài, lú lẫn, thiểu niệu) và diễn giải chính xác **Lactat máu động mạch, cấy máu, khí máu, Procalcitonin và điểm SOFA**.

### 2.3. Năng lực ra quyết định lâm sàng và xử trí
- Thực hiện chính xác **Gói 1 giờ (Hour-1 Bundle)** của Surviving Sepsis Campaign (SSC): đo lactat → cấy máu → kháng sinh phổ rộng đường tĩnh mạch → bù dịch tinh thể cân bằng → **Noradrenaline** sớm giữ MAP ≥ 65 mmHg + kiểm soát ổ nhiễm khuẩn.
- Biết cách đánh giá đáp ứng dịch động (không truyền dịch mù quáng gây phù phổi!) và xử trí sốc kháng trị (Vasopressin, Hydrocortisone).

**Sau khi hoàn thành bài này, người học cần làm được gì khi gặp người bệnh thực tế?**
Khi đứng trước một bệnh nhân sốt (hoặc hạ thân nhiệt!), tụt huyết áp và thở nhanh lúc 2 giờ sáng tại phòng cấp cứu, bạn phải lập tức hành động đúng thứ tự ưu tiên trong 60 phút vàng: lấy cấy máu mà không làm chậm kháng sinh, truyền đúng dịch tinh thể, khởi động Noradrenaline sớm và truy tìm ổ nhiễm khuẩn để dẫn lưu/can thiệp ngay.

---

## PHẦN 3. BÀI GIẢNG LÝ THUYẾT CHUYÊN SÂU

*Tình huống mở đầu từ Khoa Cấp cứu:* Nữ 72 tuổi, đái tháo đường típ 2, vào viện vì sốt rét run 39,2°C, đau hông lưng phải và lơ mơ từ chiều. Mạch 124 lần/phút, huyết áp 82/46 mmHg, nhịp thở 28 lần/phút, SpO₂ 94%, đầu chi ấm nhưng da đầu gối bắt đầu nổi vân tím, thời gian đổ đầy mao mạch (CRT) 4 giây.

Hãy suy nghĩ như bác sĩ hồi sức trước 3 câu hỏi bản chất:
1. **Tại sao trong sốc nhiễm khuẩn giai đoạn sớm, huyết áp tụt sâu nhưng tay chân bệnh nhân có thể vẫn ấm ("sốc ấm")?** Khác với sốc giảm thể tích hay sốc tim (co mạch mạnh nên chi lạnh toát), sốc nhiễm khuẩn là **sốc phân bố (distributive shock)**: nội độc tố vi khuẩn kích hoạt sản xuất ồ ạt **Nitric Oxide (NO)** qua men iNOS làm **giãn toàn bộ tiểu động mạch hệ thống** (giảm mạnh sức cản mạch hệ thống – SVR). Cung lượng tim giai đoạn đầu có thể bình thường hoặc tăng bù trừ, nhưng máu chảy "tắt" qua các shunt vi tuần hoàn mà không trao đổi được oxy tại tế bào!
2. **Tại sao bệnh nhân không hề mất máu ra ngoài nhưng vẫn rơi vào tình trạng thiếu hụt thể tích tuần hoàn nghiêm trọng?** Vì cơn bão cytokine (TNF-α, IL-1β, IL-6) phá hủy lớp **glycocalyx nội mô**, gây **tăng tính thấm mao mạch toàn thân**: huyết tương thoát ồ ạt ra khoảng kẽ (giảm thể tích nội mạch tương đối và tuyệt đối). Đây là lý do tại sao phải vừa bù dịch tinh thể vừa dùng thuốc co mạch (Noradrenaline), nhưng lại **cấm truyền dịch quá mức** vì dịch sẽ rò thẳng vào phổi gây ARDS!
3. **Tại sao Lactat tăng > 2 mmol/L ngay cả khi SpO₂ 95%?** Vì ở cấp độ tế bào, giảm tưới máu vi tuần hoàn + rối loạn chức năng ty thể + kích thích giao cảm mạnh (glycolysis hiếu khí qua thụ thể $\beta_2$) đẩy chuyển hóa sang đường phân yếm khí sinh acid lactic. Do đó, **tốc độ thanh thải lactat** là thước đo sống còn phản ánh liệu hồi sức có thực sự cứu được tế bào hay chưa.

### A. Nền tảng khoa học cơ sở ứng dụng

- **Huyết áp trung bình ($MAP = CO \times SVR$):** Trong sốc nhiễm khuẩn, $SVR$ sụt giảm thảm họa do giãn mạch phụ thuộc NO và mất đáp ứng với catecholamine nội sinh. Mục tiêu tối thiểu **$MAP \ge 65\text{ mmHg}$** là ngưỡng tự điều hòa tối thiểu để duy trì tưới máu não, vành và cầu thận.
- **Lớp Glycocalyx nội mô & Hệ đông máu:** Khi glycocalyx bong tróc, yếu tố mô (*Tissue Factor*) bộc lộ kích hoạt con đường đông máu ngoại sinh tạo vi huyết khối rải rác trong mao mạch (**DIC**), làm tắc nghẽn vi tuần hoàn và dẫn tới **suy đa tạng (MODS)** — đặc biệt là tổn thương thận cấp (AKI), ARDS, bệnh não do nhiễm khuẩn và giảm tiểu cầu.

### B. Tổng quan bệnh học và cơ chế bệnh sinh

- **Định nghĩa chuẩn Sepsis-3 (SSC 2021 & Bộ Y tế VN):**
  - **Nhiễm khuẩn huyết (Sepsis):** Tình trạng rối loạn chức năng cơ quan đe dọa tính mạng do đáp ứng mất điều hòa của vật chủ đối với nhiễm khuẩn, được xác định lâm sàng khi **điểm SOFA tăng cấp tính ≥ 2 điểm** so với nền (gắn liền nguy cơ tử vong nội viện > 10%).
  - **Sốc nhiễm khuẩn (Septic Shock):** Phân nhóm nặng nhất của nhiễm khuẩn huyết có rối loạn tuần hoàn và chuyển hóa tế bào sâu sắc, xác định khi có ĐỒNG THỜI 2 tiêu chí dù đã hồi sức dịch đầy đủ:
    1. Cần dùng **thuốc vận mạch** để duy trì **$MAP \ge 65\text{ mmHg}$**.
    2. **Lactat huyết thanh > 2 mmol/L** (> 18 mg/dL).
- **Ổ nhiễm khuẩn thường gặp nhất:** Hô hấp (viêm phổi ~40–50%), ổ bụng (viêm đường mật, viêm phúc mạc, áp xe gan), đường tiết niệu (viêm thận bể thận tắc nghẽn do sỏi!), da – mô mềm và nhiễm khuẩn liên quan catheter.

### C. Tiếp cận lâm sàng

1. **Dấu hiệu cảnh báo sớm (Sàng lọc nhanh):**
   - Thang điểm **NEWS2 / SIRS / qSOFA** (Nhịp thở ≥ 22 l/p, Rối loạn ý thức GCS < 15, HATT ≤ 100 mmHg). *Lưu ý cập nhật SSC 2021:* **KHÔNG dùng qSOFA làm công cụ sàng lọc duy nhất** vì độ nhạy thấp dễ bỏ sót giai đoạn sớm; hãy phối hợp đánh giá lâm sàng toàn diện và **SOFA đầy đủ** (6 hệ cơ quan: Hô hấp $PaO_2/FiO_2$, Đông máu tiểu cầu, Gan bilirubin, Tim mạch MAP/vận mạch, Thần kinh GCS, Thận creatinin/nước tiểu).
2. **Đánh giá tưới máu mô tại giường:**
   - **Thời gian đổ đầy mao mạch (CRT > 3 giây)** ở đầu ngón tay — thử nghiệm **ANDROMEDA-SHOCK** chứng minh hồi sức định hướng theo bình thường hóa CRT có giá trị ngang bằng thậm chí giảm quá tải dịch hơn theo dõi lactat đơn thuần!
   - **Da nổi vân tím (*mottling score*)** quanh khớp gối, lượng nước tiểu (< 0,5 mL/kg/giờ), tri giác chậm chạp/kích thích.

> [!WARNING]
> **RED FLAGS — Tình huống tối khẩn cấp (Cần hành động trong phút đầu tiên):**
> - **Hạ thân nhiệt (< 36°C)** ở người già/suy giảm miễn dịch kèm tụt huyết áp → tiên lượng còn nặng hơn cả sốt cao!
> - **Tắc nghẽn đường mật (Tam chứng Charcot / Ngũ chứng Reynolds) hoặc thận ứ nước nhiễm trùng do sỏi niệu quản** → kháng sinh đơn thuần KHÔNG cứu được bệnh nhân; phải **giải áp dẫn lưu cấp cứu (ERCP / đặt sonde JJ / dẫn lưu thận qua da)** sớm nhất có thể!

### D. Chẩn đoán

1. **Tư duy chỉ định xét nghiệm theo câu hỏi lâm sàng:**
   - **Lactat máu động mạch/tĩnh mạch (làm ngay trong giờ đầu):** Trả lời câu hỏi *"Tế bào có đang thiếu oxy mô không?"* — Nếu > 2 mmol/L phải đo lại mỗi 2–4 giờ để theo dõi xu hướng giảm (thanh thải lactat).
   - **Cấy máu ít nhất 2 bộ (hiếu khí + kỵ khí, từ 2 vị trí riêng biệt) TRƯỚC khi tiêm kháng sinh:** Trả lời câu hỏi *"Tác nhân gây bệnh và kháng sinh đồ là gì để xuống thang?"*. **Quy tắc sống còn:** Tuyệt đối **KHÔNG được trì hoãn liều kháng sinh đầu tiên quá 45 phút** chỉ vì chờ lấy cấy máu hoặc chờ chọc dò!
   - **Khí máu động mạch:** Đánh giá toan chuyển hóa tăng khoảng trống anion (toan lactic) và chỉ số $PaO_2/FiO_2$ phát hiện sớm ARDS.
   - **Công thức máu, đông máu (PT, Fibrinogen, D-dimer), Bilirubin, Creatinin:** Tính chính xác điểm **SOFA** và tầm soát sớm **DIC**.
   - **Chẩn đoán hình ảnh truy tìm ổ nhiễm (Siêu âm ổ bụng/thận tại giường, X-quang/CT ngực – bụng):** Chỉ định ngay khi ổn định bước đầu để xác định ổ cần phẫu thuật/dẫn lưu kiểm soát nguồn.
   - **Procalcitonin (PCT):** Giá trị lớn nhất KHÔNG phải để quyết định *bắt đầu* kháng sinh (vẫn phải bắt đầu theo lâm sàng), mà để **hỗ trợ quyết định ngừng / xuống thang kháng sinh an toàn** khi lâm sàng cải thiện và PCT giảm > 80% hoặc < 0,5 ng/mL.

2. **Bảng Chẩn đoán phân biệt 4 loại Sốc tại phòng cấp cứu:**

| Đặc điểm | Sốc nhiễm khuẩn (Phân bố) | Sốc giảm thể tích | Sốc tim | Sốc tắc nghẽn (PE / Ép tim / TKMP áp lực) |
| :--- | :--- | :--- | :--- | :--- |
| **Áp lực tĩnh mạch trung tâm (CVP / JVP)** | Thấp / Bình thường | **Rất thấp (xẹp)** | **Tăng cao** | **Tăng cao** |
| **Sức cản mạch hệ thống (SVR)** | **Giảm mạnh** | Tăng mạnh (co mạch) | Tăng mạnh (co mạch) | Tăng mạnh |
| **Cung lượng tim (CO)** | Tăng (sớm) / Giảm (muộn) | Giảm | **Giảm nặng** | Giảm nặng |
| **Nhiệt độ đầu chi** | **Ấm (giai đoạn sớm)**, nổi vân tím | Lạnh, vã mồ hôi | Lạnh, ẩm, tĩnh mạch cổ nổi | Lạnh, tĩnh mạch cổ nổi, dấu hiệu đặc hiệu (lệch khí quản/tiếng tim mờ) |
| **Siêu âm tại giường (RUSH)** | Tim tăng động (sớm) hoặc giảm động, IVC xẹp/dao động | Tim tăng động trống buồng, IVC xẹp hoàn toàn | Thất trái giãn co bóp kém, phổi đầy B-lines | Thất phải giãn (PE), tràn dịch ép thất phải (Tamponade), mất trượt màng phổi (TKMP) |

*Phân tích giá trị phân biệt cao nhất:* **Siêu âm cấp cứu tại giường (giao thức RUSH: Tim – IVC – Phổi – Ổ bụng)** kết hợp đánh giá **JVP và nhiệt độ chi** cho phép phân tách ngay sốc nhiễm khuẩn khỏi sốc tim và sốc tắc nghẽn chỉ trong 2 phút, tránh thảm họa truyền 30 mL/kg dịch cho một bệnh nhân đang sốc tim!

### E. Điều trị

1. **Gói 1 giờ (Hour-1 Bundle – SSC 2021 & Bộ Y tế VN):**
   - **Bước 1 – Đo Lactat máu** (đo lại nếu > 2 mmol/L).
   - **Bước 2 – Cấy máu ≥ 2 bộ** trước kháng sinh (không làm chậm kháng sinh).
   - **Bước 3 – Kháng sinh kinh nghiệm phổ rộng đường tĩnh mạch:**
     - **Sốc nhiễm khuẩn hoặc khả năng cao nhiễm khuẩn huyết:** Dùng ngay **trong vòng 1 giờ**!
     - Chọn phác đồ theo ổ nhiễm nghi ngờ, nguy cơ vi khuẩn đa kháng (MDR/ESBL/MRSA/Pseudomonas) và dịch tễ bệnh viện (vd: **Carbapenem** [Meropenem/Imipenem] hoặc **Piperacillin-Tazobactam / Cefepime**, phối hợp **Vancomycin** nếu nghi MRSA/catheter; tối ưu hóa PK/PD bằng liều nạp đủ và truyền kéo dài beta-lactam).
   - **Bước 4 – Hồi sức dịch tinh thể cân bằng (Ringer Lactate / Plasma-Lyte):**
     - **Clinical Decision Point:** Khuyến nghị **30 mL/kg dịch tinh thể trong 3 giờ đầu** nếu có hạ huyết áp hoặc lactat ≥ 4 mmol/L (cá thể hóa thận trọng ở bệnh nhân suy tim nặng/ARDS).
     - **Ưu tiên dịch tinh thể cân bằng hơn NaCl 0,9%** (tránh toan chuyển hóa tăng clo và tổn thương thận cấp). **CHỐNG CHỈ ĐỊNH TUYỆT ĐỐI dung dịch keo HES (Hydroxyethyl starch)** vì làm tăng suy thận cấp và tử vong!
     - Sau liều dịch ban đầu, **chỉ truyền thêm dịch khi có bằng chứng đáp ứng dịch động** (nghiệm pháp nâng chân thụ động PLR, biến thiên áp lực mạch PPV/SVV, siêu âm IVC/VTI).
   - **Bước 5 – Khởi động thuốc vận mạch sớm:**
     - **Lựa chọn đầu tay (Class I): NORADRENALINE (Norepinephrine)** giữ **$MAP \ge 65\text{ mmHg}$**. Có thể khởi truyền tạm thời qua đường tĩnh mạch ngoại vi lớn trong khi chờ đặt catheter tĩnh mạch trung tâm để không trì hoãn nâng huyết áp!
     - **Thuốc bậc 2 khi sốc kháng trị** (Noradrenaline tăng đến 0,25–0,5 µg/kg/phút chưa đạt MAP ≥ 65): **Thêm Vasopressin** (liều cố định 0,03 đơn vị/phút) thay vì đẩy Noradrenaline lên quá cao; thêm **Hydrocortisone 200 mg/ngày TM** (50 mg mỗi 6 giờ hoặc truyền liên tục) khi nhu cầu vận mạch vẫn cao liên tục ≥ 4 giờ.
     - Thêm **Dobutamine** (hoặc chuyển Adrenaline) chỉ khi có bằng chứng giảm co bóp cơ tim kèm giảm tưới máu dai dẳng dù đủ dịch và MAP.
2. **Kiểm soát ổ nhiễm khuẩn (Source Control):** Rút catheter nhiễm khuẩn, dẫn lưu áp xe, giải áp đường mật/đường niệu tắc nghẽn, cắt lọc mô hoại tử càng sớm càng tốt (lý tưởng trong 6–12 giờ).

### F. Biến chứng và tiên lượng

- **ARDS:** Thở máy bảo vệ phổi với thể tích khí lưu thông thấp (**6 mL/kg cân nặng lý tưởng**), giữ áp lực bình nguyên $P_{plat} \le 30\text{ cmH}_2\text{O}$.
- **Tổn thương thận cấp (AKI):** Duy trì MAP đủ, tránh thuốc độc thận (aminoglycoside kéo dài, cản quang không cần thiết), lọc máu liên tục (CRRT) khi có chỉ định cấp cứu (tăng K⁺ kháng trị, toan nặng, quá tải dịch vô niệu).
- **DIC & Chảy máu tiêu hóa do stress:** Dự phòng loét dạ dày (PPI) và dự phòng huyết khối tĩnh mạch sâu (LMWH/UFH) khi không có chống chỉ định.

### G. Đặc điểm ở các đối tượng đặc biệt

- **Người cao tuổi / Suy giảm miễn dịch / Giảm bạch cầu hạt:** Thường không sốt cao mà biểu hiện bằng **hạ thân nhiệt, lú lẫn đột ngột, thở nhanh hoặc té ngã**; phải bao phủ sớm *Pseudomonas aeruginosa* nếu sốt giảm bạch cầu hạt.
- **Bệnh nhân Suy tim nặng / Bệnh thận mạn giai đoạn cuối:** Không đổ máy móc 30 mL/kg một lần mà chia thành các bolus nhỏ 250–500 mL, đánh giá lại phổi (B-lines trên siêu âm) và đáp ứng dịch sau mỗi bolus, khởi động Noradrenaline sớm hơn.
- **Phụ nữ mang thai:** Đánh giá song song huyết động mẹ và tim thai; ưu tiên nghi ngờ nhiễm khuẩn đường tiết niệu, viêm màng ối hoặc nhiễm khuẩn hậu sản; tránh kháng sinh gây độc thai (Fluoroquinolone, Tetracycline, Aminoglycoside kéo dài).

### H. Quy trình thực hành lâm sàng (10 bước Cấp cứu – ICU)

1. Nhận diện nhanh (0–5 phút): Sốt/hạ thân nhiệt + HA tụt/thở nhanh/lơ mơ/CRT > 3s → bật báo động **Code Sepsis**.
2. Đảm bảo đường thở & Oxy (giữ SpO₂ 92–96%), đặt 2 đường truyền tĩnh mạch ngoại vi cỡ lớn (16–18G).
3. Lấy máu đồng thời: 2 bộ cấy máu + Khí máu động mạch & Lactat + CTM, sinh hóa, đông máu.
4. Tiêm ngay **liều nạp kháng sinh phổ rộng tĩnh mạch trong vòng 1 giờ** (ưu tiên truyền kháng sinh phổ rộng nhất trước nếu chỉ có 1 đường truyền).
5. Bù dịch tinh thể cân bằng (Ringer Lactate) theo mục tiêu 30 mL/kg trong 3 giờ đầu (đánh giá sát tim phổi).
6. Nếu MAP vẫn < 65 mmHg (hoặc tụt HA sâu đe dọa ngừng tim ngay từ đầu) → **khởi động ngay Noradrenaline** (không chờ đổ hết 30 mL/kg mới dùng vận mạch!).
7. Siêu âm tại giường (RUSH) truy tìm ổ nhiễm khuẩn và đánh giá đáp ứng dịch động.
8. Hội chẩn Ngoại/Tiết niệu/Can thiệp để **giải áp/dẫn lưu ổ nhiễm khuẩn** sớm.
9. Theo dõi giờ thứ 2–6: Đo lại Lactat, CRT, nước tiểu (đích ≥ 0,5 mL/kg/giờ); nếu cần liều cao Noradrenaline → thêm Vasopressin + Hydrocortisone.
10. Sau 48–72 giờ: Có kết quả cấy máu & kháng sinh đồ → **bắt buộc xuống thang kháng sinh** phù hợp để giảm kháng thuốc.

---

## PHẦN 4. BẢNG THUỐC VÀ ĐIỀU TRỊ TRỌNG TÂM

| Tên thuốc / Nhóm | Cơ chế tác dụng | Chỉ định | Liều dùng & Đường dùng | Chống chỉ định | Tác dụng không mong muốn | Tương tác quan trọng | Theo dõi điều trị | Hiệu chỉnh liều (nhóm đặc biệt) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Noradrenaline (Norepinephrine)** | Chủ vận mạnh thụ thể $\alpha_1$ (co mạch tăng SVR) + chủ vận nhẹ $\beta_1$ | **Vận mạch đầu tay (Class I)** trong sốc nhiễm khuẩn | Truyền TM liên tục: khởi đầu 0,05–0,1 µg/kg/phút, chỉnh liều đạt **MAP ≥ 65 mmHg** (thường 0,05–1,0 µg/kg/phút) | Không có chống chỉ định tuyệt đối trong sốc đe dọa tính mạng (tránh dùng đơn độc khi chưa bù dịch giảm thể tích) | Co mạch ngoại vi quá mức, hoại tử mô nếu thoát mạch, loạn nhịp tim, tăng hậu tải | Thuốc ức chế MAO, chống trầm cảm 3 vòng (tăng mạnh đáp ứng tăng HA) | HA động mạch xâm lấn (MAP), nhịp tim, CRT, nước tiểu, vị trí đường truyền | Chỉnh liều hoàn toàn theo đáp ứng MAP; nếu liều ≥ 0,25–0,5 µg/kg/phút cân nhắc thêm Vasopressin |
| **Vasopressin** | Kích thích thụ thể $V_1$ cơ trơn mạch máu → co mạch độc lập với catecholamine | **Vận mạch bậc 2** thêm vào Noradrenaline khi chưa đạt MAP ≥ 65 mmHg | Truyền TM liên tục liều cố định: **0,03 đơn vị/phút** (không chỉnh tăng vượt quá liều khuyến cáo) | Thận trọng bệnh mạch vành nặng, thiếu máu mạch mạc treo | Thiếu máu đầu chi, thiếu máu ruột, hạ Na⁺ máu, giảm cung lượng tim | Phối hợp Noradrenaline giúp giảm nhu cầu catecholamine và giảm nguy cơ rung nhĩ | MAP, đầu ngón tay chân, lactat, Na⁺ máu | Không cần chỉnh liều theo eGFR; giảm/ngừng trước hoặc sau Noradrenaline theo đáp ứng huyết động |
| **Hydrocortisone** | Khôi phục nhạy cảm thụ thể adrenergic với catecholamine + điều hòa phản ứng viêm quá mức | **Sốc nhiễm khuẩn kháng trị** cần vận mạch liều cao kéo dài (≥ 0,25 µg/kg/phút ≥ 4 giờ) | Tiêm TM **50 mg mỗi 6 giờ** (hoặc truyền TM liên tục **200 mg/24 giờ**) | Nhiễm nấm hệ thống chưa kiểm soát (tương đối trong sốc nặng) | Tăng đường huyết, tăng Na⁺ máu, loét dạ dày, yếu cơ ICU, bội nhiễm | Thuốc hạ đường huyết (làm tăng nhu cầu Insulin), NSAIDs | Đường huyết mao mạch (giữ < 10 mmol/L), Na⁺ máu, nhu cầu vận mạch | Không cần chỉnh theo eGFR; ngừng khi đã cai được vận mạch |
| **Meropenem (Carbapenem)** | Ức chế tổng hợp vách tế bào vi khuẩn phổ cực rộng (Gram âm ESBL, *Pseudomonas*, kỵ khí) | Kháng sinh kinh nghiệm ban đầu cho sốc nhiễm khuẩn nặng / nguy cơ đa kháng | Tiêm/truyền TM: **liều nạp 1 g**, sau đó 1 g mỗi 8 giờ (ưu tiên truyền kéo dài 3 giờ để tối ưu $T > MIC$) | Dị ứng nặng/phản vệ với Carbapenem | Tiêu chảy, *C. difficile*, co giật (liều cao ở suy thận), tăng men gan | **Valproic acid** (Meropenem làm tụt mạnh nồng độ Valproate gây cơn động kinh!) | Lâm sàng 48–72h, cấy máu để xuống thang, eGFR, PCT | **Liều nạp đầu tiên KHÔNG giảm liều** dù suy thận; các liều duy trì sau giảm theo eGFR/CRRT theo phác đồ BYT |
| **Vancomycin (Glycopeptide)** | Ức chế tổng hợp peptidoglycan vách vi khuẩn Gram dương (đặc biệt **MRSA**) | Phối hợp trong sốc nhiễm khuẩn khi có yếu tố nguy cơ **MRSA** (catheter, nhiễm trùng da/mô mềm, nằm viện gần đây) | Truyền TM chậm (≥ 60–120 phút): liều nạp 25–30 mg/kg, duy trì 15–20 mg/kg mỗi 8–12 giờ (đối chiếu phác đồ TDM cụ thể) | Dị ứng nặng với Vancomycin | **Độc thận (AKI)**, hội chứng đỏ người (*Vancomycin infusion reaction* nếu truyền nhanh), độc tai | **Piperacillin-Tazobactam** và Aminoglycoside (tăng mạnh nguy cơ tổn thương thận cấp!) | Định lượng nồng độ đáy / **AUC/MIC (400–600)**, creatinin hàng ngày | Bắt buộc hiệu chỉnh khoảng cách liều theo eGFR / lọc máu; ưu tiên chuyển sang Linezolid/Teicoplanin nếu AKI nặng theo hội chẩn |
| **Dịch tinh thể cân bằng (Ringer Lactate)** | Bù thể tích nội mạch có nồng độ $Cl^-$ gần sinh lý hơn NaCl 0,9% | Hồi sức dịch ban đầu trong hạ huyết áp / lactat ≥ 4 mmol/L do sepsis | Truyền TM: định hướng **30 mL/kg trong 3 giờ đầu**, sau đó đánh giá đáp ứng dịch động | Phù phổi cấp huyết động, quá tải dịch nặng | Quá tải dịch, phù mô kẽ phổi/ruột nếu truyền mù quáng | Tránh truyền chung dây với chế phẩm máu có citrat (do chứa $Ca^{2+}$) | Đáp ứng dịch động (PLR/PPV), ran phổi/B-lines siêu âm, cân bằng dịch vào – ra | Chia bolus nhỏ 250–500 mL và đánh giá lại liên tục ở bệnh nhân suy tim hoặc suy thận vô niệu |

---

## PHẦN 5. SƠ ĐỒ VÀ THUẬT TOÁN RA QUYẾT ĐỊNH

\`\`\`mermaid
flowchart TD
    A["Nghi ngờ Nhiễm khuẩn huyết / Sốc nhiễm khuẩn (SOFA tăng >= 2)"] --> B["Bật CODE SEPSIS — Gói 1 giờ (Hour-1 Bundle)"]
    B --> C["Lấy Lactat + 2 bộ Cấy máu (KHÔNG trì hoãn kháng sinh)"]
    C --> D["Kháng sinh phổ rộng TM ngay trong vòng 1 giờ + Tìm ổ nhiễm"]
    D --> E{"HATT < 90 / MAP < 65 hoặc Lactat >= 4 mmol/L?"}
    E -- "Có" --> F["Truyền dịch tinh thể cân bằng (định hướng 30 mL/kg trong 3h)"]
    F --> G{"MAP đã đạt >= 65 mmHg chưa?"}
    G -- "Chưa (hoặc tụt HA sâu)" --> H["Khởi động ngay NORADRENALINE giữ MAP >= 65 mmHg"]
    H --> I{"Noradrenaline >= 0,25-0,5 ug/kg/p vẫn chưa đạt MAP?"}
    I -- "Có (Sốc kháng trị)" --> J["Thêm VASOPRESSIN (0,03 đv/p) + HYDROCORTISONE 200 mg/ngày"]
    G -- "Đạt" --> K["Đánh giá lại Lactat, CRT, nước tiểu & Kiểm soát ổ nhiễm (dẫn lưu/mổ)"]
    I -- "Không" --> K
    E -- "Không" --> K
    K --> L["Sau 48-72h: Đối chiếu cấy máu & PCT để XUỐNG THANG kháng sinh"]
\`\`\`

**Cách đọc sơ đồ & ý nghĩa lâm sàng:** Sơ đồ khóa chặt trình tự sống còn của **Gói 1 giờ**, nhấn mạnh không chờ đổ xong 30 mL/kg dịch mới khởi động Noradrenaline khi tụt huyết áp sâu, tách rõ nhánh xử trí sốc kháng trị (Vasopressin + Hydrocortisone) và không bao giờ quên bước **kiểm soát ổ nhiễm khuẩn** + **xuống thang kháng sinh**.

---

## PHẦN 6. CA LÂM SÀNG MINH HỌA & THE CLINICAL TAKE-HOME

**Diễn biến theo thời gian:**
- *00:00 (Cấp cứu):* Nữ 70 tuổi, ĐTĐ típ 2, vào viện vì sốt rét run 39,4°C, đau dữ dội hông lưng phải 2 ngày, 4 giờ nay tiểu ít và lơ mơ. Mạch 126 l/p, HA 78/44 mmHg ($MAP = 55\text{ mmHg}$), nhịp thở 28 l/p, SpO₂ 93% khí trời, CRT 4 giây. *(Hiện biết: Sốc giảm tưới máu rõ nghi nguồn tiết niệu; cần khởi động ngay Gói 1 giờ. Chưa biết: có tắc nghẽn niệu quản không, lactat và tiểu cầu bao nhiêu).*
- *00:35 (Có khí máu & siêu âm tại giường):* pH 7,28, $HCO_3^- = 15\text{ mmol/L}$, **Lactat = 4,8 mmol/L**, WBC 21,4 G/L, Tiểu cầu 92 G/L, Creatinin 198 µmol/L. Siêu âm thận tại giường thấy **thận phải ứ nước độ II, bể thận có dịch lợn cợn hồi âm và viên sỏi kẹt 1/3 trên niệu quản phải 11 mm**! *(Dữ kiện mới làm thay đổi quyết định mang tính sống còn: đây là **thận ứ mủ tắc nghẽn** — ngoài kháng sinh và Noradrenaline, PHẢI hội chẩn Tiết niệu dẫn lưu thận cấp cứu ngay trong đêm!)*
- *02:30 (Sau 1.500 mL Ringer Lactate + Meropenem liều nạp + Noradrenaline 0,35 µg/kg/phút):* MAP đạt 68 mmHg, sau đặt sonde JJ giải áp thoát ra 150 mL nước tiểu đục mủ. Lactat giờ thứ 4 giảm từ 4,8 xuống 2,7 mmol/L.

**Phân tích 9 bước chuẩn lâm sàng:**
1. **Tóm tắt vấn đề:** Nữ 70 tuổi, ĐTĐ típ 2, sốt cao rét run, đau hông lưng phải, lơ mơ, tụt huyết áp nặng, thiểu niệu.
2. **Xác định hội chứng:** Hội chứng nhiễm trùng nặng + Hội chứng sốc phân bố + Hội chứng suy đa cơ quan cấp (thần kinh, tuần hoàn, thận, tiểu cầu) + Hội chứng tắc nghẽn đường tiết niệu trên.
3. **Chẩn đoán ưu tiên:** Sốc nhiễm khuẩn đường vào tiết niệu do viêm thận – bể thận cấp tắc nghẽn (sỏi niệu quản phải).
4. **Chẩn đoán phân biệt:** Sốc nhiễm khuẩn đường mật (viêm túi mật/sỏi OMC), vỡ phình động mạch chủ bụng, viêm tụy cấp hoại tử.
5. **Lựa chọn xét nghiệm & lý do:** 2 bộ cấy máu + cấy nước tiểu (tìm tác nhân, thường *E. coli* sinh ESBL), khí máu + Lactat (chẩn đoán sốc & toan chuyển hóa), CTM – Creatinin – Bilirubin (tính SOFA), siêu âm bụng/thận tại giường (tìm tắc nghẽn cần giải áp ngay).
6. **Diễn giải kết quả:** Điểm SOFA tăng cấp tính ≥ 7 điểm + cần Noradrenaline giữ MAP ≥ 65 + Lactat 4,8 mmol/L khẳng định **Sốc nhiễm khuẩn**; siêu âm xác nhận thận ứ mủ tắc nghẽn.
7. **Chẩn đoán xác định:** Sốc nhiễm khuẩn – Viêm thận bể thận cấp tắc nghẽn có mủ do sỏi 1/3 trên niệu quản phải trên nền đái tháo đường típ 2.
8. **Lựa chọn xử trí cụ thể:** Oxy kính, 2 bộ cấy máu, **Meropenem 1 g TM liều nạp ngay trong 1 giờ đầu** (bao phủ Gram âm sinh ESBL đường niệu), hồi sức Ringer Lactate + **Noradrenaline TM** giữ MAP ≥ 65 mmHg, và **đặt sonde JJ / dẫn lưu thận qua da cấp cứu** giải áp ổ mủ ngay lập tức.
9. **Theo dõi và tiên lượng:** Theo dõi MAP, CRT, nước tiểu từng giờ, thanh thải lactat sau 2–4 giờ; sau 48–72 giờ có kháng sinh đồ cấy máu/nước tiểu thì xuống thang kháng sinh; chỉ tán sỏi triệt để khi đã hết nhiễm trùng hoàn toàn.

### THE CLINICAL TAKE-HOME — Những điều bác sĩ nội trú phải mang theo
- **4 cơ chế phải hiểu:** Sốc nhiễm khuẩn = giãn mạch phân bố (NO) + rò rỉ mao mạch (phá hủy glycocalyx) + rối loạn vi tuần hoàn/DIC + rối loạn ty thể (tăng lactat).
- **5 quyết định sống còn:** (1) Kháng sinh phổ rộng TM trong **1 giờ** (không chờ cấy máu quá 45p); (2) **Ringer Lactate** ưu tiên hơn NaCl 0,9%, **CẤM HES**; (3) **Noradrenaline** là vận mạch đầu tay giữ MAP ≥ 65; (4) Thêm **Vasopressin + Hydrocortisone** khi sốc kháng trị; (5) **Kiểm soát/dẫn lưu ổ nhiễm khuẩn** sớm (sỏi tắc nghẽn đường niệu/mật mà không giải áp thì kháng sinh tốt nhất cũng thất bại!).
- **Dấu hiệu cấm bỏ sót:** Hạ thân nhiệt < 36°C ở người già và CRT > 3 giây / da nổi vân tím.
- **Sai lầm nguy hiểm:** Đổ dịch ồ ạt không đánh giá đáp ứng dịch gây phù phổi/ARDS; giảm liều nạp kháng sinh đầu tiên vì thấy creatinin tăng.

---

## PHẦN 7. TÀI LIỆU THAM KHẢO VÀ ĐỐI CHIẾU HƯỚNG DẪN

1. **Bộ Y tế Việt Nam:** *Hướng dẫn chẩn đoán và điều trị Hồi sức tích cực (Nhiễm khuẩn huyết và Sốc nhiễm khuẩn)* — Chuẩn hóa áp dụng Gói 1 giờ, tiêu chuẩn Sepsis-3 và kiểm soát ổ nhiễm.
2. **Trường Đại học Y Hà Nội:** *Bài giảng Hồi sức Cấp cứu & Bài giảng Bệnh học Truyền nhiễm* — Nền tảng sinh lý bệnh sốc phân bố và sử dụng kháng sinh hợp lý.
3. **Bệnh viện Bạch Mai (Trung tâm Hồi sức tích cực & Trung tâm Cấp cứu A9):** *Phác đồ thực hành chẩn đoán và xử trí sốc nhiễm khuẩn* — Hướng dẫn tối ưu hóa PK/PD kháng sinh và kiểm soát nguồn nhiễm khuẩn.
4. **Surviving Sepsis Campaign (SSC):** *International Guidelines for Management of Sepsis and Septic Shock (2021)* — Khuyến cáo không dùng qSOFA đơn độc sàng lọc, ưu tiên dịch tinh thể cân bằng, Noradrenaline đầu tay, Vasopressin bậc 2 và Hydrocortisone khi sốc kháng trị.
5. **ANDROMEDA-SHOCK Trial (JAMA):** Bằng chứng lâm sàng về hồi sức định hướng theo bình thường hóa thời gian đổ đầy mao mạch (CRT) song song với thanh thải lactat.`,
};
