/**
 * Shared copy for the assistant surfaces (full planner chat and the floating
 * mini widget). Both surfaces used to carry their own strings, which drifted:
 * the mini widget was Vietnamese-only while the planner was bilingual.
 *
 * Keep every user-facing string here instead of inline ternaries so a new
 * language is one object, not a hundred call sites.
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
  widgetTitle: string;
  widgetSubtitle: string;
  widgetReset: string;
  widgetExpand: string;
  widgetClose: string;
  widgetOpen: string;
  widgetPlaceholder: string;
  widgetLoading: string;
  widgetWelcome: string;
  widgetQuickLabel: string;
  widgetQuick: readonly string[];
  widgetError: string;
  planReadyTitle: string;
  planReadyBody: string;
  planReadyCta: string;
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
    widgetTitle: 'GOPU Smart Concierge',
    widgetSubtitle: 'Trợ lý du lịch kết nối Gemini AI',
    widgetReset: 'Bắt đầu lại hội thoại',
    widgetExpand: 'Mở toàn màn hình AI Planner',
    widgetClose: 'Đóng chat',
    widgetOpen: 'Mở chat với GOPU AI',
    widgetPlaceholder: 'Nhắn tin trò chuyện hoặc bảo AI lên lịch trình…',
    widgetLoading: 'GOPU AI đang phân tích dữ liệu & lên lịch…',
    widgetWelcome:
      '👋 Chào bạn! Mình là GOPU AI. Bạn có thắc mắc gì về Phú Quốc không (thời tiết, món ăn ngon, điểm check-in…)? Cứ trò chuyện tự nhiên với mình nhé, khi nào bạn bảo lên lịch trình thì mình mới tạo kế hoạch chi tiết.',
    widgetQuickLabel: 'Gợi ý câu hỏi nhanh:',
    widgetQuick: [
      'Thời tiết Phú Quốc mùa này thế nào?',
      'Quán hải sản nào ngon ở Dương Đông?',
      'Lên lịch trình 3N2Đ cho gia đình 4 người',
    ],
    widgetError: 'Chưa kết nối được GOPU AI. Tin nhắn của bạn vẫn ở đây để thử lại.',
    planReadyTitle: 'Kế hoạch chi tiết đã sẵn sàng!',
    planReadyBody: 'Xem timeline chi tiết từng giờ, bản đồ vệ tinh & bảng dự toán ngân sách minh bạch.',
    planReadyCta: 'Xem toàn bộ lịch trình trên GOPU AI',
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
    widgetTitle: 'GOPU Smart Concierge',
    widgetSubtitle: 'Travel assistant powered by Gemini AI',
    widgetReset: 'Start the conversation over',
    widgetExpand: 'Open the full AI Planner',
    widgetClose: 'Close chat',
    widgetOpen: 'Chat with GOPU AI',
    widgetPlaceholder: 'Ask anything, or ask AI to build an itinerary…',
    widgetLoading: 'GOPU AI is reading the catalog and planning…',
    widgetWelcome:
      '👋 Hi! I’m GOPU AI. Ask me anything about Phu Quoc — weather, food, photo spots. Chat freely; I only build a detailed plan when you ask for one.',
    widgetQuickLabel: 'Quick questions:',
    widgetQuick: [
      'What is the weather like in Phu Quoc this season?',
      'Which seafood places are good in Duong Dong?',
      'Plan a 3-day trip for a family of four',
    ],
    widgetError: 'GOPU AI could not be reached. Your message is still here so you can retry.',
    planReadyTitle: 'Your detailed plan is ready!',
    planReadyBody: 'See the hour-by-hour timeline, satellite map and a transparent budget estimate.',
    planReadyCta: 'Open the full itinerary in GOPU AI',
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

const bookingVi = {
  categories: { TOUR: 'Tour & trải nghiệm', STAY: 'Lưu trú', TRANSPORT: 'Di chuyển & thuê xe', SPA: 'Spa & thư giãn', LAUNDRY: 'Giặt là' },
  units: { TOUR: '/ khách', STAY: '/ phòng / đêm', TRANSPORT: '/ xe', SPA: '/ khách', LAUNDRY: '/ kg' },
  quantities: { TOUR: 'Số khách', STAY: 'Số phòng', TRANSPORT: 'Số xe', SPA: 'Số khách', LAUNDRY: 'Số kg' },
  sample: 'Dữ liệu mẫu',
  sampleNote: 'Dịch vụ, giá và lịch này là dữ liệu mẫu để thử hệ thống, chưa được nhà cung cấp xác minh.',
  from: 'Từ',
  close: 'Đóng',
  loading: 'Đang tải…',
  retry: 'Thử lại',
  unreachable: 'Chưa kết nối được máy chủ GOPU. Hãy thử lại sau ít phút.',
  catalog: {
    title: 'Dịch vụ cho hành trình đảo ngọc',
    intro: 'Tìm dịch vụ, xem lịch còn chỗ và gửi yêu cầu đặt. Bạn thanh toán trực tiếp cho nhà cung cấp.',
    search: 'Tìm theo tên hoặc mô tả', category: 'Danh mục', allCategories: 'Tất cả danh mục', area: 'Khu vực', allAreas: 'Toàn đảo Phú Quốc',
    price: 'Mức giá', anyPrice: 'Mọi mức giá', under: 'Dưới 500.000 ₫', middle: '500.000 ₫ – 1 triệu', above: 'Trên 1 triệu',
    date: 'Ngày sử dụng', guests: 'Số lượng', reset: 'Đặt lại', sort: 'Sắp xếp', newest: 'Mới nhất', cheap: 'Giá tăng dần', expensive: 'Giá giảm dần',
    found: (count: number) => `${count} dịch vụ phù hợp`, empty: 'Không có dịch vụ nào khớp bộ lọc.', ask: 'Hỏi GOPU AI', view: 'Xem & đặt',
    map: 'Vị trí', directions: 'Mở Google Maps', showOnMap: 'Xem vị trí',
  },
  dialog: {
    offering: 'Gói dịch vụ', date: 'Ngày', time: 'Giờ', remaining: (count: number) => `còn ${count}`, noSlots: 'Dịch vụ này hiện chưa có lịch trống.',
    limit: (min: number, max: number) => `từ ${min} đến ${max}`, name: 'Họ tên người liên hệ', phone: 'Số điện thoại / Zalo', note: 'Ghi chú (không bắt buộc)',
    total: 'Tổng dự kiến', pay: 'Trả trực tiếp cho nhà cung cấp, GOPU chưa thu tiền.', privacy: 'Thông tin liên hệ chỉ dùng để xác nhận đơn này.',
    cancellation: 'Có thể hủy trên web trước giờ bắt đầu.',
    submit: 'Gửi yêu cầu đặt', submitting: 'Đang gửi…', signIn: 'Đăng nhập Google để đặt', notFound: 'Dịch vụ này không còn được bán.',
    doneTitle: 'Đã gửi yêu cầu', doneBody: 'GOPU đang giữ chỗ cho bạn trong tối đa 2 giờ để chờ xác nhận. Đơn chỉ chắc chắn khi chuyển sang “Đã xác nhận”.', viewBookings: 'Xem đơn của tôi',
  },
  account: {
    signIn: 'Đăng nhập', signOut: 'Đăng xuất', unconfigured: 'Đăng nhập chưa được cấu hình trên môi trường này.', failed: 'Chưa đăng nhập được. Hãy thử lại.', loading: 'Đang kiểm tra đăng nhập',
  },
  bookings: {
    title: 'Đơn của tôi', intro: 'Theo dõi các yêu cầu đặt dịch vụ của bạn.', signedOut: 'Đăng nhập để xem đơn của bạn.', empty: 'Bạn chưa có đơn nào.', explore: 'Khám phá dịch vụ',
    code: 'Mã đơn', cancel: 'Hủy đơn', cancelAsk: 'Hủy đơn này?', cancelYes: 'Xác nhận hủy', cancelNo: 'Giữ đơn', cancelled: 'Đã hủy đơn.', reason: 'Lý do', concierge: 'Yêu cầu hỗ trợ', refresh: 'Tải lại',
  },
  statuses: {
    AWAITING_DEPOSIT: 'Chờ đặt cọc', PAYMENT_SUBMITTED: 'Đang kiểm tra thanh toán', PENDING_PARTNER: 'Chờ xác nhận', ESCALATED: 'GOPU đang xử lý', CONFIRMED: 'Đã xác nhận',
    CANCELLED: 'Đã hủy', EXPIRED: 'Hết hạn, chưa được xác nhận', SERVICE_DELIVERED: 'Đã sử dụng', COMPLETED: 'Hoàn thành',
  },
  errors: {
    conflict: 'Chỗ này vừa hết hoặc đơn đã thay đổi. Hãy kiểm tra lại rồi thử lần nữa.',
    invalid: 'Thông tin chưa hợp lệ. Hãy kiểm tra số điện thoại, giờ và số lượng.',
    unauthorized: 'Phiên đăng nhập đã hết. Hãy đăng nhập lại.',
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
    sampleNote: 'This service, its price and schedule are sample data for testing and are not verified by the provider.',
    from: 'From',
    close: 'Close',
    loading: 'Loading…',
    retry: 'Try again',
    unreachable: 'The GOPU server cannot be reached. Please try again in a few minutes.',
    catalog: {
      title: 'Services for your island trip',
      intro: 'Find a service, check open times and send a booking request. You pay the provider directly.',
      search: 'Search by name or description', category: 'Category', allCategories: 'All categories', area: 'Area', allAreas: 'All of Phu Quoc',
      price: 'Price', anyPrice: 'Any price', under: 'Under 500,000 ₫', middle: '500,000 ₫ – 1 million', above: 'Over 1 million',
      date: 'Date', guests: 'Quantity', reset: 'Reset', sort: 'Sort', newest: 'Newest', cheap: 'Price: low to high', expensive: 'Price: high to low',
      found: (count: number) => `${count} matching ${count === 1 ? 'service' : 'services'}`, empty: 'No service matches these filters.', ask: 'Ask GOPU AI', view: 'View & book',
      map: 'Location', directions: 'Open Google Maps', showOnMap: 'Show location',
    },
    dialog: {
      offering: 'Package', date: 'Date', time: 'Time', remaining: (count: number) => `${count} left`, noSlots: 'This service has no open times right now.',
      limit: (min: number, max: number) => `${min} to ${max}`, name: 'Contact name', phone: 'Phone / Zalo', note: 'Note (optional)',
      total: 'Estimated total', pay: 'Pay the provider directly. GOPU does not charge you.', privacy: 'Contact details are only used to confirm this booking.',
      cancellation: 'You can cancel here before the start time.',
      submit: 'Send booking request', submitting: 'Sending…', signIn: 'Sign in with Google to book', notFound: 'This service is no longer available.',
      doneTitle: 'Request sent', doneBody: 'GOPU is holding your places for up to 2 hours while it is confirmed. The booking is only final once it shows “Confirmed”.', viewBookings: 'View my bookings',
    },
    account: {
      signIn: 'Sign in', signOut: 'Sign out', unconfigured: 'Sign-in is not configured in this environment.', failed: 'Sign-in did not complete. Please try again.', loading: 'Checking sign-in',
    },
    bookings: {
      title: 'My bookings', intro: 'Follow your booking requests.', signedOut: 'Sign in to see your bookings.', empty: 'You have no bookings yet.', explore: 'Explore services',
      code: 'Booking code', cancel: 'Cancel booking', cancelAsk: 'Cancel this booking?', cancelYes: 'Yes, cancel', cancelNo: 'Keep it', cancelled: 'Booking cancelled.', reason: 'Reason', concierge: 'Support request', refresh: 'Refresh',
    },
    statuses: {
      AWAITING_DEPOSIT: 'Awaiting deposit', PAYMENT_SUBMITTED: 'Checking payment', PENDING_PARTNER: 'Awaiting confirmation', ESCALATED: 'GOPU is following up', CONFIRMED: 'Confirmed',
      CANCELLED: 'Cancelled', EXPIRED: 'Expired without confirmation', SERVICE_DELIVERED: 'Used', COMPLETED: 'Completed',
    },
    errors: {
      conflict: 'These places were just taken or the booking changed. Check the details and try again.',
      invalid: 'Some details are not valid. Check the phone number, time and quantity.',
      unauthorized: 'Your session ended. Please sign in again.',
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
  return copy.errors.other;
}
