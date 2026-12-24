import type { Lesson, Question } from '@/types';

export interface SeedLessonMeta {
  stt: string;
  lesson_code: string;
  block_code: string;
  title: string;
}

export const LESSON_001_THEORY_MARKDOWN = `# Xương Khớp Chi Trên (M01.01 · Block 01.01)

> [!IMPORTANT]
> **Trọng tâm thi Bác sĩ Nội trú Y Hà Nội:** Đề thi thường khai thác sâu **liên quan trực tiếp giữa mốc xương – vị trí gãy xương – dây thần kinh/mạch máu đi kèm**, phân loại cấu trúc **khớp vai – khớp khuỷu – khớp cổ tay**, và bẫy giải phẫu vùng **hõm lào giải phẫu (xương thuyền)** cũng như **ống cổ tay**.

![Sơ đồ giải phẫu xương khớp chi trên, vùng dễ gãy và đường đi các dây thần kinh chính](/images/upper-limb-anatomy.jpg)

---

## 1. Xương Đai Vai (Xương Đòn & Xương Vai)

### 1.1. Xương đòn (Clavicula)
- Là xương dài duy nhất nằm ngang, uốn cong hình chữ S: **2/3 trong lồi ra trước**, **1/3 ngoài lồi ra sau**.
- Là xương **cốt hóa màng đầu tiên** của cơ thể (tuần 5–6 phôi thai) và **đóng sụn đầu xương muộn nhất** (22–25 tuổi).
- **Vị trí dễ gãy nhất:** Điểm nối **1/3 giữa và 1/3 ngoài** (nơi chuyển hướng độ cong và yếu nhất, ít cơ che phủ).
  - Đoạn trong bị cơ **ức đòn chũm** kéo lên trên.
  - Đoạn ngoài bị trọng lượng chi trên + cơ **ngực lớn** kéo xuống dưới và vào trong.
- **Liên quan nguy hiểm:** Mặt dưới xương đòn có rãnh cơ dưới đòn; ngay phía dưới là **động mạch dưới đòn, tĩnh mạch dưới đòn, đám rối thần kinh cánh tay và đỉnh phổi**.

### 1.2. Xương vai (Scapula)
- Xương dẹt hình tam giác áp sau lồng ngực từ xương sườn **II đến VII**.
- **Mặt sau:** Chia bởi **gai vai** thành hố trên gai và hố dưới gai; gai vai tận hết bằng **mỏm cùng vai** (khớp với đầu ngoài xương đòn).
- **Góc ngoài:** Có **ổ chảo** (nông, chỉ ôm ~1/3 chỏm xương cánh tay, cần **sụn viền ổ chảo** làm sâu thêm), **củ trên ổ chảo** (bám đầu dài cơ nhị đầu) và **củ dưới ổ chảo** (bám đầu dài cơ tam đầu).
- **Bờ trên:** Có **khuyết vai** được dây chằng ngang vai trên bắc qua tạo thành lỗ:
  - **Động mạch trên vai** đi **TRÊN** dây chằng (*"Army goes over the bridge"*).
  - **Thần kinh trên vai** đi **DƯỚI** dây chằng (*"Navy goes under the bridge"*).

---

## 2. Xương Cánh Tay & Bản Đồ Tổn Thương Thần Kinh

| Vị trí gãy xương cánh tay | Thần kinh / Mạch máu nguy cơ tổn thương | Triệu chứng lâm sàng kinh điển |
| :--- | :--- | :--- |
| **Cổ phẫu thuật** (Surgical neck) | **Thần kinh nách** + ĐM mũ cánh tay sau | Mất dạng vai >15° (liệt cơ delta), mất cảm giác vùng **phù hiệu quân hàm** (mặt ngoài vai) |
| **Thân xương (1/3 giữa - rãnh quay)** | **Thần kinh quay** + ĐM cánh tay sâu | **Bàn tay rủ** (mất duỗi cổ tay & khớp bàn-ngón), mất cảm giác ô mô cái mặt mu (kẽ ngón I–II) |
| **Trên lồi cầu (trẻ em)** | **ĐM cánh tay**, **TK gian cốt trước (nhánh TK giữa)**, TK quay | Nguy cơ **hội chứng chèn ép khoang / co rút Volkmann**; không làm được dấu hiệu **"OK"** (liệt gấp đốt xa ngón I–II) |
| **Mỏm trên lồi cầu trong** | **Thần kinh trụ** (đi trong rãnh trụ sau mỏm) | **Bàn tay vuốt trụ** (quá duỗi khớp bàn-ngón, gấp khớp liên đốt ngón IV–V), mất cảm giác ngón V & nửa trong ngón IV |

> [!WARNING]
> **Bẫy đề thi HMU:** Phân biệt **cổ giải phẫu** (ngay dưới chỏm, nơi bám bao khớp, dễ gây **hoại tử vô mạch chỏm**) với **cổ phẫu thuật** (ngay dưới 2 củ lớn–bé, nơi hay gãy nhất và tổn thương **thần kinh nách**).

---

## 3. Xương Cẳng Tay & Xương Bàn Tay

### 3.1. Xương quay & Xương trụ
- **Xương quay** nằm ở phía **ngoài** (phía ngón cái), đầu dưới to (tham gia chính vào khớp cổ tay), đầu trên nhỏ (chỏm quay khớp với chỏm con xương cánh tay và khuyết quay xương trụ).
- **Xương trụ** nằm ở phía **trong** (phía ngón út), đầu trên to (**mỏm khuỷu** & **mỏm vẹt** tạo khuyết ròng rọc ôm lấy ròng rọc xương cánh tay), đầu dưới nhỏ (không tiếp xúc trực tiếp với xương cổ tay mà ngăn cách bởi **đĩa khớp / phức hợp sụn sợi tam giác TFCC**).
- **Màng gian cốt cẳng tay:** Sợi chạy chếch **xuống dưới và vào trong** (từ xương quay sang xương trụ) → truyền lực nén từ bàn tay → đầu dưới xương quay → màng gian cốt → xương trụ → xương cánh tay.

### 3.2. Gãy xương cẳng tay kinh điển
1. **Gãy Colles (Pouteau-Colles):** Ngã chống bàn tay duỗi (FOOSH), đoạn xa xương quay di lệch **ra sau** (hình **lưng dĩa / dinner fork**).
2. **Gãy Smith (Colles đảo ngược):** Ngã chống mu tay gấp, đoạn xa di lệch **ra trước (phía gan tay) và lên trên** (hình **xẻng làm vườn / garden spade**).
3. **Gãy Monteggia:** Gãy **1/3 trên xương trụ** + **trật chỏm xương quay** (*MUGR: Monteggia = Ulna fracture*).
4. **Gãy Galeazzi:** Gãy **1/3 dưới xương quay** + **trật khớp quay-trụ dưới** (*Galeazzi = Radius fracture*).

### 3.3. Tám xương cổ tay (2 hàng, từ ngoài vào trong)
- **Hàng trên (gần):** **Thuyền – Nguyệt – Tháp – Đậu** *(Scaphoid – Lunate – Triquetrum – Pisiform)*.
- **Hàng dưới (xa):** **Thang – Thê – Cả – Móc** *(Trapezium – Trapezoid – Capitate – Hamate)*.

> [!NOTE]
> **Mẹo nhớ lâm sàng xương cổ tay:**
> - **Xương thuyền (Scaphoid):** Hay gãy nhất khi ngã chống tay; đau chói **hõm lào giải phẫu**; cấp máu đi **ngược dòng từ cực xa về cực gần** (nhánh ĐM quay) → gãy eo dễ **hoại tử vô mạch cực gần** và khớp giả. X-quang ban đầu có thể bình thường, cần cố định và chụp lại sau 10–14 ngày hoặc chụp MRI.
> - **Xương nguyệt (Lunate):** Hay **trật ra trước** nhất → chèn ép **thần kinh giữa** trong ống cổ tay.
> - **Móc xương móc (Hook of Hamate):** Gãy khi đánh golf/tennis → tổn thương **thần kinh trụ** trong kênh Guyon.

---

## 4. Các Khớp Chính Ở Chi Trên

### 4.1. Khớp vai (Khớp ổ chảo – cánh tay)
- **Loại khớp:** Khớp chỏm (chỏm cầu – 3 trục), biên độ vận động lớn nhất cơ thể nhưng **kém vững nhất** → hay trật nhất (95% là **trật khớp vai ra trước – xuống dưới**).
- **Phương tiện giữ vững chủ động (quan trọng nhất):** **Chóp xoay (Rotator cuff - SITS)** gồm 4 cơ:
  - **S**upraspinatus (Cơ trên gai) – bám củ lớn, khởi đầu dạng vai 0–15°.
  - **I**nfraspinatus (Cơ dưới gai) – bám củ lớn, xoay ngoài.
  - **T**eres minor (Cơ tròn bé) – bám củ lớn, xoay ngoài.
  - **S**ubscapularis (Cơ dưới vai) – bám củ bé, xoay trong.
- **Điểm yếu bao khớp:** Phía **dưới** (không có gân chóp xoay che phủ) → chỏm dễ trật xuống dưới vào hố nách rồi kéo ra trước dưới mỏm quạ.

### 4.2. Khớp khuỷu
- Gồm 3 khớp trong **cùng một bao khớp**:
  1. **Khớp cánh tay – trụ** (khớp ròng rọc): Gấp – duỗi.
  2. **Khớp cánh tay – quay** (khớp chỏm cầu): Gấp – duỗi + xoay.
  3. **Khớp quay – trụ trên** (khớp trục): Sấp – ngửa cẳng tay (được giữ bởi **dây chằng vòng quay**).
- **Tam giác Hueter & Đường thẳng Nelaton:**
  - Khi khuỷu **duỗi thẳng**: Mỏm trên lồi cầu trong, đỉnh mỏm khuỷu và mỏm trên lồi cầu ngoài nằm trên **một đường thẳng** (đường Nelaton).
  - Khi khuỷu **gấp 90°**: 3 mốc tạo thành **tam giác cân đỉnh quay xuống dưới** (tam giác Hueter).
  - **Ứng dụng lâm sàng:** Trong **gãy trên lồi cầu**, tam giác Hueter **còn nguyên vẹn**; trong **trật khớp khuỷu**, tam giác Hueter **bị đảo lộn/biến dạng**.

### 4.3. Khớp cổ tay (Khớp quay – cổ tay)
- Khớp lồi cầu (2 trục: gấp–duỗi, nghiêng quay–nghiêng trụ; **không có động tác xoay**) *(Giáo trình Giải phẫu người – ĐH Y Hà Nội)*.
- Diện khớp trên: Đầu dưới xương quay + đĩa khớp (phủ đầu dưới xương trụ).
- Diện khớp dưới: **Xương thuyền, xương nguyệt, xương tháp** (chú ý: **xương đậu KHÔNG tham gia khớp cổ tay**, chỉ khớp với xương tháp).

---

## Tài liệu tham khảo
1. **Bộ môn Giải phẫu, Trường Đại học Y Hà Nội.** *Bài giảng Giải phẫu học (Tập 1 – Chi trên, Chi dưới, Đầu mặt cổ).* Nhà xuất bản Y học.
2. **Bộ môn Ngoại, Trường Đại học Y Hà Nội.** *Bệnh học Ngoại khoa Chấn thương chỉnh hình (Dùng cho đào tạo Bác sĩ đa khoa & Sau đại học).* Nhà xuất bản Y học.
3. **Bệnh viện Hữu nghị Việt Đức.** *Hướng dẫn chẩn đoán và xử trí các tổn thương gãy xương – trật khớp chi trên thường gặp.*
4. **Bộ Y tế Việt Nam.** *Hướng dẫn chẩn đoán và điều trị các bệnh cơ xương khớp và chấn thương chỉnh hình.*
5. **Moore KL, Dalley AF, Agur AMR.** *Clinically Oriented Anatomy (9th Edition).* Wolters Kluwer, 2023.
6. **Netter FH.** *Atlas of Human Anatomy (8th Edition).* Elsevier, 2022.
`;

