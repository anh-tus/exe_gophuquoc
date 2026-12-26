/**
 * Every string shown on the website, in Vietnamese and English.
 * Keep copy here instead of inline ternaries so a new language is one object.
 */
import type { Lang } from '../app/catalog';

export type AssistantCopy = {
  heading: string;
  intro: string;
  placeholder: string;
  send: string;
  loading: string;
  privacy: string;
  fallback: string;
  retry: string;
  demo: string;
  you: string;
  assistant: string;
  failureNetwork: string;
  failureRoute: string;
  failureServer: string;
  failureBusy: string;
  failureTimeout: string;
  failureFormat: string;
  failureKey: string;
  failureAuth: string;
  failureProvider: string;
  failureRate: string;
};

export const assistantCopy: Record<Lang, AssistantCopy> = {
  vi: {
    heading: 'GOPU AI · Phú Quốc',
    intro: 'Chia sẻ số ngày, số người, ngân sách tổng và điều bạn thích. Mình sẽ hỏi thêm nếu cần.',
    placeholder: 'Ví dụ: 3 ngày, 5 người, ngân sách 20 triệu…',
    send: 'Gửi',
    loading: 'Đang lên gợi ý…',
    privacy:
      'Khi bắt đầu, nội dung chat sẽ được gửi tới Gemini để tạo gợi ý. Không gửi thông tin tài khoản hoặc thanh toán; tránh nhập thông tin cá nhân.',
    fallback: 'Tạo lịch trình mẫu',
    retry: 'Thử lại',
    demo: 'Gợi ý từ dữ liệu minh họa; giá chưa xác minh và không thể hiện tình trạng còn chỗ.',
    you: 'Bạn',
    assistant: 'GOPU AI',
    failureNetwork: 'Chưa kết nối được Gemini. Tin nhắn của bạn vẫn được giữ lại; bạn có thể thử lại hoặc tiếp tục với lịch trình mẫu.',
    failureRoute: 'Không tìm thấy API chat trên máy chủ web đang mở. Hãy khởi động lại ứng dụng Next.js rồi thử lại.',
    failureServer: 'Không kết nối được tới máy chủ web. Hãy kiểm tra ứng dụng Next.js đang chạy rồi thử lại.',
    failureBusy: 'Gemini đang bận hoặc đã chạm giới hạn tạm thời. Tin nhắn vẫn được giữ lại; hãy thử lại sau ít phút.',
    failureTimeout: 'Gemini phản hồi quá lâu. Tin nhắn vẫn được giữ lại; hãy thử lại hoặc chỉnh câu hỏi ngắn hơn.',
    failureFormat: 'GOPU AI chưa tạo được kế hoạch phù hợp. Tin nhắn vẫn được giữ lại; hãy thử diễn đạt lại hoặc dùng lịch trình mẫu.',
    failureKey: 'Chưa cấu hình được Gemini API key trên máy chủ local.',
    failureAuth: 'Gemini API key không hợp lệ hoặc chưa có quyền truy cập. Hãy tạo khóa Gemini trong Google AI Studio và cập nhật GEMINI_API_KEY trên máy chủ.',
    failureProvider: 'Gemini từ chối yêu cầu. Hãy kiểm tra tên model và quyền sử dụng API key trong cấu hình local.',
    failureRate: 'Bạn đang gửi hơi nhanh. Hãy chờ một chút rồi thử lại.',
  },
  en: {
    heading: 'GOPU AI · Phu Quoc',
    intro: 'Share your trip length, group size, total budget, and interests. I’ll ask follow-up questions if needed.',
    placeholder: 'For example: 3 days, 5 people, 20 million VND…',
    send: 'Send',
    loading: 'Preparing suggestions…',
    privacy:
      'When you start, your chat will be sent to Gemini to create suggestions. Do not include account, payment, or personal information.',
    fallback: 'Create sample itinerary',
    retry: 'Try again',
    demo: 'Suggestions use illustrative data; prices are unverified and availability is not shown.',
    you: 'You',
    assistant: 'GOPU AI',
    failureNetwork: 'Gemini could not be reached. Your message is still here; retry or continue with a sample itinerary.',
    failureRoute: 'The chat API was not found on this web server. Restart the Next.js app and try again.',
    failureServer: 'The web server could not be reached. Check that the Next.js app is running and try again.',
    failureBusy: 'Gemini is busy or temporarily rate limited. Your message is still here; try again in a moment.',
    failureTimeout: 'Gemini took too long to respond. Your message is still here; retry or shorten the request.',
    failureFormat: 'GOPU AI could not shape that into a plan. Your message is still here; rephrase or use the sample planner.',
    failureKey: 'The Gemini API key is not configured on the local server.',
    failureAuth: 'The Gemini API key is invalid or lacks access. Create a Gemini key in Google AI Studio and update GEMINI_API_KEY on the server.',
    failureProvider: 'Gemini rejected the request. Check the configured model and API key access on the local server.',
    failureRate: 'You are sending requests too quickly. Wait a moment and retry.',
  },
};

