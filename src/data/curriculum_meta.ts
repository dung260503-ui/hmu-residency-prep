export interface ModuleInfo {
  code: string; // "M01" .. "M18"
  name: string;
  shortName: string;
}

export const MODULES_18: ModuleInfo[] = [
  { code: 'M01', name: 'Cơ sở Y học, Dự phòng & Kỹ năng Lâm sàng', shortName: 'Cơ sở & Kỹ năng' },
  { code: 'M02', name: 'Cơ xương khớp', shortName: 'Cơ xương khớp' },
  { code: 'M03', name: 'Tim mạch', shortName: 'Tim mạch' },
  { code: 'M04', name: 'Hô hấp', shortName: 'Hô hấp' },
  { code: 'M05', name: 'Tiêu hóa – Gan mật – Ngoại tiêu hóa', shortName: 'Tiêu hóa' },
  { code: 'M06', name: 'Thận – Tiết niệu', shortName: 'Thận – Niệu' },
  { code: 'M07', name: 'Thần kinh', shortName: 'Thần kinh' },
  { code: 'M08', name: 'Nội tiết – Dinh dưỡng – Chuyển hóa', shortName: 'Nội tiết' },
  { code: 'M09', name: 'Huyết học – Truyền máu', shortName: 'Huyết học' },
  { code: 'M10', name: 'Miễn dịch – Tự miễn', shortName: 'Miễn dịch' },
  { code: 'M11', name: 'Truyền nhiễm', shortName: 'Truyền nhiễm' },
  { code: 'M12', name: 'Tai Mũi Họng – Mắt – Da liễu', shortName: 'TMH – Mắt – Da' },
  { code: 'M13', name: 'Sức khỏe Tâm thần & Hành vi', shortName: 'Tâm thần' },
  { code: 'M14', name: 'Ung bướu', shortName: 'Ung bướu' },
  { code: 'M15', name: 'Sản phụ khoa & Nam khoa', shortName: 'Sản phụ khoa' },
  { code: 'M16', name: 'Nhi khoa & Sơ sinh', shortName: 'Nhi khoa' },
  { code: 'M17', name: 'Hồi sức Cấp cứu – Điện giải – Chống độc', shortName: 'Hồi sức Cấp cứu' },
  { code: 'M18', name: 'Ngoại khoa – Chấn thương chỉnh hình – Mạch máu', shortName: 'Ngoại – Chấn thương' },
];

export const MODULE_MAP = new Map(MODULES_18.map((m) => [m.code, m]));

export function getModuleCodeFromLessonCode(lessonCode: string): string {
  const m = lessonCode.match(/^(M\d{2})\./i);
  return m ? m[1].toUpperCase() : 'M01';
}

/**
 * Ánh xạ các bài học trong 321 bài khớp trực tiếp với 128 vấn đề chuyên môn cốt lõi
 * của Hội đồng Y khoa Quốc gia Việt Nam (Quyết định 22/QĐ-HĐYKQG ngày 21/04/2026).
 */
export const CCHN_128_STT_SET = new Set<string>([
  // Khoa học xã hội, Thống kê, Dịch tễ, Chủng ngừa, Tầm soát (CCHN #1, #107, #123–128)
  '072', '073', '074', '075', '077', '078', '079', '080',
  // Cấp cứu, Sốc, Phản vệ, Điện giải, Khí máu, Ngộ độc, Đa cơ quan (CCHN #5, #48, #73, #101–105, #111–113, #115, #122)
  '081', '084', '086', '087', '088', '090', '091', '092', '093', '094', '095', '096', '097', '098', '099', '100',
  // Huyết học (CCHN #6–9)
  '101', '102', '104', '107',
  // Cơ xương khớp không chấn thương (CCHN #31–32)
  '115', '116',
  // Hô hấp & TMH (CCHN #38–47)
  '117', '118', '119', '120', '121', '122', '123', '124', '125', '133',
  // Tiêu hóa (CCHN #49–64)
  '135', '136', '137', '139', '140', '141', '142', '143', '144', '145', '146', '147', '148', '152', '231', '232',
  // Thần kinh & Giác quan (CCHN #14–23, #114)
  '153', '155', '156', '157', '158', '159', '160', '161', '162', '163', '165', '166',
  // Nội tiết – Dinh dưỡng – Chuyển hóa (CCHN #94–100)
  '169', '172', '173', '175', '176', '177', '178',
  // Thận – Tiết niệu (CCHN #65–72)
  '179', '180', '182', '183', '184', '185', '186', '238',
  // Tim mạch & Mạch máu (CCHN #33–37)
  '188', '189', '190', '192', '246',
  // Miễn dịch / Truyền nhiễm / Da liễu / Tâm thần (CCHN #2, #4, #11–13, #24–26)
  '197', '198', '200', '201', '202', '203', '204', '207',
  // Chấn thương, Chỉnh hình, Phẫu thuật & Kiểm soát đau (CCHN #27–30, #108–110, #117–121)
  '209', '210', '211', '212', '213', '215', '217', '218', '219', '226', '247', '248', '249',
  // Sơ sinh & Phát triển trẻ em (CCHN #3, #10, #106)
  '253', '254', '256',
  // Sản phụ khoa & SKSS (CCHN #74–93, #116)
  '283', '284', '286', '287', '288', '290', '297', '298', '299', '300', '304', '305',
  '308', '309', '310', '311', '312', '313', '316', '317', '320',
]);

export function isCchn128Lesson(stt: string): boolean {
  return CCHN_128_STT_SET.has(stt);
}

export const FREE_TRIAL_MAX_STT = 15; // Gói Miễn phí mở khóa sẵn 15 bài đầu (001–015) để học thử