export const SEED_LESSONS_META: SeedLessonMeta[] = [
  // STT 001–040
  { stt: '001', lesson_code: 'M01.01', block_code: '01.01', title: 'Xương khớp chi trên' },
  { stt: '002', lesson_code: 'M01.02', block_code: '01.02', title: 'Xương khớp chi dưới' },
  { stt: '003', lesson_code: 'M01.03', block_code: '01.03', title: 'Cơ chi trên' },
  { stt: '004', lesson_code: 'M01.04', block_code: '01.04', title: 'Cơ chi dưới' },
  { stt: '005', lesson_code: 'M01.05', block_code: '01.05', title: 'Mạch máu chi trên' },
  { stt: '006', lesson_code: 'M01.06', block_code: '01.06', title: 'Mạch máu chi dưới' },
  { stt: '007', lesson_code: 'M01.07', block_code: '01.07', title: 'Thần kinh chi trên' },
  { stt: '008', lesson_code: 'M01.08', block_code: '01.08', title: 'Thần kinh chi dưới' },
  { stt: '009', lesson_code: 'M01.09', block_code: '02.01', title: 'Giải phẫu lồng ngực' },
  { stt: '010', lesson_code: 'M01.10', block_code: '02.02', title: 'Giải phẫu ổ bụng' },
  { stt: '011', lesson_code: 'M01.11', block_code: '02.03', title: 'Giải phẫu hệ hô hấp' },
  { stt: '012', lesson_code: 'M01.12', block_code: '02.04', title: 'Giải phẫu hệ tim mạch' },
  { stt: '013', lesson_code: 'M01.13', block_code: '02.05', title: 'Giải phẫu ống tiêu hóa' },
  { stt: '014', lesson_code: 'M01.14', block_code: '02.06', title: 'Giải phẫu gan, đường mật và tụy' },
  { stt: '015', lesson_code: 'M01.15', block_code: '02.07', title: 'Giải phẫu hệ tiết niệu' },
  { stt: '016', lesson_code: 'M01.16', block_code: '02.08', title: 'Giải phẫu hệ sinh dục nam' },
  { stt: '017', lesson_code: 'M01.17', block_code: '02.09', title: 'Giải phẫu hệ sinh dục nữ và thay đổi giải phẫu khi mang thai' },
  { stt: '018', lesson_code: 'M01.18', block_code: '02.10', title: 'Giải phẫu não' },
  { stt: '019', lesson_code: 'M01.19', block_code: '02.11', title: 'Giải phẫu cột sống, tủy sống, mạch não tủy và dây thần kinh sọ' },
  { stt: '020', lesson_code: 'M01.20', block_code: '02.12', title: 'Giải phẫu cơ quan thị giác' },
  { stt: '021', lesson_code: 'M01.21', block_code: '02.13', title: 'Giải phẫu tai và cơ quan tiền đình – ốc tai' },
  { stt: '022', lesson_code: 'M01.22', block_code: '03.01', title: 'Sinh lý hệ hô hấp' },
  { stt: '023', lesson_code: 'M01.23', block_code: '03.02', title: 'Sinh lý hệ tiêu hóa' },
  { stt: '024', lesson_code: 'M01.24', block_code: '03.03', title: 'Sinh lý hệ thần kinh' },
  { stt: '025', lesson_code: 'M01.25', block_code: '03.04', title: 'Sinh lý hệ tim mạch' },
  { stt: '026', lesson_code: 'M01.26', block_code: '03.05', title: 'Sinh lý tuyến giáp và thượng thận' },
  { stt: '027', lesson_code: 'M01.27', block_code: '03.06', title: 'Sinh lý hồng cầu' },
  { stt: '028', lesson_code: 'M01.28', block_code: '03.07', title: 'Sinh lý đông cầm máu và cơ chế bệnh sinh xuất huyết' },
  { stt: '029', lesson_code: 'M01.29', block_code: '03.08', title: 'Sinh lý thận: lọc cầu thận, tái hấp thu và bài tiết ống thận' },
  { stt: '030', lesson_code: 'M01.30', block_code: '03.09', title: 'Điều hòa cân bằng nước, điện giải và kiềm toan' },
  { stt: '031', lesson_code: 'M01.31', block_code: '03.10', title: 'Trục dưới đồi – tuyến yên – sinh dục và biến đổi sinh lý thai kỳ' },
  { stt: '032', lesson_code: 'M01.32', block_code: '03.11', title: 'Sinh lý da và quá trình liền da' },
  { stt: '033', lesson_code: 'M01.33', block_code: '03.12', title: 'Sinh lý xương, quá trình liền xương và sinh lý cơ' },
  { stt: '034', lesson_code: 'M01.34', block_code: '04.01', title: 'Enzyme, coenzym và vitamin' },
  { stt: '035', lesson_code: 'M01.35', block_code: '04.02', title: 'Năng lượng sinh học: chu trình acid citric, chuỗi điện tử và tổng hợp ATP' },
  { stt: '036', lesson_code: 'M01.36', block_code: '04.03', title: 'Chuyển hóa acid amin và thoái hóa purin' },
  { stt: '037', lesson_code: 'M01.37', block_code: '04.04', title: 'Chuyển hóa canxi – vitamin D, phốt phát và chất khoáng' },
  { stt: '038', lesson_code: 'M01.38', block_code: '04.05', title: 'Hóa sinh gan mật và dấu ấn tổn thương tim' },
  { stt: '039', lesson_code: 'M01.39', block_code: '04.06', title: 'Rối loạn chuyển hóa glucid và lipid' },
  { stt: '040', lesson_code: 'M01.40', block_code: '04.07', title: 'Hóa sinh thận – tiết niệu' },

  // STT 041–080
  { stt: '041', lesson_code: 'M01.41', block_code: '04.08', title: 'Xét nghiệm đông máu, viêm và kiềm toan' },
  { stt: '042', lesson_code: 'M01.42', block_code: '04.09', title: 'Chuyển hóa sắt, hemoglobin và bilirubin' },
  { stt: '043', lesson_code: 'M01.43', block_code: '05.01', title: 'Cơ sở di truyền tế bào' },
  { stt: '044', lesson_code: 'M01.44', block_code: '05.02', title: 'Gen người: tái bản, phiên mã, dịch mã' },
  { stt: '045', lesson_code: 'M01.45', block_code: '05.03', title: 'Điều hòa biểu hiện gen, biến thể gen và hệ gen người' },
  { stt: '046', lesson_code: 'M01.46', block_code: '05.04', title: 'Chu kỳ tế bào, phân bào và chết tế bào theo chương trình' },
  { stt: '047', lesson_code: 'M01.47', block_code: '05.05', title: 'Tế bào gốc và sự hình thành giao tử ở người' },
  { stt: '048', lesson_code: 'M01.48', block_code: '05.06', title: 'Vận chuyển vật chất qua màng tế bào' },
  { stt: '049', lesson_code: 'M01.49', block_code: '05.07', title: 'Bất thường bẩm sinh và tầm soát di truyền trước sinh' },
  { stt: '050', lesson_code: 'M01.50', block_code: '05.08', title: 'Bệnh học di truyền tế bào' },
  { stt: '051', lesson_code: 'M01.51', block_code: '06.01', title: 'Sự thụ tinh và phát triển phôi đến phôi nang' },
  { stt: '052', lesson_code: 'M01.52', block_code: '06.02', title: 'Mô thần kinh và hệ thần kinh' },
  { stt: '053', lesson_code: 'M01.53', block_code: '06.03', title: 'Phôi thai học hệ sinh dục' },
  { stt: '054', lesson_code: 'M01.54', block_code: '06.04', title: 'Mô học hệ tiêu hóa và mô bệnh học xơ gan, ung thư tiêu hóa' },
  { stt: '055', lesson_code: 'M01.55', block_code: '06.05', title: 'Giải phẫu bệnh viêm phế quản phổi và lao phổi' },
  { stt: '056', lesson_code: 'M01.56', block_code: '06.06', title: 'Mô bệnh học cầu thận trong hội chứng thận hư' },
  { stt: '057', lesson_code: 'M01.57', block_code: '06.07', title: 'Mô học u tuyến giáp và viêm tuyến giáp' },
  { stt: '058', lesson_code: 'M01.58', block_code: '07.01', title: 'Thuốc hạ sốt, giảm đau, chống viêm không steroid' },
  { stt: '059', lesson_code: 'M01.59', block_code: '07.02', title: 'Thuốc glucocorticoid' },
  { stt: '060', lesson_code: 'M01.60', block_code: '07.03', title: 'Kháng sinh: phân nhóm, cơ chế và tác dụng phụ' },
  { stt: '061', lesson_code: 'M01.61', block_code: '07.04', title: 'Kháng sinh: chỉ định, chống chỉ định và sử dụng hợp lý' },
  { stt: '062', lesson_code: 'M01.62', block_code: '07.05', title: 'Thuốc an thần' },
  { stt: '063', lesson_code: 'M01.63', block_code: '07.06', title: 'Thuốc opioid' },
  { stt: '064', lesson_code: 'M01.64', block_code: '07.07', title: 'Thuốc giống giao cảm' },
  { stt: '065', lesson_code: 'M01.65', block_code: '07.08', title: 'Đại cương vi sinh vật: vi khuẩn, vi rút, ký sinh trùng' },
  { stt: '066', lesson_code: 'M01.66', block_code: '08.01', title: 'Hỏi bệnh, khám lâm sàng và ghi hồ sơ bệnh án' },
  { stt: '067', lesson_code: 'M01.67', block_code: '08.02', title: 'Lập luận lâm sàng và chẩn đoán phân biệt' },
  { stt: '068', lesson_code: 'M01.68', block_code: '08.03', title: 'Chẩn đoán hình ảnh cơ bản' },
  { stt: '069', lesson_code: 'M01.69', block_code: '08.04', title: 'Đọc điện tâm đồ có hệ thống' },
  { stt: '070', lesson_code: 'M01.70', block_code: '08.05', title: 'Đọc xét nghiệm thường quy' },
  { stt: '071', lesson_code: 'M01.71', block_code: '08.06', title: 'Dược lý lâm sàng và kê đơn an toàn' },
  { stt: '072', lesson_code: 'M01.72', block_code: '09.01', title: 'Thống kê y sinh học và diễn giải kết quả nghiên cứu trong y văn' },
  { stt: '073', lesson_code: 'M01.73', block_code: '09.02', title: 'Dịch tễ học và sức khỏe dân số' },
  { stt: '074', lesson_code: 'M01.74', block_code: '09.03', title: 'Chủng ngừa ở trẻ em và người lớn' },
  { stt: '075', lesson_code: 'M01.75', block_code: '09.04', title: 'Tầm soát bệnh không triệu chứng và khám sức khỏe định kỳ' },
  { stt: '076', lesson_code: 'M01.76', block_code: '09.05', title: 'Kiểm soát nhiễm khuẩn bệnh viện' },
  { stt: '077', lesson_code: 'M01.77', block_code: '10.01', title: 'Kỹ năng giao tiếp trong y khoa' },
  { stt: '078', lesson_code: 'M01.78', block_code: '10.02', title: 'Y đức' },
  { stt: '079', lesson_code: 'M01.79', block_code: '10.03', title: 'An toàn người bệnh' },
  { stt: '080', lesson_code: 'M01.80', block_code: '10.04', title: 'Luật pháp và chính sách y tế' },

  // STT 081–120
  { stt: '081', lesson_code: 'M17.01', block_code: '11.01', title: 'Ngừng tuần hoàn hô hấp và cấp cứu cơ bản' },
  { stt: '082', lesson_code: 'M16.01', block_code: '11.02', title: 'Hồi sức cơ bản trẻ em và sơ sinh' },
  { stt: '083', lesson_code: 'M17.02', block_code: '11.03', title: 'Hồi sức dịch, oxy liệu pháp và thông khí cơ bản' },
  { stt: '084', lesson_code: 'M17.03', block_code: '11.04', title: 'Tiếp cận và phân loại sốc' },
  { stt: '085', lesson_code: 'M11.01', block_code: '11.05', title: 'Nhiễm khuẩn huyết và sốc nhiễm khuẩn' },
  { stt: '086', lesson_code: 'M17.04', block_code: '11.06', title: 'Phản vệ và sốc phản vệ' },
  { stt: '087', lesson_code: 'M17.05', block_code: '11.07', title: 'Rối loạn ý thức và hôn mê' },
  { stt: '088', lesson_code: 'M17.06', block_code: '11.08', title: 'Suy hô hấp cấp và khó thở cấp ở người lớn' },
  { stt: '089', lesson_code: 'M17.07', block_code: '11.09', title: 'Dị vật đường thở' },
  { stt: '090', lesson_code: 'M17.08', block_code: '12.01', title: 'Rối loạn natri' },
  { stt: '091', lesson_code: 'M17.09', block_code: '12.02', title: 'Rối loạn kali' },
  { stt: '092', lesson_code: 'M17.10', block_code: '12.03', title: 'Rối loạn canxi, magiê và phospho' },
  { stt: '093', lesson_code: 'M17.11', block_code: '12.04', title: 'Toan chuyển hóa và khí máu động mạch' },
  { stt: '094', lesson_code: 'M17.12', block_code: '12.05', title: 'Nguyên tắc xử trí ngộ độc cấp' },
  { stt: '095', lesson_code: 'M17.13', block_code: '12.06', title: 'Một số ngộ độc cấp thường gặp' },
  { stt: '096', lesson_code: 'M17.14', block_code: '13.01', title: 'Đuối nước' },
  { stt: '097', lesson_code: 'M17.15', block_code: '13.02', title: 'Vết cắn do động vật và côn trùng' },
  { stt: '098', lesson_code: 'M17.16', block_code: '13.03', title: 'Bỏng' },
  { stt: '099', lesson_code: 'M17.17', block_code: '13.04', title: 'Té ngã' },
  { stt: '100', lesson_code: 'M17.18', block_code: '13.05', title: 'Cứng hàm' },
  { stt: '101', lesson_code: 'M09.01', block_code: '14.01', title: 'Thiếu máu ở người lớn' },
  { stt: '102', lesson_code: 'M09.02', block_code: '14.02', title: 'Hội chứng xuất huyết và rối loạn đông máu' },
  { stt: '103', lesson_code: 'M09.03', block_code: '14.03', title: 'Hemophilia' },
  { stt: '104', lesson_code: 'M09.04', block_code: '14.04', title: 'Bất thường tế bào bạch cầu' },
  { stt: '105', lesson_code: 'M09.05', block_code: '14.05', title: 'Lơ xê mi cấp' },
  { stt: '106', lesson_code: 'M09.06', block_code: '14.06', title: 'U lympho' },
  { stt: '107', lesson_code: 'M09.07', block_code: '14.07', title: 'Truyền máu lâm sàng và tai biến truyền máu' },
  { stt: '108', lesson_code: 'M02.01', block_code: '15.01', title: 'Thoái hóa khớp' },
  { stt: '109', lesson_code: 'M02.02', block_code: '15.02', title: 'Viêm cột sống dính khớp' },
  { stt: '110', lesson_code: 'M10.01', block_code: '15.03', title: 'Lupus ban đỏ hệ thống' },
  { stt: '111', lesson_code: 'M02.03', block_code: '15.04', title: 'Bệnh gút' },
  { stt: '112', lesson_code: 'M02.04', block_code: '15.05', title: 'Viêm khớp dạng thấp' },
  { stt: '113', lesson_code: 'M02.05', block_code: '15.06', title: 'Loãng xương nguyên phát' },
  { stt: '114', lesson_code: 'M02.06', block_code: '15.07', title: 'Sarcopenia' },
  { stt: '115', lesson_code: 'M02.07', block_code: '15.08', title: 'Đau chi trên và chi dưới không do chấn thương' },
  { stt: '116', lesson_code: 'M02.08', block_code: '15.09', title: 'Đau cổ, ngực và lưng' },
  { stt: '117', lesson_code: 'M04.01', block_code: '16.01', title: 'Ho đàm và ho khan' },
  { stt: '118', lesson_code: 'M04.02', block_code: '16.02', title: 'Ho ra máu' },
  { stt: '119', lesson_code: 'M04.03', block_code: '16.03', title: 'Khò khè' },
  { stt: '120', lesson_code: 'M04.04', block_code: '16.04', title: 'Thở rít' },

  // STT 121–160
  { stt: '121', lesson_code: 'M04.05', block_code: '16.05', title: 'Khó thở mạn' },
  { stt: '122', lesson_code: 'M04.06', block_code: '16.06', title: 'Tím và giảm oxy máu' },
  { stt: '123', lesson_code: 'M12.01', block_code: '16.07', title: 'Đau họng và chảy mũi' },
  { stt: '124', lesson_code: 'M12.02', block_code: '16.08', title: 'Khản tiếng' },
  { stt: '125', lesson_code: 'M04.07', block_code: '16.09', title: 'Bất thường X quang ngực' },
  { stt: '126', lesson_code: 'M04.08', block_code: '16.10', title: 'Bệnh phổi tắc nghẽn mãn tính' },
  { stt: '127', lesson_code: 'M04.09', block_code: '16.11', title: 'Hen phế quản ở người lớn' },
  { stt: '128', lesson_code: 'M04.10', block_code: '16.12', title: 'Giãn phế quản' },
  { stt: '129', lesson_code: 'M04.11', block_code: '16.13', title: 'Nhiễm khuẩn đường hô hấp dưới' },
  { stt: '130', lesson_code: 'M04.12', block_code: '16.14', title: 'Viêm phổi cộng đồng' },
  { stt: '131', lesson_code: 'M04.13', block_code: '16.15', title: 'Lao phổi' },
  { stt: '132', lesson_code: 'M04.14', block_code: '16.16', title: 'Tràn khí màng phổi' },
  { stt: '133', lesson_code: 'M04.15', block_code: '16.17', title: 'Tràn dịch màng phổi' },
  { stt: '134', lesson_code: 'M04.16', block_code: '16.18', title: 'Cúm' },
  { stt: '135', lesson_code: 'M05.01', block_code: '17.01', title: 'Buồn nôn và nôn' },
  { stt: '136', lesson_code: 'M05.02', block_code: '17.02', title: 'Nghẹn và nuốt khó' },
  { stt: '137', lesson_code: 'M05.03', block_code: '17.03', title: 'Đau bụng mạn, ợ nóng, ợ trớ và khó tiêu' },
  { stt: '138', lesson_code: 'M05.04', block_code: '17.04', title: 'Viêm loét dạ dày tá tràng' },
  { stt: '139', lesson_code: 'M05.05', block_code: '17.05', title: 'Xuất huyết tiêu hóa trên' },
  { stt: '140', lesson_code: 'M05.06', block_code: '17.06', title: 'Xuất huyết tiêu hóa dưới' },
  { stt: '141', lesson_code: 'M05.07', block_code: '17.07', title: 'Tiêu chảy cấp ở người lớn' },
  { stt: '142', lesson_code: 'M05.08', block_code: '17.08', title: 'Táo bón và thay đổi thói quen đi tiêu' },
  { stt: '143', lesson_code: 'M05.09', block_code: '17.09', title: 'Tầm soát ung thư đại trực tràng' },
  { stt: '144', lesson_code: 'M05.10', block_code: '17.10', title: 'Đau hậu môn, ngứa hậu môn và khối lồi ở hậu môn' },
  { stt: '145', lesson_code: 'M05.11', block_code: '17.11', title: 'Khối ở bụng' },
  { stt: '146', lesson_code: 'M05.12', block_code: '17.12', title: 'Trướng bụng' },
  { stt: '147', lesson_code: 'M05.13', block_code: '17.13', title: 'Vàng da ở người lớn' },
  { stt: '148', lesson_code: 'M05.14', block_code: '17.14', title: 'Bất thường chức năng gan và men gan' },
  { stt: '149', lesson_code: 'M05.15', block_code: '17.15', title: 'Bệnh viêm gan vi rút B' },
  { stt: '150', lesson_code: 'M05.16', block_code: '17.16', title: 'Áp xe gan' },
  { stt: '151', lesson_code: 'M05.17', block_code: '17.17', title: 'Viêm tụy cấp' },
  { stt: '152', lesson_code: 'M05.18', block_code: '17.18', title: 'Xơ gan và báng bụng' },
  { stt: '153', lesson_code: 'M07.01', block_code: '18.01', title: 'Đau đầu' },
  { stt: '154', lesson_code: 'M07.02', block_code: '18.02', title: 'Đau đầu do tăng áp lực nội sọ' },
  { stt: '155', lesson_code: 'M07.03', block_code: '18.03', title: 'Chóng mặt và choáng váng' },
  { stt: '156', lesson_code: 'M07.04', block_code: '18.04', title: 'Rối loạn cảm giác' },
  { stt: '157', lesson_code: 'M07.05', block_code: '18.05', title: 'Yếu liệt vận động' },
  { stt: '158', lesson_code: 'M07.06', block_code: '18.06', title: 'Rối loạn vận động' },
  { stt: '159', lesson_code: 'M07.07', block_code: '18.07', title: 'Động kinh và cơn co giật' },
  { stt: '160', lesson_code: 'M07.08', block_code: '18.08', title: 'Nhồi máu não' },

  // STT 161–200
  { stt: '161', lesson_code: 'M07.09', block_code: '18.09', title: 'Xuất huyết não' },
  { stt: '162', lesson_code: 'M07.10', block_code: '18.10', title: 'Sa sút trí tuệ và suy giảm nhận thức' },
  { stt: '163', lesson_code: 'M07.11', block_code: '18.11', title: 'Hội chứng màng não' },
  { stt: '164', lesson_code: 'M07.12', block_code: '18.12', title: 'Viêm não và viêm màng não' },
  { stt: '165', lesson_code: 'M12.03', block_code: '18.13', title: 'Đỏ mắt' },
  { stt: '166', lesson_code: 'M12.04', block_code: '18.14', title: 'Ù tai, đau tai và chảy dịch tai' },
  { stt: '167', lesson_code: 'M08.01', block_code: '19.01', title: 'Đái tháo đường: chẩn đoán và điều trị mạn tính' },
  { stt: '168', lesson_code: 'M08.02', block_code: '19.02', title: 'Biến chứng cấp của đái tháo đường' },
  { stt: '169', lesson_code: 'M08.03', block_code: '19.03', title: 'Rối loạn đường huyết' },
  { stt: '170', lesson_code: 'M08.04', block_code: '19.04', title: 'Basedow' },
  { stt: '171', lesson_code: 'M08.05', block_code: '19.05', title: 'Suy giáp' },
  { stt: '172', lesson_code: 'M08.06', block_code: '19.06', title: 'Rối loạn chức năng tuyến giáp' },
  { stt: '173', lesson_code: 'M08.07', block_code: '19.07', title: 'Bướu nhân tuyến giáp và khối ở cổ' },
  { stt: '174', lesson_code: 'M08.08', block_code: '19.08', title: 'Suy tuyến thượng thận' },
  { stt: '175', lesson_code: 'M08.09', block_code: '19.09', title: 'Hội chứng Cushing' },
  { stt: '176', lesson_code: 'M08.10', block_code: '19.10', title: 'Rối loạn lipid máu' },
  { stt: '177', lesson_code: 'M08.11', block_code: '19.11', title: 'Béo phì và tăng cân' },
  { stt: '178', lesson_code: 'M08.12', block_code: '19.12', title: 'Sụt cân, suy dinh dưỡng và tư vấn chế độ ăn' },
  { stt: '179', lesson_code: 'M06.01', block_code: '20.01', title: 'Tiểu máu' },
  { stt: '180', lesson_code: 'M06.02', block_code: '20.02', title: 'Tiểu đạm' },
  { stt: '181', lesson_code: 'M06.03', block_code: '20.03', title: 'Hội chứng thận hư ở người trưởng thành' },
  { stt: '182', lesson_code: 'M06.04', block_code: '20.04', title: 'Phù' },
  { stt: '183', lesson_code: 'M06.05', block_code: '20.05', title: 'Tổn thương thận cấp' },
  { stt: '184', lesson_code: 'M06.06', block_code: '20.06', title: 'Bệnh thận mạn' },
  { stt: '185', lesson_code: 'M06.07', block_code: '20.07', title: 'Bất thường tổng phân tích nước tiểu và cặn lắng' },
  { stt: '186', lesson_code: 'M06.08', block_code: '20.08', title: 'Rối loạn đi tiểu' },
  { stt: '187', lesson_code: 'M06.09', block_code: '20.09', title: 'Nhiễm khuẩn đường tiết niệu' },
  { stt: '188', lesson_code: 'M03.01', block_code: '21.01', title: 'Đau ngực' },
  { stt: '189', lesson_code: 'M03.02', block_code: '21.02', title: 'Tiếng tim và âm thổi bất thường' },
  { stt: '190', lesson_code: 'M03.03', block_code: '21.03', title: 'Hồi hộp, rối loạn nhịp và bất thường điện tâm đồ' },
  { stt: '191', lesson_code: 'M03.04', block_code: '21.04', title: 'Một số rối loạn nhịp tim thường gặp' },
  { stt: '192', lesson_code: 'M03.05', block_code: '21.05', title: 'Tăng huyết áp' },
  { stt: '193', lesson_code: 'M03.06', block_code: '21.06', title: 'Hội chứng mạch vành cấp' },
  { stt: '194', lesson_code: 'M03.07', block_code: '21.07', title: 'Hội chứng mạch vành mạn' },
  { stt: '195', lesson_code: 'M03.08', block_code: '21.08', title: 'Hẹp van động mạch chủ' },
  { stt: '196', lesson_code: 'M03.09', block_code: '21.09', title: 'Suy tim mạn tính' },
  { stt: '197', lesson_code: 'M11.02', block_code: '22.01', title: 'Sốt và sốt phát ban' },
  { stt: '198', lesson_code: 'M11.03', block_code: '22.02', title: 'HIV/AIDS và phòng ngừa phơi nhiễm HIV' },
  { stt: '199', lesson_code: 'M11.04', block_code: '22.03', title: 'Sốt xuất huyết Dengue' },
  { stt: '200', lesson_code: 'M12.05', block_code: '22.04', title: 'Ngứa' },

  // STT 201–240
  { stt: '201', lesson_code: 'M12.06', block_code: '22.05', title: 'Mày đay' },
  { stt: '202', lesson_code: 'M12.07', block_code: '22.06', title: 'Viêm da cơ địa và viêm da tiếp xúc' },
  { stt: '203', lesson_code: 'M13.01', block_code: '22.07', title: 'Rối loạn khí sắc' },
  { stt: '204', lesson_code: 'M13.02', block_code: '22.08', title: 'Lo âu, hoảng loạn và ám ảnh' },
  { stt: '205', lesson_code: 'M13.03', block_code: '22.09', title: 'Rối loạn stress' },
  { stt: '206', lesson_code: 'M13.04', block_code: '22.10', title: 'Rối loạn giấc ngủ' },
  { stt: '207', lesson_code: 'M13.05', block_code: '22.11', title: 'Rối loạn sử dụng chất và nghiện' },
  { stt: '208', lesson_code: 'M14.01', block_code: '22.12', title: 'Các phương pháp chẩn đoán bệnh ung thư' },
  { stt: '209', lesson_code: 'M18.01', block_code: '23.01', title: 'Quy tắc cấp cứu thì đầu chấn thương và đa chấn thương' },
  { stt: '210', lesson_code: 'M18.02', block_code: '23.02', title: 'Chấn thương sọ não' },
  { stt: '211', lesson_code: 'M18.03', block_code: '23.03', title: 'Chấn thương cột sống' },
  { stt: '212', lesson_code: 'M18.04', block_code: '23.04', title: 'Chấn thương và vết thương ngực' },
  { stt: '213', lesson_code: 'M18.05', block_code: '23.05', title: 'Vết thương và chấn thương bụng' },
  { stt: '214', lesson_code: 'M18.06', block_code: '23.06', title: 'Chấn thương thận' },
  { stt: '215', lesson_code: 'M18.07', block_code: '23.07', title: 'Hội chứng thiếu máu cấp tính chi' },
  { stt: '216', lesson_code: 'M18.08', block_code: '23.08', title: 'Hội chứng chèn ép khoang' },
  { stt: '217', lesson_code: 'M18.09', block_code: '24.01', title: 'Gãy xương do chấn thương' },
  { stt: '218', lesson_code: 'M18.10', block_code: '24.02', title: 'Trật khớp' },
  { stt: '219', lesson_code: 'M18.11', block_code: '24.03', title: 'Tổn thương gân và dây chằng' },
  { stt: '220', lesson_code: 'M18.12', block_code: '24.04', title: 'Gãy thân xương đùi' },
  { stt: '221', lesson_code: 'M18.13', block_code: '24.05', title: 'Gãy cổ xương đùi' },
  { stt: '222', lesson_code: 'M18.14', block_code: '24.06', title: 'Gãy hở hai xương cẳng chân' },
  { stt: '223', lesson_code: 'M18.15', block_code: '24.07', title: 'Trật khớp vai' },
  { stt: '224', lesson_code: 'M16.02', block_code: '24.08', title: 'Gãy trên lồi cầu xương cánh tay trẻ em' },
  { stt: '225', lesson_code: 'M18.16', block_code: '24.09', title: 'Vết thương bàn tay' },
  { stt: '226', lesson_code: 'M18.17', block_code: '24.10', title: 'Nhiễm trùng mô mềm và tổn thương mô mềm' },
  { stt: '227', lesson_code: 'M05.19', block_code: '25.01', title: 'Biến chứng của loét dạ dày tá tràng' },
  { stt: '228', lesson_code: 'M05.20', block_code: '25.02', title: 'Viêm ruột thừa, viêm phúc mạc và ổ áp xe trong ổ bụng' },
  { stt: '229', lesson_code: 'M05.21', block_code: '25.03', title: 'Tắc ruột' },
  { stt: '230', lesson_code: 'M05.22', block_code: '25.04', title: 'Sỏi đường mật chính' },
  { stt: '231', lesson_code: 'M05.23', block_code: '25.05', title: 'Đau bụng cấp' },
  { stt: '232', lesson_code: 'M15.01', block_code: '25.06', title: 'Khối ở bẹn bìu' },
  { stt: '233', lesson_code: 'M16.03', block_code: '25.07', title: 'Lồng ruột cấp ở trẻ còn bú' },
  { stt: '234', lesson_code: 'M16.04', block_code: '25.08', title: 'Giãn đại tràng bẩm sinh' },
  { stt: '235', lesson_code: 'M16.05', block_code: '25.09', title: 'Dị tật hậu môn trực tràng' },
  { stt: '236', lesson_code: 'M16.06', block_code: '25.10', title: 'Tắc ruột sơ sinh' },
  { stt: '237', lesson_code: 'M06.10', block_code: '26.01', title: 'Sỏi thận' },
  { stt: '238', lesson_code: 'M06.11', block_code: '26.02', title: 'Tắc nghẽn đường tiết niệu và bí tiểu' },
  { stt: '239', lesson_code: 'M06.12', block_code: '26.03', title: 'Tăng sản lành tính tiền liệt tuyến' },
  { stt: '240', lesson_code: 'M14.02', block_code: '26.04', title: 'Ung thư thận' },

  // STT 241–280
  { stt: '241', lesson_code: 'M07.13', block_code: '26.05', title: 'U tủy (u tủy sống)' },
  { stt: '242', lesson_code: 'M14.03', block_code: '26.06', title: 'Ung thư trực tràng' },
  { stt: '243', lesson_code: 'M14.04', block_code: '26.07', title: 'Ung thư gan nguyên phát' },
  { stt: '244', lesson_code: 'M14.05', block_code: '26.08', title: 'Ung thư thực quản' },
  { stt: '245', lesson_code: 'M18.18', block_code: '26.09', title: 'Bệnh động mạch chủ thường gặp' },
  { stt: '246', lesson_code: 'M18.19', block_code: '26.10', title: 'Bệnh thiếu máu mạn tính chi dưới và bệnh mạch máu ngoại biên' },
  { stt: '247', lesson_code: 'M18.20', block_code: '27.01', title: 'Đánh giá và chuẩn bị bệnh nhân trước phẫu thuật' },
  { stt: '248', lesson_code: 'M18.21', block_code: '27.02', title: 'Sinh lý đau và nguyên tắc điều trị đau' },
  { stt: '249', lesson_code: 'M18.22', block_code: '27.03', title: 'Nhiễm khuẩn vết mổ' },
  { stt: '250', lesson_code: 'M18.23', block_code: '27.04', title: 'Nguyên tắc phẫu thuật cơ bản' },
  { stt: '251', lesson_code: 'M16.07', block_code: '28.01', title: 'Trẻ sơ sinh đủ tháng' },
  { stt: '252', lesson_code: 'M16.08', block_code: '28.02', title: 'Trẻ sơ sinh thiếu tháng' },
  { stt: '253', lesson_code: 'M16.09', block_code: '28.03', title: 'Vàng da ở trẻ sơ sinh' },
  { stt: '254', lesson_code: 'M16.10', block_code: '28.04', title: 'Bất thường thân nhiệt ở trẻ sơ sinh' },
  { stt: '255', lesson_code: 'M16.11', block_code: '28.05', title: 'Tăng trưởng thể chất ở trẻ em' },
  { stt: '256', lesson_code: 'M16.12', block_code: '28.06', title: 'Rối loạn phát triển ở trẻ em' },
  { stt: '257', lesson_code: 'M16.13', block_code: '29.01', title: 'Tiếp cận trẻ bệnh' },
  { stt: '258', lesson_code: 'M16.14', block_code: '29.02', title: 'Tiếp cận trẻ bệnh nặng' },
  { stt: '259', lesson_code: 'M16.15', block_code: '29.03', title: 'Sốt ở trẻ em' },
  { stt: '260', lesson_code: 'M16.16', block_code: '29.04', title: 'Shock ở trẻ em' },
  { stt: '261', lesson_code: 'M16.17', block_code: '29.05', title: 'Co giật ở trẻ em' },
  { stt: '262', lesson_code: 'M16.18', block_code: '30.01', title: 'Các bệnh lý tim bẩm sinh thường gặp' },
  { stt: '263', lesson_code: 'M16.19', block_code: '30.02', title: 'Viêm phế quản phổi ở trẻ em' },
  { stt: '264', lesson_code: 'M16.20', block_code: '30.03', title: 'Viêm tiểu phế quản ở trẻ em' },
  { stt: '265', lesson_code: 'M16.21', block_code: '30.04', title: 'Hen phế quản ở trẻ em' },
  { stt: '266', lesson_code: 'M16.22', block_code: '30.05', title: 'Suy hô hấp cấp ở trẻ em' },
  { stt: '267', lesson_code: 'M16.23', block_code: '31.01', title: 'Viêm não ở trẻ em' },
  { stt: '268', lesson_code: 'M16.24', block_code: '31.02', title: 'Viêm màng não nhiễm khuẩn' },
  { stt: '269', lesson_code: 'M16.25', block_code: '31.03', title: 'Tiêu chảy cấp ở trẻ em' },
  { stt: '270', lesson_code: 'M16.26', block_code: '31.04', title: 'Tiêu chảy kéo dài ở trẻ em' },
  { stt: '271', lesson_code: 'M16.27', block_code: '31.05', title: 'Hội chứng nôn trớ ở trẻ em' },
  { stt: '272', lesson_code: 'M16.28', block_code: '31.06', title: 'Suy dinh dưỡng ở trẻ em' },
  { stt: '273', lesson_code: 'M16.29', block_code: '32.01', title: 'Chảy máu trong sọ ở trẻ em' },
  { stt: '274', lesson_code: 'M16.30', block_code: '32.02', title: 'Thiếu máu dinh dưỡng ở trẻ em' },
  { stt: '275', lesson_code: 'M16.31', block_code: '32.03', title: 'Thiếu máu huyết tán ở trẻ em' },
  { stt: '276', lesson_code: 'M16.32', block_code: '32.04', title: 'Hội chứng xuất huyết ở trẻ em' },
  { stt: '277', lesson_code: 'M16.33', block_code: '32.05', title: 'Suy giáp trạng ở trẻ em' },
  { stt: '278', lesson_code: 'M16.34', block_code: '32.06', title: 'Tăng sản thượng thận bẩm sinh thiếu 21-hydroxylase' },
  { stt: '279', lesson_code: 'M16.35', block_code: '32.07', title: 'Viêm cầu thận cấp ở trẻ em' },
  { stt: '280', lesson_code: 'M16.36', block_code: '32.08', title: 'Hội chứng thận hư ở trẻ em' },

  // STT 281–321
  { stt: '281', lesson_code: 'M16.37', block_code: '32.09', title: 'Nhiễm trùng đường tiểu ở trẻ em' },
  { stt: '282', lesson_code: 'M15.02', block_code: '33.01', title: 'Tính chất thai nhi đủ tháng' },
  { stt: '283', lesson_code: 'M15.03', block_code: '33.02', title: 'Chẩn đoán và quản lý thai nghén' },
  { stt: '284', lesson_code: 'M15.04', block_code: '33.03', title: 'Chuyển dạ và chăm sóc cơ bản trong chuyển dạ' },
  { stt: '285', lesson_code: 'M15.05', block_code: '33.04', title: 'Đẻ khó' },
  { stt: '286', lesson_code: 'M15.06', block_code: '33.05', title: 'Suy thai mạn tính và cấp' },
  { stt: '287', lesson_code: 'M15.07', block_code: '33.06', title: 'Thai giới hạn tăng trưởng trong tử cung' },
  { stt: '288', lesson_code: 'M15.08', block_code: '33.07', title: 'Vết mổ cũ lấy thai' },
  { stt: '289', lesson_code: 'M15.09', block_code: '33.08', title: 'Vỡ tử cung' },
  { stt: '290', lesson_code: 'M15.10', block_code: '34.01', title: 'Xuất huyết âm đạo 3 tháng đầu thai kỳ' },
  { stt: '291', lesson_code: 'M15.11', block_code: '34.02', title: 'Sảy thai và thai chết lưu' },
  { stt: '292', lesson_code: 'M15.12', block_code: '34.03', title: 'Chửa trứng' },
  { stt: '293', lesson_code: 'M15.13', block_code: '34.04', title: 'Khối u nguyên bào nuôi' },
  { stt: '294', lesson_code: 'M15.14', block_code: '34.05', title: 'Chửa ngoài tử cung' },
  { stt: '295', lesson_code: 'M15.15', block_code: '34.06', title: 'Rau tiền đạo' },
  { stt: '296', lesson_code: 'M15.16', block_code: '34.07', title: 'Rau bong non' },
  { stt: '297', lesson_code: 'M15.17', block_code: '34.08', title: 'Sinh non và dự phòng sinh non' },
  { stt: '298', lesson_code: 'M15.18', block_code: '34.09', title: 'Tăng huyết áp trong thai kỳ' },
  { stt: '299', lesson_code: 'M15.19', block_code: '34.10', title: 'Đái tháo đường thai kỳ' },
  { stt: '300', lesson_code: 'M15.20', block_code: '34.11', title: 'Cấp cứu sản khoa' },
  { stt: '301', lesson_code: 'M15.21', block_code: '35.01', title: 'Hậu sản thường' },
  { stt: '302', lesson_code: 'M15.22', block_code: '35.02', title: 'Nhiễm khuẩn hậu sản' },
  { stt: '303', lesson_code: 'M15.23', block_code: '35.03', title: 'Chảy máu sau đẻ' },
  { stt: '304', lesson_code: 'M15.24', block_code: '35.04', title: 'Một số vấn đề trong thời kỳ hậu sản' },
  { stt: '305', lesson_code: 'M15.25', block_code: '35.05', title: 'Tiết sữa và nuôi con bằng sữa mẹ' },
  { stt: '306', lesson_code: 'M15.26', block_code: '35.06', title: 'Chăm sóc sơ sinh thiết yếu' },
  { stt: '307', lesson_code: 'M15.27', block_code: '36.01', title: 'Chu kỳ kinh nguyệt và bất thường chu kỳ' },
  { stt: '308', lesson_code: 'M15.28', block_code: '36.02', title: 'Vô kinh và rối loạn phóng noãn' },
  { stt: '309', lesson_code: 'M15.29', block_code: '36.03', title: 'Xuất huyết âm đạo – tử cung bất thường' },
  { stt: '310', lesson_code: 'M15.30', block_code: '36.04', title: 'Tiết dịch âm đạo bất thường' },
  { stt: '311', lesson_code: 'M15.31', block_code: '36.05', title: 'Bệnh lây truyền qua đường tình dục' },
  { stt: '312', lesson_code: 'M15.32', block_code: '36.06', title: 'Viêm vùng chậu cấp' },
  { stt: '313', lesson_code: 'M15.33', block_code: '36.07', title: 'Các khối u lành tính phụ khoa và khối vùng chậu' },
  { stt: '314', lesson_code: 'M15.34', block_code: '36.08', title: 'Ung thư buồng trứng' },
  { stt: '315', lesson_code: 'M15.35', block_code: '36.09', title: 'Ung thư niêm mạc tử cung' },
  { stt: '316', lesson_code: 'M15.36', block_code: '36.10', title: 'Ung thư cổ tử cung và tầm soát' },
  { stt: '317', lesson_code: 'M15.37', block_code: '36.11', title: 'Ung thư vú, khối ở vú và tầm soát' },
  { stt: '318', lesson_code: 'M15.38', block_code: '36.12', title: 'Vô sinh nữ' },
  { stt: '319', lesson_code: 'M15.39', block_code: '36.13', title: 'Các phương pháp đình chỉ thai nghén dưới 12 tuần' },
  { stt: '320', lesson_code: 'M15.40', block_code: '36.14', title: 'Các biện pháp tránh thai và tránh thai khẩn cấp' },
  { stt: '321', lesson_code: 'M15.41', block_code: '36.15', title: 'Một số bệnh lý nam khoa' },
];