/** Maps a server error code to a sentence a traveller can act on. */
export function assistantErrorText(code: string, copy: AssistantCopy): string {
  switch (code) {
    case 'GEMINI_OVERLOADED':
      return copy.failureBusy;
    case 'GEMINI_TIMEOUT':
      return copy.failureTimeout;
    case 'GEMINI_INVALID_REPLY':
      return copy.failureFormat;
    case 'GEMINI_NOT_CONFIGURED':
      return copy.failureKey;
    case 'GEMINI_AUTH_ERROR':
      return copy.failureAuth;
    case 'GEMINI_PROVIDER_ERROR':
      return copy.failureProvider;
    case 'LOCAL_RATE_LIMIT':
      return copy.failureRate;
    case 'CHAT_API_NOT_FOUND':
      return copy.failureRoute;
    case 'CHAT_API_UNREACHABLE':
      return copy.failureServer;
    default:
      return copy.failureNetwork;
  }
}

/** Only `pnpm dev:local` starts the website with sign-in; visitors never see this hint. */
const isDev = process.env.NODE_ENV === 'development';

const bookingVi = {
  categories: { TOUR: 'Tour & trải nghiệm', STAY: 'Lưu trú', TRANSPORT: 'Di chuyển & thuê xe', SPA: 'Spa & thư giãn', LAUNDRY: 'Giặt là' },
  units: { TOUR: '/ khách', STAY: '/ phòng / đêm', TRANSPORT: '/ xe', SPA: '/ khách', LAUNDRY: '/ kg' },
  quantities: { TOUR: 'Số khách', STAY: 'Số phòng', TRANSPORT: 'Số xe', SPA: 'Số khách', LAUNDRY: 'Số kg' },
  sample: 'Dữ liệu mẫu',
  sampleNote: 'Giá, lịch, điểm hẹn và điều kiện của dịch vụ này là dữ liệu mẫu để thử hệ thống, chưa được nhà cung cấp xác minh.',
  from: 'Từ',
  close: 'Đóng',
  loading: 'Đang tải…',
  retry: 'Thử lại',
  unreachable: 'Chưa kết nối được máy chủ GOPU. Hãy thử lại sau ít phút.',
  catalog: {
    title: 'Tìm dịch vụ',
    intro: 'Tìm dịch vụ, xem lịch còn chỗ và gửi yêu cầu đặt. Bạn thanh toán trực tiếp cho nhà cung cấp.',
    search: 'Tìm theo tên hoặc mô tả', category: 'Danh mục', allCategories: 'Tất cả danh mục', area: 'Khu vực', allAreas: 'Toàn đảo Phú Quốc',
    price: 'Mức giá', anyPrice: 'Mọi mức giá', under: 'Dưới 500.000 ₫', middle: '500.000 ₫ – 1 triệu', above: 'Trên 1 triệu',
    date: 'Ngày sử dụng', guests: 'Số lượng', reset: 'Đặt lại', sort: 'Sắp xếp', newest: 'Mới nhất', cheap: 'Giá tăng dần', expensive: 'Giá giảm dần',
    found: (count: number) => `${count} dịch vụ phù hợp`, empty: 'Không có dịch vụ nào khớp bộ lọc.', ask: 'Thêm vào lịch', view: 'Xem & đặt',
    map: 'Vị trí', directions: 'Mở Google Maps', showOnMap: 'Xem vị trí',
  },
  detail: {
    back: 'Quay lại', share: 'Chia sẻ', copied: 'Đã sao chép liên kết.', copyFailed: 'Chưa sao chép được. Hãy sao chép địa chỉ trên trình duyệt.',
    illustration: 'Ảnh minh họa', facts: 'Thông tin chính', duration: 'Thời lượng', perBooking: 'mỗi lần đặt', payment: 'Thanh toán', payDirect: 'Trả trực tiếp cho nhà cung cấp',
    range: (min: number, max: number) => (min === max ? `${min}` : `${min} đến ${max}`),
    cancelTitle: 'Chính sách hủy', FLEXIBLE: 'Hủy linh hoạt', NON_REFUNDABLE: 'Không hoàn tiền',
    cancelAny: 'Bạn tự hủy được trên web trước giờ bắt đầu.', noDeposit: 'GOPU hiện chưa thu cọc. Nếu đơn có tiền cọc, mức hoàn là:', nonRefundable: 'Nếu đơn có tiền cọc, khoản này không được hoàn khi bạn hủy.',
    refunds: {
      STAY: [['Trước 72 giờ', 'Hoàn 100%'], ['Từ 24 đến 72 giờ', 'Hoàn 50%'], ['Dưới 24 giờ', 'Không hoàn']],
      LAUNDRY: [['Trước khi nhận đồ', 'Hoàn 100%'], ['Sau khi nhận đồ', 'Không hoàn']],
      other: [['Trước 24 giờ', 'Hoàn 100%'], ['Từ 6 đến 24 giờ', 'Hoàn 50%'], ['Dưới 6 giờ', 'Không hoàn']],
    },
    place: 'Vị trí', mapNote: 'Bản đồ chỉ mang tính minh họa. Mở Google Maps để xem đường đi.', mapLabel: (area: string) => `Bản đồ minh họa vị trí ở ${area}`,
    askTitle: 'Cần hỏi trước khi đi', askBody: (items: string) => `GOPU chưa có thông tin về ${items}. Bạn có thể hỏi trong ô ghi chú khi đặt.`,
    unknown: { meetingPoint: 'điểm hẹn cụ thể', age: 'giới hạn tuổi', includes: 'những gì đã gồm trong giá' },
    meetingPoint: 'Điểm hẹn', includes: 'Giá đã gồm', age: 'Độ tuổi', minAge: (age: number) => (age === 0 ? 'Mọi lứa tuổi' : `Từ ${age} tuổi`),
    similar: 'So sánh dịch vụ cùng loại', book: 'Đặt dịch vụ', choose: 'Chọn ngày giờ',
  },
  dialog: {
    offering: 'Gói dịch vụ', less: 'Giảm', more: 'Tăng', date: 'Ngày', time: 'Giờ', remaining: (count: number) => `còn ${count}`, noSlots: 'Dịch vụ này hiện chưa có lịch trống.',
    limit: (min: number, max: number) => `từ ${min} đến ${max}`, name: 'Họ tên người liên hệ', phone: 'Số điện thoại / Zalo', email: 'Email', note: 'Ghi chú (không bắt buộc)',
    total: 'Tổng dự kiến', pay: 'Trả trực tiếp cho nhà cung cấp, GOPU chưa thu tiền.', privacy: 'Thông tin liên hệ chỉ dùng để xác nhận đơn này.',
    submit: 'Gửi yêu cầu đặt', submitting: 'Đang gửi…', signIn: 'Đăng nhập để đặt', notFound: 'Dịch vụ này không còn được bán.',
    doneTitle: 'Đã gửi yêu cầu', doneBody: 'GOPU đang giữ chỗ cho bạn trong tối đa 2 giờ để chờ xác nhận. Đơn chỉ chắc chắn khi chuyển sang “Đã xác nhận”.', viewBookings: 'Xem đơn của tôi',
  },
  account: {
    signIn: 'Đăng nhập', signOut: 'Đăng xuất', unconfigured: isDev ? 'Đăng nhập chưa bật. Dừng lệnh đang chạy website, chạy pnpm dev:local rồi tải lại trang.' : 'Đăng nhập chưa được cấu hình trên môi trường này.', failed: 'Chưa đăng nhập được. Hãy thử lại.', loading: 'Đang kiểm tra đăng nhập',
    titles: { signIn: 'Đăng nhập', register: 'Tạo tài khoản', reset: 'Đặt lại mật khẩu', verify: 'Xác minh email', offline: 'Chưa kết nối được' },
    actions: { signIn: 'Đăng nhập', register: 'Tạo tài khoản', reset: 'Gửi link đặt lại' },
    name: 'Họ tên', email: 'Email', password: 'Mật khẩu', passwordRule: 'Ít nhất 8 ký tự.', passwordNeeded: 'Hãy nhập mật khẩu.', showPassword: 'Hiện', hidePassword: 'Ẩn',
    forgot: 'Quên mật khẩu?', google: 'Tiếp tục với Google', noAccount: 'Chưa có tài khoản?', hasAccount: 'Đã có tài khoản?', backToSignIn: 'Quay lại đăng nhập',
    resetBody: 'Nhập email của bạn, GOPU sẽ gửi link để đặt mật khẩu mới.',
    resetSent: `Nếu email này có tài khoản, link đặt lại mật khẩu đang được gửi tới.${isDev ? ' Khi chạy trên máy, link nằm trong cửa sổ chạy pnpm dev:local.' : ''}`,
    notSent: 'Đã tạo tài khoản nhưng chưa gửi được thư. Hãy bấm Gửi lại link.',
    googleOnly: 'Email này chỉ đăng nhập được bằng Google. Hãy chọn Tiếp tục với Google.',
    unverified: 'Bạn cần xác minh email trước khi đặt dịch vụ.',
    verifyBody: 'Mở link xác minh trong thư gửi tới',
    verifyHint: isDev ? 'Khi chạy trên máy, không có thư nào được gửi. Link nằm trong cửa sổ chạy pnpm dev:local.' : 'Chưa thấy thư? Hãy xem cả mục thư rác.',
    verified: 'Tôi đã xác minh', notYet: 'Email chưa được xác minh. Hãy mở link trong thư rồi thử lại.', resend: 'Gửi lại link', resent: 'Đã gửi lại link xác minh.', otherAccount: 'Dùng email khác',
    errors: {
      credentials: 'Email hoặc mật khẩu không đúng. Nếu trước đây bạn dùng Google, hãy chọn Tiếp tục với Google.', emailUsed: 'Email này đã có tài khoản. Hãy đăng nhập, hoặc chọn Tiếp tục với Google.',
      email: 'Email chưa đúng. Hãy kiểm tra lại, ví dụ ten@gmail.com.', weak: 'Mật khẩu cần ít nhất 8 ký tự.', tooMany: 'Bạn đã thử quá nhiều lần. Hãy chờ vài phút rồi thử lại.',
      popup: 'Trình duyệt đã chặn cửa sổ Google. Hãy cho phép cửa sổ bật lên rồi thử lại.',
    },
  },
  bookings: {
    title: 'Đơn của tôi', intro: 'Theo dõi các yêu cầu đặt dịch vụ của bạn.', signedOut: 'Đăng nhập để xem đơn của bạn.', empty: 'Bạn chưa có đơn nào.', explore: 'Khám phá dịch vụ',
    steps: ['Đã gửi', 'Đã xác nhận', 'Đã sử dụng'], heldUntil: (time: string) => `Đang giữ chỗ đến ${time}.`,
    code: 'Mã đơn', cancel: 'Hủy đơn', cancelAsk: 'Hủy đơn này?', cancelYes: 'Xác nhận hủy', cancelNo: 'Giữ đơn', cancelled: 'Đã hủy đơn.', reason: 'Lý do', concierge: 'Yêu cầu hỗ trợ', refresh: 'Tải lại',
  },
  review: {
    title: 'Dịch vụ này thế nào?', stars: (count: number) => `${count} trên 5 sao`, words: ['Rất tệ', 'Chưa tốt', 'Tạm được', 'Tốt', 'Rất tốt'],
    comment: 'Nhận xét (không bắt buộc)', privacy: 'GOPU đọc đánh giá để cải thiện dịch vụ, chưa đăng công khai.', choose: 'Hãy chọn số sao trước khi gửi.',
    send: 'Gửi đánh giá', sending: 'Đang gửi…', thanks: 'Cảm ơn bạn đã đánh giá.', yours: 'Đánh giá của bạn', later: 'Bạn có thể đánh giá khi đơn hoàn thành, sau khoảng 24 giờ.',
  },
  statuses: {
    AWAITING_DEPOSIT: 'Chờ đặt cọc', PAYMENT_SUBMITTED: 'Đang kiểm tra thanh toán', PENDING_PARTNER: 'Chờ xác nhận', ESCALATED: 'GOPU đang xử lý', CONFIRMED: 'Đã xác nhận',
    CANCELLED: 'Đã hủy', EXPIRED: 'Hết hạn, chưa được xác nhận', SERVICE_DELIVERED: 'Đã sử dụng', COMPLETED: 'Hoàn thành',
  },
  errors: {
    conflict: 'Chỗ này vừa hết hoặc đơn đã thay đổi. Hãy kiểm tra lại rồi thử lần nữa.',
    invalid: 'Thông tin chưa hợp lệ. Hãy kiểm tra số điện thoại, email, giờ và số lượng.',
    unauthorized: 'Phiên đăng nhập đã hết. Hãy đăng nhập lại.',
    tooMany: 'Bạn đang có quá nhiều yêu cầu. Hãy chờ các đơn trước được trả lời rồi thử lại.',
    other: 'Có lỗi xảy ra. Hãy thử lại.',
  },
};

