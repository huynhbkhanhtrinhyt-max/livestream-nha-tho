// Bộ từ khoá để "Lời tự động" biết mỗi dòng trên slide tựa đề là gì (Daniel yêu cầu 25/12: buổi lễ hiện "Giê-xu Đấng Cứu Ân Đơn ca" và
// lấy tên ca sĩ làm tên bài). THÊM TỪ MỚI Ở ĐÂY, không phải sửa luật: từ không dấu là so sau khi bỏ dấu, từ có dấu là phải đúng dấu.
// Cách dùng các danh sách này nằm ở titleParts.ts.

/** Bỏ dấu tiếng Việt, giữ hoa/thường: slide hay gõ thiếu dấu ("Trinh bay:"). */
export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')

/** Thể loại đứng một mình 1 dòng, kèm số bài, hoặc có ":" ("Biệt Thánh Ca", "Thánh Ca 547", "Diễn Văn II:"). Không dấu. */
export const GENRES = [
  'biet thanh ca', 'btc', 'thanh ca', 'ton vinh chua hang huu', 'tvchh', 'lien khuc', 'thi ca', 'dien van', 'su diep giang sinh', 'su diep phuc sinh',
  'su diep', 'nhac canh', 'hoat canh', 'vu khuc', 'mua minh hoa', 'mua', 'kich', 'hat ton vinh', 'thanh nhac',
] // prettier-ignore
/** Viết tắt hay gặp trên slide → tên đầy đủ hiện lên live. */
export const GENRE_SHORT: Record<string, string> = { btc: 'Biệt Thánh Ca', tvchh: 'Tôn Vinh Chúa Hằng Hữu' }

/** Hình thức biểu diễn. Không dấu; có thể kèm nam / nữ / thiếu nhi… ("Đơn ca nữ", "Tốp ca Thanh Niên"). */
export const FORMS = [
  'don ca', 'song ca', 'tam ca', 'tu ca', 'ngu ca', 'top ca', 'hop ca', 'dong ca', 'hop xuong', 'linh xuong', 'dan ca khuc', 'doc tau', 'song tau',
  'tam tau', 'tu tau', 'hoa tau', 'doc xuong',
] // prettier-ignore
export const FORM_TAILS = ['nam nu', 'nam', 'nu', 'thieu nhi', 'thieu nien', 'thanh nien', 'phu nu', 'trang nien']

/** Nhãn đứng trước tên người trình bày. Không dấu. */
export const CREDITS = ['trinh bay', 'the hien', 'bieu dien', 'thuc hien', 'nguoi hat', 'tieng hat', 'ca si']

/** Chữ mở đầu tên một ban / nhóm. CÓ dấu ("Ban Thanh Niên" khác "Bạn hữu"). */
export const GROUPS = [
  'toàn ban', 'đại ban', 'nam ban', 'nữ ban', 'liên ban', 'hợp ban', 'ban', 'ca đoàn', 'nhóm', 'lớp', 'chi phái', 'hội chúng', 'dàn nhạc', 'tổ',
] // prettier-ignore

/** Cách xưng hô đứng trước tên người. CÓ dấu ("Anh Phúc Khang" khác "Ánh Sao"). */
export const HONORIFICS = [
  'mục sư nhiệm chức', 'mục sư', 'truyền đạo', 'chấp sự', 'nghệ sĩ', 'ca sĩ', 'msnc', 'ms', 'tđ', 'cs', 'ns', 'anh', 'chị', 'cô', 'chú', 'bác', 'ông', 'bà',
  'em', 'bé', 'cháu', 'thầy',
] // prettier-ignore

const words = (text: string) => new Set(text.trim().split(/\s+/))

export const SURNAMES = words(`
nguyễn trần lê phạm hoàng huỳnh phan vũ võ đặng bùi đỗ hồ ngô dương lý đinh đoàn cao trịnh lâm mai tô tạ hà lương châu thái tăng tống
đào trương lưu phùng quách từ kiều thạch triệu diệp doãn đàm khổng la lại nghiêm ông phó tôn vương văn y h' k' siu ksor rơ rah nay
`)

/** Tiếng hay dùng làm tên đệm / tên người Việt. CÓ dấu, cả 2 kiểu bỏ dấu (hoà / hòa). */
export const NAME_SYLLABLES = words(`
an ân anh ánh ái bách bảo bằng bích bình ca cẩm cảnh cát châu chi chiến chính chung công cúc cương cường đại đan đăng đạo đạt diễm diệp diệu
điền đình định đoan đoàn đông đồng đức dũng dung duy duyên giang giao hà hải hân hằng hạnh hanh hào hảo hậu hiền hiển hiệp hiếu hoa hoà hòa
hoài hoan hoàn hoàng hồng huân huệ hùng hưng hương hường hữu huy huyền kha khả khải khang khánh khiêm khoa khôi khuê kiên kiệt kiều kim kỳ
lam lâm lan lễ lệ liên liễu linh loan lộc lợi long luân luận ly mai mẫn mạnh minh mơ mỹ my na nam nga ngà ngân nghi nghĩa ngọc nguyên nguyệt
nhã nhàn nhân nhật nhi nhiên như nhung niềm oanh phát phi phong phú phúc phụng phước phương phượng quân quang quế quốc quý quyên quyền quyết
quỳnh sa san sang sáng sinh sơn sương tài tâm tân tấn thạch thái thắm thắng thanh thành thảo thế thi thị thiên thiện thịnh thọ thoa thơ thu thư
thuận thục thương thuỳ thùy thuý thúy thuỷ thủy thuyên tiên tiến tiệp tín tính tình toàn toản trà trâm trân trang tráng trí triết triều trinh
trọng trúc trung trường tú tuấn tuệ tùng tường tuyên tuyền tuyết uyên vân văn vi viên việt vinh vũ vương vy xuân xuyến ý yên yến
`)

/** Tiếng gần như chỉ có trong tên bài hát, lời hát: dòng có 1 tiếng này thì không phải tên người. CÓ dấu. */
export const TITLE_SYLLABLES = words(`
chúa ngài cha con giê-xu giêsu jesus jêsus jê-sus emmanuel em-ma-nu-ên ha-lê-lu-gia hallelujah halleluia noel nô-en đấng thánh thần thiên-sứ cứu
chuộc thập giá tội ôi ơi hỡi hãy xin nguyện lạy mừng ngợi khen tạ cảm dâng tôn thờ yêu tôi ta mình người trong trên dưới giữa cho của là và với
đến về vào ra đêm ngày mùa sao trời đất đời lòng tin thật mới những một mọi muôn hát bài ca-khúc không này kia nào khi đây đó được sẽ đã đang vua nước
dân ước lời ngôi bên gần xa cùng mau chiếu cả thay lớn rất vì từ niềm-vui giáng nay vui
`)

/** Cụm chữ trùng tên người nhưng hầu như luôn là chữ trong tên bài. CÓ dấu. */
export const NOT_NAMES = new Set(['vinh quang', 'bình an', 'an bình', 'hồng ân', 'thiên ân', 'ánh sáng', 'quyền năng', 'nhân ái', 'giáng sinh', 'phục sinh', 'thiên đàng'])