export const SEED_LESSONS: Lesson[] = SEED_LESSONS_META.map((item) => ({
  ...item,
  theory_markdown: item.stt === '001' ? LESSON_001_THEORY_MARKDOWN : '',
  user_notes:
    item.stt === '001'
      ? 'Lưu ý ôn kỹ bảng đối chiếu vị trí gãy xương cánh tay với dây thần kinh đi kèm (Nách - Quay - Giữa - Trụ) và tam giác Hueter để phân biệt trật khớp khuỷu với gãy trên lồi cầu.'
      : '',
  status: item.stt === '001' ? 'in_progress' : 'not_started',
}));

export const SEED_QUESTIONS: Question[] = [
  // 3 MCQ_SINGLE for Lesson 001 (đáp án ngắn gọn, trực diện, độ dài tương đương chuẩn thi thật HMU)
  {
    id: 'seed-001-mcq-1',
    lesson_stt: '001',
    type: 'MCQ_SINGLE',
    difficulty: 'medium',
    reference: 'Bài giảng Giải phẫu học (Tập 1) – ĐH Y Hà Nội; Moore’s Clinically Oriented Anatomy (9th Ed.)',
    source_citation: 'Bài giảng Giải phẫu học (Tập 1) – ĐH Y Hà Nội',
    stem: 'Bệnh nhân nam 42 tuổi ngã đập vai phải, X-quang cho thấy gãy cổ phẫu thuật xương cánh tay. Dây thần kinh nào có nguy cơ tổn thương cao nhất?',
    payload: {
      options: [
        {
          key: 'A',
          text: 'Thần kinh quay',
          distractor_analysis: 'Sai: Thần kinh quay chạy trong rãnh xoắn mặt sau 1/3 giữa thân xương cánh tay.',
        },
        {
          key: 'B',
          text: 'Thần kinh nách',
          distractor_analysis: 'Đúng: Thần kinh nách đi qua lỗ tứ giác cùng ĐM mũ cánh tay sau, vòng sát cổ phẫu thuật xương cánh tay (liệt delta + mất cảm giác mặt ngoài vai).',
        },
        {
          key: 'C',
          text: 'Thần kinh trụ',
          distractor_analysis: 'Sai: Thần kinh trụ chạy trong rãnh trụ sau mỏm trên lồi cầu trong xương cánh tay.',
        },
        {
          key: 'D',
          text: 'Thần kinh trên vai',
          distractor_analysis: 'Sai: Thần kinh trên vai đi qua khuyết vai dưới dây chằng ngang vai trên.',
        },
      ],
      correct_key: 'B',
      explanation:
        'Thần kinh nách (C5–C6) cùng động mạch mũ cánh tay sau chui qua lỗ tứ giác và vòng sát quanh cổ phẫu thuật xương cánh tay để chi phối cơ delta, cơ tròn bé và vùng da mặt ngoài vai (vùng phù hiệu quân hàm). Vì vậy gãy cổ phẫu thuật hoặc trật khớp vai ra trước–xuống dưới rất hay làm tổn thương thần kinh nách.',
    },
  },
  {
    id: 'seed-001-mcq-2',
    lesson_stt: '001',
    type: 'MCQ_SINGLE',
    difficulty: 'hard',
    reference: 'Giáo trình Giải phẫu học & Bệnh học Ngoại khoa CTCH – ĐH Y Hà Nội; Phác đồ xử trí chấn thương cổ tay – BV Hữu nghị Việt Đức',
    source_citation: 'Giải phẫu người – ĐH Y Hà Nội (Tập 1) & Ngoại Chấn thương chỉnh hình',
    stem: 'Nữ 25 tuổi ngã chống bàn tay ở tư thế duỗi cổ tay, ấn đau chói hõm lào giải phẫu. X-quang cổ tay thẳng – nghiêng ban đầu chưa thấy đường gãy. Hướng xử trí ưu tiên nhất là gì?',
    payload: {
      options: [
        {
          key: 'A',
          text: 'Băng thun cổ tay, tập vận động sớm',
          distractor_analysis: 'Sai: X-quang ban đầu âm tính giả tới 15–20% ở gãy xương thuyền không di lệch; vận động sớm gây khớp giả và hoại tử vô mạch.',
        },
        {
          key: 'B',
          text: 'Bất động bột ôm ngón cái, chụp lại sau 2 tuần',
          distractor_analysis: 'Đúng: Đau chói hõm lào giải phẫu sau ngã chống tay phải xử trí như gãy xương thuyền (bất động ngay và chụp lại sau 10–14 ngày hoặc chụp MRI).',
        },
        {
          key: 'C',
          text: 'Phẫu thuật kết hợp xương thuyền cấp cứu ngay',
          distractor_analysis: 'Sai: Không có chỉ định mổ cấp cứu khi chưa xác định gãy di lệch hoặc tổn thương mạch thần kinh.',
        },
        {
          key: 'D',
          text: 'Tiêm corticoid tại chỗ giảm đau hõm lào',
          distractor_analysis: 'Sai: Chống chỉ định tiêm corticoid khi nghi ngờ gãy xương cấp tính.',
        },
      ],
      correct_key: 'B',
      explanation:
        'Đáy hõm lào giải phẫu là xương thuyền. Do nhánh nuôi từ động mạch quay đi ngược dòng từ cực xa về cực gần, gãy eo xương thuyền dễ cắt đứt nguồn máu gây hoại tử vô mạch cực gần. X-quang ban đầu có thể bình thường nên nguyên tắc chuẩn là bất động bột ôm ngón cái ngay và đánh giá lại sau 10–14 ngày (hoặc chụp MRI).',
    },
  },
  {
    id: 'seed-001-mcq-3',
    lesson_stt: '001',
    type: 'MCQ_SINGLE',
    difficulty: 'medium',
    reference: 'Bài giảng Giải phẫu học (Tập 1) – ĐH Y Hà Nội; Bệnh học Ngoại khoa CTCH – BV Hữu nghị Việt Đức',
    source_citation: 'Giải phẫu người – ĐH Y Hà Nội, Khớp khuỷu & Khớp cổ tay',
    stem: 'Khám chấn thương khuỷu ở tư thế gấp 90°, dấu hiệu nào giúp phân biệt trật khớp khuỷu ra sau với gãy trên lồi cầu xương cánh tay?',
    payload: {
      options: [
        {
          key: 'A',
          text: 'Tam giác cân Hueter bị đảo lộn',
          distractor_analysis: 'Đúng: Trong trật khớp khuỷu, mỏm khuỷu tách khỏi ròng rọc di lệch lên trên – ra sau làm biến dạng tam giác Hueter và đường Nelaton; còn gãy trên lồi cầu giữ nguyên tam giác này.',
        },
        {
          key: 'B',
          text: 'Tam giác cân Hueter còn nguyên vẹn',
          distractor_analysis: 'Sai: Tam giác Hueter còn nguyên vẹn là đặc điểm của gãy trên lồi cầu xương cánh tay, không phải trật khớp khuỷu.',
        },
        {
          key: 'C',
          text: 'Mất cử động gấp duỗi các ngón tay',
          distractor_analysis: 'Sai: Không phải dấu hiệu đặc hiệu để phân biệt hai tổn thương giải phẫu này.',
        },
        {
          key: 'D',
          text: 'Sưng nề và bầm tím sớm vùng khuỷu',
          distractor_analysis: 'Sai: Xuất hiện ở cả hai tổn thương nên không có giá trị phân biệt.',
        },
      ],
      correct_key: 'A',
      explanation:
        'Ba mốc giải phẫu vùng khuỷu (mỏm trên lồi cầu trong, mỏm trên lồi cầu ngoài và đỉnh mỏm khuỷu) tạo thành đường thẳng Nelaton khi duỗi và tam giác cân Hueter khi gấp 90°. Gãy trên lồi cầu nằm phía trên hai mỏm trên lồi cầu nên tam giác Hueter còn nguyên vẹn; ngược lại trật khớp khuỷu kéo mỏm khuỷu lên trên – ra sau làm đảo lộn tam giác Hueter.',
    },
  },
  {
    id: 'seed-001-mcq-4',
    lesson_stt: '001',
    type: 'MCQ_SINGLE',
    difficulty: 'medium',
    reference: 'Bài giảng Giải phẫu học (Tập 1) – ĐH Y Hà Nội; Bệnh học Ngoại khoa CTCH – BV Hữu nghị Việt Đức',
    source_citation: 'Ngoại Chấn thương chỉnh hình – ĐH Y Hà Nội',
    stem: 'Nam 31 tuổi bị đánh trực tiếp vào cẳng tay phải khi đưa tay lên đỡ. X-quang cho thấy gãy 1/3 trên xương trụ kèm trật chỏm xương quay. Tổn thương này có tên gọi là gì?',
    payload: {
      options: [
        {
          key: 'A',
          text: 'Gãy Pouteau-Colles',
          distractor_analysis: 'Sai: Gãy Pouteau-Colles là gãy đầu dưới xương quay di lệch ra sau (hình lưng dĩa).',
        },
        {
          key: 'B',
          text: 'Gãy Smith',
          distractor_analysis: 'Sai: Gãy Smith là gãy đầu dưới xương quay di lệch ra trước (Colles đảo ngược).',
        },
        {
          key: 'C',
          text: 'Gãy Monteggia',
          distractor_analysis: 'Đúng: Gãy Monteggia kinh điển gồm gãy 1/3 trên xương trụ phối hợp trật chỏm xương quay (nhớ mẹo MUGR).',
        },
        {
          key: 'D',
          text: 'Gãy Galeazzi',
          distractor_analysis: 'Sai: Gãy Galeazzi là gãy 1/3 dưới xương quay kèm trật khớp quay – trụ dưới.',
        },
      ],
      correct_key: 'C',
      explanation:
        'Phân biệt 2 thể gãy – trật cẳng tay kinh điển trong đề Nội trú: **Gãy Monteggia** = gãy 1/3 trên xương TRỤ + trật chỏm xương quay (khớp quay–trụ trên); **Gãy Galeazzi** = gãy 1/3 dưới xương QUAY + trật khớp quay–trụ dưới. Khi thấy gãy thân 1 xương cẳng tay, bắt buộc phải chụp X-quang đủ cả 2 khớp trên và dưới để không bỏ sót trật khớp kèm theo.',
    },
  },
  {
    id: 'seed-001-mcq-5',
    lesson_stt: '001',
    type: 'MCQ_SINGLE',
    difficulty: 'hard',
    reference: 'Bài giảng Giải phẫu học (Tập 1) – ĐH Y Hà Nội; Moore’s Clinically Oriented Anatomy (9th Ed.)',
    source_citation: 'Giải phẫu người – ĐH Y Hà Nội, Vùng cổ – bàn tay',
    stem: 'Bệnh nhân ngã chống tay mạnh vào viện vì đau cổ tay kèm tê bì mặt gan 3,5 ngón ngoài và yếu đối chiếu ngón cái. Xương cổ tay nào trật ra trước gây chèn ép trực tiếp trong ống cổ tay?',
    payload: {
      options: [
        {
          key: 'A',
          text: 'Xương thuyền',
          distractor_analysis: 'Sai: Xương thuyền là xương hay gãy nhất ở cổ tay (hõm lào giải phẫu), không phải xương hay trật ra trước vào ống cổ tay nhất.',
        },
        {
          key: 'B',
          text: 'Xương đậu',
          distractor_analysis: 'Sai: Xương đậu nằm phía trụ trong gân cơ gấp cổ tay trụ, liên quan tới kênh Guyon và thần kinh trụ.',
        },
        {
          key: 'C',
          text: 'Xương móc',
          distractor_analysis: 'Sai: Gãy móc xương móc gây tổn thương thần kinh trụ trong kênh Guyon.',
        },
        {
          key: 'D',
          text: 'Xương nguyệt',
          distractor_analysis: 'Đúng: Xương nguyệt là xương cổ tay hay trật ra trước nhất, đẩy trực tiếp vào ống cổ tay gây hội chứng ống cổ tay cấp (chèn ép thần kinh giữa).',
        },
      ],
      correct_key: 'D',
      explanation:
        'Xương nguyệt (Lunate) nằm ngay sau ống cổ tay và là xương cổ tay dễ trật ra trước nhất khi cổ tay duỗi quá mức. Khi trật ra trước, xương nguyệt chèn ép trực tiếp **thần kinh giữa** trong ống cổ tay gây tê bì mặt gan 3,5 ngón ngoài và yếu các cơ ô mô cái (hội chứng ống cổ tay cấp).',
    },
  },

  // 1 TRUE_FALSE_GROUP (4 statements a, b, c, d - chuẩn Y Hà Nội)
  {
    id: 'seed-001-tf-1',
    lesson_stt: '001',
    type: 'TRUE_FALSE_GROUP',
    difficulty: 'hard',
    reference: 'Bài giảng Giải phẫu học (Tập 1) – ĐH Y Hà Nội; Netter’s Atlas of Human Anatomy (8th Ed.)',
    source_citation: 'Ngân hàng kiến thức Giải phẫu Y Hà Nội – Đai vai & Chi trên',
    stem: 'Đánh giá tính ĐÚNG hoặc SAI cho từng nhận định sau về giải phẫu xương khớp đai vai và cẳng – bàn tay:',
    payload: {
      statements: [
        {
          key: 'a',
          text: 'Tại khuyết vai, động mạch trên vai đi trên dây chằng ngang vai trên, còn thần kinh trên vai đi dưới dây chằng này.',
          is_true: true,
          explanation:
            'ĐÚNG. Quy tắc "Army over the bridge, Navy under the bridge": Động mạch trên vai đi phía trên, thần kinh trên vai đi phía dưới dây chằng ngang vai trên.',
        },
        {
          key: 'b',
          text: 'Cơ dưới vai bám vào củ lớn xương cánh tay và thực hiện động tác xoay ngoài cánh tay.',
          is_true: false,
          explanation:
            'SAI. Cơ dưới vai là cơ duy nhất trong 4 cơ chóp xoay bám vào CỦ BÉ xương cánh tay và có chức năng XOAY TRONG cánh tay.',
        },
        {
          key: 'c',
          text: 'Các thớ sợi của màng gian cốt cẳng tay chạy chếch xuống dưới và vào trong từ xương quay sang xương trụ.',
          is_true: true,
          explanation:
            'ĐÚNG. Hướng sợi chếch giúp truyền lực nén từ bàn tay → đầu dưới xương quay → xương trụ → xương cánh tay khi chống tay.',
        },
        {
          key: 'd',
          text: 'Hàng gần xương cổ tay tham gia khớp quay – cổ tay gồm đủ cả 4 xương: thuyền, nguyệt, tháp và đậu.',
          is_true: false,
          explanation:
            'SAI. Chỉ có 3 xương thuyền, nguyệt, tháp tham gia khớp quay – cổ tay; xương đậu là xương vừng KHÔNG tham gia khớp cổ tay.',
        },
      ],
      summary_explanation:
        '4 bẫy kinh điển đề Đúng/Sai HMU: (1) Liên quan mạch–thần kinh trên vai tại khuyết vai; (2) Vị trí bám củ lớn vs củ bé của 4 cơ chóp xoay; (3) Hướng sợi màng gian cốt cẳng tay; (4) Xương đậu không tham gia khớp quay–cổ tay.',
    },
  },

  // 1 CLINICAL_CASE with 4 sequential questions (chuẩn gói mặc định 5 MCQ + 1 Đ/S + 1 Case 4 câu nhỏ)
  {
    id: 'seed-001-case-1',
    lesson_stt: '001',
    type: 'CLINICAL_CASE',
    difficulty: 'hard',
    reference: 'Giáo trình Giải phẫu & Ngoại CTCH – ĐH Y Hà Nội; Phác đồ xử trí gãy thân xương cánh tay – BV Hữu nghị Việt Đức / Sabiston Textbook of Surgery',
    source_citation: 'Case lâm sàng tích hợp Giải phẫu – Ngoại CTCH Y Hà Nội',
    stem: 'Ca lâm sàng: Tai nạn xe máy chấn thương cánh tay phải kèm liệt vận động bàn tay',
    payload: {
      patient_summary: 'Nam, 29 tuổi · Tai nạn giao thông tự ngã đập mặt ngoài cánh tay phải xuống nền cứng cách vào viện 2 giờ.',
      vignette_markdown:
        'Bệnh nhân nam 29 tuổi vào phòng cấp cứu trong tình trạng tỉnh táo, đau chói và mất cơ năng hoàn toàn cánh tay phải sau tai nạn xe máy.\n\n**Khám lâm sàng:**\n- Cánh tay phải sưng nề, biến dạng gập góc rõ ở đoạn 1/3 giữa, có cử động bất thường và tiếng lạo xạo xương.\n- Chi ấm, mạch quay bắt rõ đều 2 bên, thời gian đổ đầy mao mạch < 2 giây.\n- Khám thần kinh: Bệnh nhân **không thể duỗi cổ tay phải** (cổ tay rủ xuống), **không thể duỗi các khớp bàn – ngón tay**, mất cảm giác nông ở vùng **mu bàn tay kẽ ngón I–II**. Động tác gấp các ngón tay, khép/dạng ngón tay và cảm giác vùng mặt ngoài vai bình thường.',
      vitals: [
        { label: 'Mạch', value: '96 lần/phút' },
        { label: 'Huyết áp', value: '125/75 mmHg' },
        { label: 'SpO2', value: '99% (khí trời)' },
        { label: 'Nhiệt độ', value: '36.8°C' },
      ],
      labs: [
        { label: 'Mạch quay (P)', value: 'Rõ, đều' },
        { label: 'Duỗi cổ tay (P)', value: '0/5 (Liệt)', abnormal: true },
        { label: 'Cảm giác kẽ I–II mu tay', value: 'Mất hoàn toàn', abnormal: true },
        { label: 'Dạng vai / Cảm giác vai', value: 'Bình thường' },
      ],
      imaging:
        'X-quang cánh tay phải thẳng – nghiêng: Gãy chéo xoắn 1/3 giữa thân xương cánh tay phải (kiểu Holstein–Lewis), di lệch chồng ngắn 1.5 cm và di lệch sang bên.',
      image_url: '/images/upper-limb-anatomy.jpg',
      sub_questions: [
        {
          id: 'case-001-q1',
          order: 1,
          stage_label: 'Bước 1 · Chẩn đoán tổn thương phối hợp',
          stem: 'Dựa vào triệu chứng lâm sàng và hình ảnh X-quang, dây thần kinh nào bị tổn thương kèm theo ổ gãy?',
          options: [
            {
              key: 'A',
              text: 'Thần kinh nách',
              distractor_analysis: 'Sai: Cảm giác mặt ngoài vai bình thường và ổ gãy ở 1/3 giữa thân xương, không phải cổ phẫu thuật.',
            },
            {
              key: 'B',
              text: 'Thần kinh quay',
              distractor_analysis: 'Đúng: Điển hình của liệt thần kinh quay tại rãnh xoắn thân xương cánh tay (bàn tay rủ + mất cảm giác kẽ ngón I–II mu tay).',
            },
            {
              key: 'C',
              text: 'Thần kinh giữa',
              distractor_analysis: 'Sai: Bệnh nhân vẫn gấp ngón tay tốt; liệt thần kinh giữa gây mất đối chiếu ngón cái và tê 3.5 ngón ngoài mặt gan.',
            },
            {
              key: 'D',
              text: 'Thần kinh cơ bì',
              distractor_analysis: 'Sai: Thần kinh cơ bì chi phối khu cơ cánh tay trước (gấp khuỷu) và cảm giác mặt ngoài cẳng tay.',
            },
          ],
          correct_key: 'B',
          explanation:
            'Thần kinh quay chạy sát trực tiếp mặt sau thân xương cánh tay trong rãnh xoắn cùng động mạch cánh tay sâu. Gãy 1/3 giữa–dưới thân xương cánh tay (đặc biệt kiểu Holstein–Lewis) gây liệt thần kinh quay với tam chứng: bàn tay rủ, mất duỗi khớp bàn–ngón và mất cảm giác kẽ ngón I–II mặt mu.',
          reference: 'Bài giảng Giải phẫu học (Tập 1) – ĐH Y Hà Nội; Moore’s Clinically Oriented Anatomy (9th Ed.)',
        },
        {
          id: 'case-001-q2',
          order: 2,
          stage_label: 'Bước 2 · Định khu giải phẫu tinh tế',
          stem: 'Với vị trí tổn thương ở ca bệnh này, động tác DUỖI KHUỶU của bệnh nhân thường biểu hiện như thế nào?',
          options: [
            {
              key: 'A',
              text: 'Liệt hoàn toàn cơ tam đầu',
              distractor_analysis: 'Sai: Liệt hoàn toàn cơ tam đầu gặp khi tổn thương thần kinh quay ở cao (vùng nách), không phải ở rãnh xoắn.',
            },
            {
              key: 'B',
              text: 'Còn bảo tồn phần lớn',
              distractor_analysis: 'Đúng: Các nhánh chi phối đầu dài và đầu trong cơ tam đầu đã tách ra ở phía TRÊN rãnh xoắn nên duỗi khuỷu thường bảo tồn.',
            },
            {
              key: 'C',
              text: 'Mất kèm mất phản xạ nhị đầu',
              distractor_analysis: 'Sai: Phản xạ gân cơ nhị đầu do thần kinh cơ bì (C5–C6) đảm nhiệm, không liên quan thần kinh quay.',
            },
            {
              key: 'D',
              text: 'Mất hoàn toàn do liệt cơ khuỷu',
              distractor_analysis: 'Sai: Cơ khuỷu chỉ đóng góp phụ vào duỗi khuỷu, lực duỗi chính vẫn do cơ tam đầu đảm nhiệm.',
            },
          ],
          correct_key: 'B',
          explanation:
            'Bẫy định khu kinh điển trong đề Nội trú: tổn thương thần kinh quay tại **nách** (vd: chống nạng) gây mất cả **duỗi khuỷu** (cơ tam đầu) lẫn duỗi cổ tay; còn tổn thương tại **rãnh xoắn giữa thân xương cánh tay** thường **bảo tồn phần lớn động tác duỗi khuỷu** vì các nhánh chi phối đầu dài và đầu trong cơ tam đầu đã tách ra phía trên ổ gãy.',
          reference: 'Bài giảng Giải phẫu học (Tập 1) – ĐH Y Hà Nội',
        },
        {
          id: 'case-001-q3',
          order: 3,
          stage_label: 'Bước 3 · Hướng xử trí ban đầu',
          stem: 'Gãy kín thân xương cánh tay kèm liệt thần kinh nguyên phát, mạch quay rõ, chưa có biến chứng hở. Xử trí ban đầu ưu tiên nhất là gì?',
          options: [
            {
              key: 'A',
              text: 'Bất động ổ gãy, đeo nẹp nâng cổ tay, theo dõi',
              distractor_analysis: 'Đúng: 70–90% liệt TK quay nguyên phát trong gãy kín là đụng giập tạm thời (neurapraxia) tự hồi phục; bất động, đeo nẹp giữ tư thế chức năng và theo dõi sát (hoặc thám sát nếu mổ KHX / liệt thứ phát sau nắn).',
            },
            {
              key: 'B',
              text: 'Mở cân giải áp khoang cẳng tay cấp cứu',
              distractor_analysis: 'Sai: Đây là liệt thần kinh quay tại thân cánh tay, không phải hội chứng chèn ép khoang cẳng tay.',
            },
            {
              key: 'C',
              text: 'Khâu nối vi phẫu thần kinh quay trong 6 giờ',
              distractor_analysis: 'Sai: Tỷ lệ đứt rời thần kinh (neurotmesis) trong gãy kín thấp nên không có chỉ định mổ khâu nối thường quy ngay lập tức.',
            },
            {
              key: 'D',
              text: 'Cắt lọc ổ gãy, đặt khung cố định ngoài cấp cứu',
              distractor_analysis: 'Sai: Khung cố định ngoài cấp cứu chỉ định trong gãy hở độ III hoặc đa chấn thương mất máu nặng, không áp dụng cho gãy kín đơn thuần.',
            },
          ],
          correct_key: 'A',
          explanation:
            'Gãy kín thân xương cánh tay có liệt thần kinh quay nguyên phát chủ yếu là tổn thương dẫn truyền tạm thời (neurapraxia, hồi phục tự phát 70–90% sau 3–4 tháng). Nguyên tắc: bất động ổ gãy, đeo nẹp động giữ cổ tay duỗi nhẹ 20–30° chống co rút gân gấp và theo dõi Tinel/EMG.',
          reference: 'Bệnh học Ngoại khoa CTCH – ĐH Y Hà Nội; Hướng dẫn điều trị gãy thân xương cánh tay – BV Hữu nghị Việt Đức / Rockwood & Green’s Fractures in Adults',
        },
        {
          id: 'case-001-q4',
          order: 4,
          stage_label: 'Bước 4 · Chỉ định mổ thám sát & Theo dõi',
          stem: 'Nếu bệnh nhân được điều trị bảo tồn ban đầu, tình huống nào sau đây là chỉ định rõ ràng nhất để phẫu thuật thám sát thần kinh sớm?',
          options: [
            {
              key: 'A',
              text: 'Đau ổ gãy giảm chậm trong tuần đầu tiên',
              distractor_analysis: 'Sai: Đau giảm chậm trong tuần đầu là diễn biến bình thường sau gãy xương, không phải chỉ định mổ thám sát thần kinh.',
            },
            {
              key: 'B',
              text: 'Chưa thấy can xương rõ trên X-quang tuần thứ 2',
              distractor_analysis: 'Sai: Can xương trên X-quang thường chỉ thấy rõ từ tuần thứ 4–6 trở đi.',
            },
            {
              key: 'C',
              text: 'Liệt thần kinh xuất hiện thứ phát sau nắn kín',
              distractor_analysis: 'Đúng: Liệt thứ phát ngay sau nắn kín gợi ý dây thần kinh bị kẹt vào khe gãy, là chỉ định kinh điển phẫu thuật thám sát giải phóng thần kinh.',
            },
            {
              key: 'D',
              text: 'Tê bì kẽ ngón I–II còn tồn tại sau 10 ngày',
              distractor_analysis: 'Sai: Thời gian hồi phục thần kinh cần theo dõi tối thiểu 3–4 tháng (kèm điện cơ EMG) trước khi quyết định thám sát muộn.',
            },
          ],
          correct_key: 'C',
          explanation:
            'Các chỉ định kinh điển phẫu thuật thám sát sớm thần kinh quay trong gãy thân xương cánh tay gồm: (1) Gãy hở; (2) Tổn thương mạch máu cánh tay phối hợp; (3) Liệt thần kinh xuất hiện **thứ phát sau khi nắn kín** (nguy cơ kẹt dây thần kinh giữa hai đầu xương gãy); (4) Không có dấu hiệu hồi phục lâm sàng/điện cơ (EMG) sau 3–4 tháng theo dõi.',
          reference: 'Bệnh học Ngoại khoa CTCH – ĐH Y Hà Nội; Bệnh viện Hữu nghị Việt Đức / Rockwood & Green’s Fractures in Adults',
        },
      ],
    },
  },
];