export type BookingCopy = typeof bookingVi;

export const bookingCopy: Record<'vi' | 'en', BookingCopy> = {
  vi: bookingVi,
  en: {
    categories: { TOUR: 'Tours & experiences', STAY: 'Stays', TRANSPORT: 'Transport & rentals', SPA: 'Spa & wellness', LAUNDRY: 'Laundry' },
    units: { TOUR: '/ guest', STAY: '/ room / night', TRANSPORT: '/ vehicle', SPA: '/ guest', LAUNDRY: '/ kg' },
    quantities: { TOUR: 'Guests', STAY: 'Rooms', TRANSPORT: 'Vehicles', SPA: 'Guests', LAUNDRY: 'Kilograms' },
    sample: 'Sample data',
    sampleNote: 'The price, schedule, meeting point and terms of this service are sample data for testing and are not verified by the provider.',
    from: 'From',
    close: 'Close',
    loading: 'Loading…',
    retry: 'Try again',
    unreachable: 'The GOPU server cannot be reached. Please try again in a few minutes.',
    catalog: {
      title: 'Find a service',
      intro: 'Find a service, check open times and send a booking request. You pay the provider directly.',
      search: 'Search by name or description', category: 'Category', allCategories: 'All categories', area: 'Area', allAreas: 'All of Phu Quoc',
      price: 'Price', anyPrice: 'Any price', under: 'Under 500,000 ₫', middle: '500,000 ₫ – 1 million', above: 'Over 1 million',
      date: 'Date', guests: 'Quantity', reset: 'Reset', sort: 'Sort', newest: 'Newest', cheap: 'Price: low to high', expensive: 'Price: high to low',
      found: (count: number) => `${count} matching ${count === 1 ? 'service' : 'services'}`, empty: 'No service matches these filters.', ask: 'Add to plan', view: 'View & book',
      map: 'Location', directions: 'Open Google Maps', showOnMap: 'Show location',
    },
    detail: {
      back: 'Back', share: 'Share', copied: 'Link copied.', copyFailed: 'The link was not copied. Copy the address from your browser instead.',
      illustration: 'Illustrative photo', facts: 'Key facts', duration: 'Duration', perBooking: 'per booking', payment: 'Payment', payDirect: 'Pay the provider directly',
      range: (min: number, max: number) => (min === max ? `${min}` : `${min} to ${max}`),
      cancelTitle: 'Cancellation policy', FLEXIBLE: 'Flexible cancellation', NON_REFUNDABLE: 'Non-refundable',
      cancelAny: 'You can cancel on this site before the start time.', noDeposit: 'GOPU does not take deposits yet. If a booking has a deposit, you get back:', nonRefundable: 'If a booking has a deposit, it is not returned when you cancel.',
      refunds: {
        STAY: [['More than 72 hours before', '100% back'], ['24 to 72 hours before', '50% back'], ['Less than 24 hours before', 'Nothing back']],
        LAUNDRY: [['Before pickup', '100% back'], ['After pickup', 'Nothing back']],
        other: [['More than 24 hours before', '100% back'], ['6 to 24 hours before', '50% back'], ['Less than 6 hours before', 'Nothing back']],
      },
      place: 'Location', mapNote: 'This map is only an illustration. Open Google Maps for directions.', mapLabel: (area: string) => `Illustrative map showing a place in ${area}`,
      askTitle: 'Ask before you go', askBody: (items: string) => `GOPU does not have this information yet: ${items}. You can ask in the note when you book.`,
      unknown: { meetingPoint: 'the exact meeting point', age: 'age limits', includes: 'what the price includes' },
      meetingPoint: 'Meeting point', includes: 'Price includes', age: 'Ages', minAge: (age: number) => (age === 0 ? 'All ages' : `${age} and over`),
      similar: 'Compare similar services', book: 'Book this service', choose: 'Choose a time',
    },
    dialog: {
      offering: 'Package', less: 'Decrease', more: 'Increase', date: 'Date', time: 'Time', remaining: (count: number) => `${count} left`, noSlots: 'This service has no open times right now.',
      limit: (min: number, max: number) => `${min} to ${max}`, name: 'Contact name', phone: 'Phone / Zalo', email: 'Email', note: 'Note (optional)',
      total: 'Estimated total', pay: 'Pay the provider directly. GOPU does not charge you.', privacy: 'Contact details are only used to confirm this booking.',
      submit: 'Send booking request', submitting: 'Sending…', signIn: 'Sign in to book', notFound: 'This service is no longer available.',
      doneTitle: 'Request sent', doneBody: 'GOPU is holding your places for up to 2 hours while it is confirmed. The booking is only final once it shows “Confirmed”.', viewBookings: 'View my bookings',
    },
    account: {
      signIn: 'Sign in', signOut: 'Sign out', unconfigured: isDev ? 'Sign-in is off. Stop the website, run pnpm dev:local, then reload this page.' : 'Sign-in is not configured in this environment.', failed: 'Sign-in did not complete. Please try again.', loading: 'Checking sign-in',
      titles: { signIn: 'Sign in', register: 'Create an account', reset: 'Reset your password', verify: 'Verify your email', offline: 'No connection' },
      actions: { signIn: 'Sign in', register: 'Create account', reset: 'Send reset link' },
      name: 'Full name', email: 'Email', password: 'Password', passwordRule: 'At least 8 characters.', passwordNeeded: 'Enter your password.', showPassword: 'Show', hidePassword: 'Hide',
      forgot: 'Forgot your password?', google: 'Continue with Google', noAccount: 'New to GOPU?', hasAccount: 'Already have an account?', backToSignIn: 'Back to sign in',
      resetBody: 'Enter your email and GOPU will send a link to set a new password.',
      resetSent: `If this email has an account, a link to set a new password is on its way.${isDev ? ' On this computer, find the link in the window running pnpm dev:local.' : ''}`,
      notSent: 'Your account was created, but the email was not sent. Choose Send the link again.',
      googleOnly: 'This email can only sign in with Google. Choose Continue with Google.',
      unverified: 'Verify your email before you book.',
      verifyBody: 'Open the verification link sent to',
      verifyHint: isDev ? 'On this computer no email is sent. Find the link in the window running pnpm dev:local.' : 'No email yet? Check your spam folder too.',
      verified: 'I have verified it', notYet: 'This email is not verified yet. Open the link in the email, then try again.', resend: 'Send the link again', resent: 'The verification link was sent again.', otherAccount: 'Use another email',
      errors: {
        credentials: 'The email or password is not correct. If you used Google before, choose Continue with Google.', emailUsed: 'This email already has an account. Sign in, or choose Continue with Google.',
        email: 'This email is not valid. Check it, for example name@gmail.com.', weak: 'The password needs at least 8 characters.', tooMany: 'Too many attempts. Wait a few minutes, then try again.',
        popup: 'Your browser blocked the Google window. Allow pop-ups, then try again.',
      },
    },
    bookings: {
      title: 'My bookings', intro: 'Follow your booking requests.', signedOut: 'Sign in to see your bookings.', empty: 'You have no bookings yet.', explore: 'Explore services',
      steps: ['Sent', 'Confirmed', 'Used'], heldUntil: (time: string) => `Your places are held until ${time}.`,
      code: 'Booking code', cancel: 'Cancel booking', cancelAsk: 'Cancel this booking?', cancelYes: 'Yes, cancel', cancelNo: 'Keep it', cancelled: 'Booking cancelled.', reason: 'Reason', concierge: 'Support request', refresh: 'Refresh',
    },
    review: {
      title: 'How was it?', stars: (count: number) => `${count} out of 5 stars`, words: ['Very bad', 'Not good', 'Okay', 'Good', 'Very good'],
      comment: 'Comment (optional)', privacy: 'GOPU reads reviews to improve the service and does not publish them yet.', choose: 'Choose a number of stars before sending.',
      send: 'Send review', sending: 'Sending…', thanks: 'Thank you for your review.', yours: 'Your review', later: 'You can leave a review once the booking is completed, in about 24 hours.',
    },
    statuses: {
      AWAITING_DEPOSIT: 'Awaiting deposit', PAYMENT_SUBMITTED: 'Checking payment', PENDING_PARTNER: 'Awaiting confirmation', ESCALATED: 'GOPU is following up', CONFIRMED: 'Confirmed',
      CANCELLED: 'Cancelled', EXPIRED: 'Expired without confirmation', SERVICE_DELIVERED: 'Used', COMPLETED: 'Completed',
    },
    errors: {
      conflict: 'These places were just taken or the booking changed. Check the details and try again.',
      invalid: 'Some details are not valid. Check the phone number, email, time and quantity.',
      unauthorized: 'Your session ended. Please sign in again.',
      tooMany: 'You have too many requests. Please wait for earlier ones to be answered, then try again.',
      other: 'Something went wrong. Please try again.',
    },
  },
};

/** Turns an HTTP status from the GOPU services into a sentence a traveller can act on. */
export function serviceErrorText(status: number | undefined, copy: BookingCopy): string {
  if (status === 0 || status === 502 || status === 503) return copy.unreachable;
  if (status === 409) return copy.errors.conflict;
  if (status === 400) return copy.errors.invalid;
  if (status === 401) return copy.errors.unauthorized;
  if (status === 429) return copy.errors.tooMany;
  return copy.errors.other;
}

/** Turns a Firebase sign-in error code into a sentence; empty when the customer simply changed their mind. */
export function authErrorText(code: string | undefined, copy: BookingCopy): string {
  const { errors, failed } = copy.account;
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return errors.credentials;
    case 'auth/email-already-in-use':
      return errors.emailUsed;
    case 'auth/invalid-email':
      return errors.email;
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return errors.weak;
    case 'auth/too-many-requests':
      return errors.tooMany;
    case 'auth/popup-blocked':
      return errors.popup;
    case 'auth/network-request-failed':
      return copy.unreachable;
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '';
    default:
      return failed;
  }
}

const siteVi = {
  nav: { home: 'Khám phá', services: 'Dịch vụ', itinerary: 'Lịch trình', requests: 'Đơn của tôi', main: 'Điều hướng chính', language: 'Ngôn ngữ', skip: 'Đến nội dung chính' },
  map: { label: 'Chọn khu vực trên bản đồ Phú Quốc', area: (name: string, count: number) => `${name}, ${count} dịch vụ`, illustrative: 'Bản đồ minh họa, không dùng để dẫn đường.' },
  home: {
    title: 'Hôm nay bạn đi đâu trên đảo?',
    intro: 'Chọn một khu vực trên bản đồ để xem tour, xe, chỗ ở và spa quanh đó, rồi gửi yêu cầu đặt.',
    search: 'Bạn cần gì? Ví dụ: cano, xe máy, spa', submit: 'Tìm',
    sea: 'Biển lúc này', wave: 'sóng', wind: 'gió', air: 'trời', seaLoading: 'Đang xem biển…', seaError: 'Chưa lấy được dự báo biển.', seaSource: (time: string) => `Dự báo Open-Meteo lúc ${time}`,
    board: 'Dịch vụ trên đảo', boardIn: (area: string) => `Quanh ${area}`, clear: 'Xem cả đảo', all: 'Tìm và lọc tất cả dịch vụ',
    sampleNote: 'Các dịch vụ, giá và lịch đang hiển thị là dữ liệu mẫu, chưa được nhà cung cấp xác minh.',
    emptyArea: 'Chưa có dịch vụ nào ở khu vực này.',
    planTitle: 'Chưa biết sắp xếp ngày đi thế nào?', planBody: 'Kể số ngày, số người và ngân sách. GOPU AI gợi ý lịch theo từng buổi, bạn sửa lại tùy ý.',
    planPlaceholder: 'Ví dụ: 3 ngày, 4 người, 12 triệu, thích biển', planSubmit: 'Lên lịch',
    planIdeas: ['Gia đình 4 người, 3 ngày, ngân sách 12 triệu', 'Hai người, 2 ngày, nghỉ ngơi ven biển'],
    food: 'Ăn gì trên đảo', foodBody: 'Gợi ý để tham khảo. GOPU chưa nhận đặt bàn; món, giá và ảnh là minh họa.',
    how: 'Đặt dịch vụ thế nào',
    steps: [
      { title: 'Chọn giờ còn chỗ', body: 'Gửi yêu cầu kèm số điện thoại hoặc Zalo.' },
      { title: 'Chờ GOPU xác nhận', body: 'Chỗ được giữ tối đa 2 giờ. Bạn xem kết quả ở mục Đơn của tôi.' },
      { title: 'Trả tiền cho nhà cung cấp', body: 'Thanh toán trực tiếp khi dùng dịch vụ. GOPU chưa thu tiền.' },
    ],
  },
  crash: { title: 'Trang này vừa gặp lỗi', body: 'Hãy thử lại. Nếu bạn vừa gửi đơn, kiểm tra mục Đơn của tôi trước khi gửi lần nữa.', retry: 'Thử lại', home: 'Về trang chủ' },
  footer: { about: 'GOPU là đồ án khởi nghiệp của sinh viên, đang thử nghiệm tại Phú Quốc.', map: 'Bản đồ minh họa. Dự báo từ Open-Meteo.' },
  planner: {
    title: 'Lịch trình của bạn', heading: 'Hỏi GOPU AI', sampleTitle: 'Lịch trình mẫu Phú Quốc', sampleMade: 'Đã tạo lịch trình mẫu từ danh mục minh họa.',
    empty: 'Chưa có lịch trình', emptyBody: 'Nhắn cho GOPU AI, hoặc chọn các mục trên rồi tạo một lịch trình mẫu để sửa dần.',
    days: 'Số ngày', guests: 'Số khách', interest: 'Sở thích', budget: 'Ngân sách', interests: { mixed: 'Mỗi thứ một ít', beach: 'Biển và đảo', calm: 'Nghỉ dưỡng' },
    generate: 'Tạo lịch trình mẫu', total: 'Chi phí ước tính', overBudget: 'Vượt ngân sách', note: 'Giá tham khảo. Giờ hoạt động và chỗ trống cần được xác nhận khi đặt.',
    day: (day: number) => `Ngày ${day}`, noActivity: 'Ngày này chưa có hoạt động.', minutes: 'phút',
    book: 'Đặt', info: 'Xem', replace: 'Đổi', remove: 'Xóa', logistics: 'Di chuyển', tips: 'Chuẩn bị',
    save: 'Lưu trên máy này', saved: 'Đã lưu trên trình duyệt này.', copy: 'Sao chép lịch trình', copied: 'Đã sao chép lịch trình.', copyFailed: 'Trình duyệt không cho sao chép.',
    results: 'Gợi ý phù hợp', backToPlan: 'Quay lại lịch trình', noResults: 'Không tìm thấy dịch vụ phù hợp trong danh mục.', ask: (title: string) => `Thêm dịch vụ "${title}" vào lịch trình`,
    periods: { morning: 'Sáng', lunch: 'Trưa', afternoon: 'Chiều', evening: 'Tối' },
  },
};

export type SiteCopy = typeof siteVi;

export const siteCopy: Record<Lang, SiteCopy> = {
  vi: siteVi,
  en: {
    nav: { home: 'Explore', services: 'Services', itinerary: 'Itinerary', requests: 'My bookings', main: 'Main navigation', language: 'Language', skip: 'Skip to main content' },
    map: { label: 'Choose an area on the Phu Quoc map', area: (name: string, count: number) => `${name}, ${count} ${count === 1 ? 'service' : 'services'}`, illustrative: 'Illustrative map, not for navigation.' },
    home: {
      title: 'Where on the island today?',
      intro: 'Pick an area on the map to see tours, rides, stays and spas nearby, then send a booking request.',
      search: 'What do you need? Try boat, scooter or spa', submit: 'Search',
      sea: 'At sea now', wave: 'waves', wind: 'wind', air: 'air', seaLoading: 'Checking the sea…', seaError: 'The sea forecast is unavailable.', seaSource: (time: string) => `Open-Meteo forecast at ${time}`,
      board: 'Services on the island', boardIn: (area: string) => `Around ${area}`, clear: 'Show the whole island', all: 'Search and filter all services',
      sampleNote: 'The services, prices and times shown are sample data and are not verified by providers.',
      emptyArea: 'There are no services in this area yet.',
      planTitle: 'Not sure how to fill your days?', planBody: 'Share your days, group size and budget. GOPU AI suggests a plan for each part of the day, and you change what you like.',
      planPlaceholder: 'For example: 3 days, 4 people, 12 million VND, beaches', planSubmit: 'Plan my trip',
      planIdeas: ['Family of 4, 3 days, 12 million VND', 'Two people, 2 slow days by the beach'],
      food: 'Where to eat', foodBody: 'Ideas only. GOPU does not take table reservations yet; dishes, prices and photos are illustrative.',
      how: 'How booking works',
      steps: [
        { title: 'Pick an open time', body: 'Send a request with your phone or Zalo number.' },
        { title: 'Wait for GOPU to confirm', body: 'Your places are held for up to 2 hours. See the answer in My bookings.' },
        { title: 'Pay the provider', body: 'You pay directly when you use the service. GOPU does not charge you.' },
      ],
    },
    crash: { title: 'This page ran into a problem', body: 'Please try again. If you just sent a booking, check My bookings before sending it again.', retry: 'Try again', home: 'Go to the home page' },
    footer: { about: 'GOPU is a student startup project on trial in Phu Quoc.', map: 'Illustrative map. Forecast by Open-Meteo.' },
    planner: {
      title: 'Your itinerary', heading: 'Ask GOPU AI', sampleTitle: 'Sample Phu Quoc itinerary', sampleMade: 'Sample plan created from the demo catalog.',
      empty: 'No itinerary yet', emptyBody: 'Message GOPU AI, or set the options above and create a sample plan to edit.',
      days: 'Days', guests: 'Guests', interest: 'Interests', budget: 'Budget', interests: { mixed: 'A bit of everything', beach: 'Sea and islands', calm: 'Rest and wellness' },
      generate: 'Create sample plan', total: 'Estimated cost', overBudget: 'Over budget', note: 'Reference prices. Opening hours and places are confirmed when you book.',
      day: (day: number) => `Day ${day}`, noActivity: 'Nothing planned for this day.', minutes: 'min',
      book: 'Book', info: 'View', replace: 'Swap', remove: 'Remove', logistics: 'Getting there', tips: 'Prepare',
      save: 'Save on this device', saved: 'Saved in this browser.', copy: 'Copy itinerary', copied: 'Itinerary copied.', copyFailed: 'The browser did not allow copying.',
      results: 'Matching services', backToPlan: 'Back to itinerary', noResults: 'No matching service was found in the catalog.', ask: (title: string) => `Add "${title}" to my itinerary`,
      periods: { morning: 'Morning', lunch: 'Lunch', afternoon: 'Afternoon', evening: 'Evening' },
    },
  },
};
