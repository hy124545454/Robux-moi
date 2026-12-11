/* ==========================================================================
   Khang Hy Robux — Seed Data (Packages, Vouchers, FAQ, Sample Orders, Ticker)
   ========================================================================== */

(function (global) {
  const KhangHyData = {
    BRAND_NAME: 'Khang Hy Robux',

    RATES: {
      gamepass: 135,     // VNĐ / 1 Robux (Gamepass 120h)
      gamepassGift: 150, // VNĐ / 1 Robux (Mua hộ / Gift Gamepass mọi game)
      instant: 185,      // VNĐ / 1 Robux (Chính hãng tức thì)
      robloxTaxRate: 0.3
    },

    DEFAULT_PACKAGES: [
      {
        id: 'pkg-gp-400',
        name: 'Gói Kitty 400 Robux (Gamepass)',
        category: 'gamepass',
        robux: 400,
        bonus: 0,
        price: 54000,
        originalPrice: 68000,
        deliveryTime: '5 - 15 phút (120h pending)',
        badge: 'TIẾT KIỆM',
        badgeType: 'pink',
        featured: false,
        sold: 3420,
        description: 'Khang Hy Robux chịu 30% thuế Roblox. Chỉ cần Username & link Gamepass, không cần mật khẩu.'
      },
      {
        id: 'pkg-gp-800',
        name: 'Gói Ribbon 800 Robux (Gamepass)',
        category: 'gamepass',
        robux: 800,
        bonus: 20,
        price: 105000,
        originalPrice: 135000,
        deliveryTime: '5 - 15 phút (120h pending)',
        badge: 'BÁN CHẠY #1',
        badgeType: 'red',
        featured: true,
        sold: 8910,
        description: 'Gói quốc dân siêu ngọt ngào cho game thủ Blox Fruits & Dress To Impress. Tặng +20 R$.'
      },
      {
        id: 'pkg-gp-1700',
        name: 'Gói Sweet 1,700 Robux (Gamepass)',
        category: 'gamepass',
        robux: 1700,
        bonus: 60,
        price: 219000,
        originalPrice: 289000,
        deliveryTime: '5 - 15 phút (120h pending)',
        badge: 'SIÊU HỜI -24%',
        badgeType: 'amber',
        featured: true,
        sold: 5120,
        description: 'Đủ mua Permanent Fruit, VIP Dress To Impress & trang phục Hello Kitty cực xinh.'
      },
      {
        id: 'pkg-gp-4500',
        name: 'Gói Princess 4,500 Robux',
        category: 'gamepass',
        robux: 4500,
        bonus: 200,
        price: 565000,
        originalPrice: 740000,
        deliveryTime: '5 - 10 phút ưu tiên',
        badge: 'VIP ĐẶC QUYỀN',
        badgeType: 'violet',
        featured: false,
        sold: 1980,
        description: 'Ưu tiên duyệt đơn VIP tức thì, tặng kèm +200 R$ thưởng thêm vào đơn hàng.'
      },
      {
        id: 'pkg-inst-800',
        name: 'Robux Chính Hãng 800 R$',
        category: 'instant',
        robux: 800,
        bonus: 0,
        price: 149000,
        originalPrice: 179000,
        deliveryTime: 'Nhận ngay 1 - 3 phút',
        badge: 'TỨC THÌ',
        badgeType: 'sky',
        featured: false,
        sold: 2640,
        description: 'Vào thẳng số dư khả dụng ngay lập tức, không phải chờ 5 ngày pending.'
      },
      {
        id: 'pkg-inst-1700',
        name: 'Robux Chính Hãng 1,700 R$',
        category: 'instant',
        robux: 1700,
        bonus: 50,
        price: 309000,
        originalPrice: 369000,
        deliveryTime: 'Nhận ngay 1 - 3 phút',
        badge: 'TỐC ĐỘ CAO',
        badgeType: 'sky',
        featured: false,
        sold: 1840,
        description: 'Nạp qua hệ thống đối tác chính hãng, mã hóa an toàn tuyệt đối, bảo hành trọn đời.'
      },
      {
        id: 'pkg-gc-10',
        name: 'Roblox Gift Card $10 (Global)',
        category: 'giftcard',
        robux: 800,
        bonus: 0,
        price: 245000,
        originalPrice: 270000,
        deliveryTime: 'Giao mã tự động 10 giây',
        badge: 'GIFT CODE',
        badgeType: 'violet',
        featured: false,
        sold: 4120,
        description: 'Mã thẻ chính hãng nhập trực tiếp tại roblox.com/redeem. Kèm vật phẩm ảo miễn phí.'
      },
      {
        id: 'pkg-gc-25',
        name: 'Roblox Gift Card $25 (Global)',
        category: 'giftcard',
        robux: 2000,
        bonus: 100,
        price: 595000,
        originalPrice: 650000,
        deliveryTime: 'Giao mã tự động 10 giây',
        badge: 'QUÀ TẶNG HOT',
        badgeType: 'violet',
        featured: false,
        sold: 2390,
        description: 'Tặng kèm vật phẩm độc quyền theo tháng từ Roblox. Bảo hành mã 1 đổi 1.'
      },
      {
        id: 'pkg-prem-1000',
        name: 'Roblox Premium 1000 + Quyền Lợi',
        category: 'combo',
        robux: 1000,
        bonus: 100,
        price: 239000,
        originalPrice: 285000,
        deliveryTime: '5 - 15 phút',
        badge: 'PREMIUM',
        badgeType: 'amber',
        featured: false,
        sold: 1530,
        description: 'Gói hội viên Premium: mở khóa Trade vật phẩm, giảm giá Avatar Shop & +10% khi nạp.'
      },
      {
        id: 'pkg-combo-bf',
        name: 'Combo Siêu Cưng (2,500 R$)',
        category: 'combo',
        robux: 2500,
        bonus: 150,
        price: 315000,
        originalPrice: 410000,
        deliveryTime: '5 - 15 phút',
        badge: 'COMBO -23%',
        badgeType: 'red',
        featured: true,
        sold: 3780,
        description: 'Đủ mua full VIP Gamepass Blox Fruits, Adopt Me & phụ kiện Sanrio cực hot.'
      }
    ],

    VOUCHERS: [
      {
        code: 'KITTY10',
        type: 'percent',
        value: 10,
        maxDiscount: 60000,
        minOrder: 50000,
        label: 'Giảm 10% (tối đa 60k) đơn từ 50k'
      },
      {
        code: 'KHANGHY20',
        type: 'fixed',
        value: 20000,
        minOrder: 100000,
        label: 'Giảm ngay 20.000đ cho đơn từ 100k'
      },
      {
        code: 'VIP50',
        type: 'fixed',
        value: 50000,
        minOrder: 300000,
        label: 'Giảm 50.000đ cho đơn từ 300k'
      }
    ],

    DEMO_GOOGLE_ACCOUNTS: [
      {
        name: 'Khang Hy',
        email: 'khanghy.robux@gmail.com',
        robloxUsername: 'KhangHyVN',
        avatarBg: '#ff2e63',
        initials: 'KH'
      },
      {
        name: 'Bé Mèo Kitty',
        email: 'hellokitty.gamer@gmail.com',
        robloxUsername: 'KittyCute2026',
        avatarBg: '#ff6b9d',
        initials: 'KT'
      }
    ],

    LIVE_TICKER: [
      { user: 'MinhK***99', robux: '1,700 R$', time: '14 giây trước', method: 'Robux 120h' },
      { user: 'KhangH***VN', robux: 'Dark Blade (1,200 R$)', time: '42 giây trước', method: 'Blox Fruits' },
      { user: 'KittyC***2k9', robux: 'VIP Pass (799 R$)', time: '1 phút trước', method: 'Dress To Impress' },
      { user: 'HoangP***X', robux: '4,500 R$', time: '2 phút trước', method: 'Robux 120h' },
      { user: 'BaoAn***Roblox', robux: '2x Mastery (450 R$)', time: '3 phút trước', method: 'Blox Fruits' },
      { user: 'NgocH***77', robux: '800 R$', time: '5 phút trước', method: 'Robux Group' }
    ],

    HOMEPAGE_CATEGORIES: [
      {
        id: 'cat-robux-120h',
        title: 'Robux 120h (Gamepass)',
        subtitle: 'Tỷ giá rẻ nhất 135đ / R$ • Shop chịu 30% thuế',
        tag: 'BÁN CHẠY #1',
        sold: '18.4K đã bán',
        gradient: 'linear-gradient(135deg, #ff2e63 0%, #ff75a0 100%)',
        icon: '💎',
        actionType: 'robux-tab',
        actionValue: 'gamepass'
      },
      {
        id: 'cat-robux-group',
        title: 'Robux Group / Chính Hãng',
        subtitle: 'Nhận ngay tức thì 1-3 phút • Không chờ 5 ngày',
        tag: 'NHẬN NGAY',
        sold: '9.2K đã bán',
        gradient: 'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)',
        icon: '⚡',
        actionType: 'robux-tab',
        actionValue: 'instant'
      },
      {
        id: 'cat-gift-any',
        title: 'Gift Gamepass — Mọi Game',
        subtitle: 'Nhập tên game hoặc dán link • Quét 100% Gamepass',
        tag: 'MỌI GAME ROBLOX',
        sold: '14.8K đã bán',
        gradient: 'linear-gradient(135deg, #9333ea 0%, #ff6b9d 100%)',
        icon: '🎮',
        actionType: 'gamepass-query',
        actionValue: ''
      },
      {
        id: 'cat-gp-bloxfruits',
        title: 'Gamepass Blox Fruits',
        subtitle: 'Dark Blade, 2x Mastery, 2x Money, Fruit Notifier...',
        tag: 'HOT NHẤT',
        sold: '12.6K đã bán',
        gradient: 'linear-gradient(135deg, #f97316 0%, #ef4444 100%)',
        icon: '⚔️',
        actionType: 'gamepass-query',
        actionValue: 'https://www.roblox.com/games/2753915549/Blox-Fruits'
      },
      {
        id: 'cat-gp-dti',
        title: 'Gamepass Dress To Impress',
        subtitle: 'VIP Pass, Custom Makeup, Run Faster, +6 Items...',
        tag: 'SIÊU CƯNG',
        sold: '6.4K đã bán',
        gradient: 'linear-gradient(135deg, #ec4899 0%, #f472b6 100%)',
        icon: '👗',
        actionType: 'gamepass-query',
        actionValue: 'Dress To Impress'
      },
      {
        id: 'cat-gp-adoptme',
        title: 'Gamepass Adopt Me!',
        subtitle: 'VIP, Pet Plus, Premium Plots, Luxury Apartments...',
        tag: 'YÊU THÍCH',
        sold: '5.1K đã bán',
        gradient: 'linear-gradient(135deg, #f59e0b 0%, #fb7185 100%)',
        icon: '🐾',
        actionType: 'gamepass-query',
        actionValue: 'Adopt Me!'
      },
      {
        id: 'cat-gp-ps99',
        title: 'Gamepass Pet Simulator 99',
        subtitle: 'Huge Hunter, Auto Farm, Super Drops, +15 Pets...',
        tag: 'GIÁ TỐT',
        sold: '4.3K đã bán',
        gradient: 'linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)',
        icon: '🐱',
        actionType: 'gamepass-query',
        actionValue: 'Pet Simulator 99'
      },
      {
        id: 'cat-giftcard',
        title: 'Roblox Gift Card Global',
        subtitle: 'Giao mã tự động 10 giây • Kèm vật phẩm ảo free',
        tag: 'TỰ ĐỘNG 10S',
        sold: '7.5K đã bán',
        gradient: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
        icon: '🎁',
        actionType: 'robux-tab',
        actionValue: 'giftcard'
      }
    ],

    TOP_DEPOSITORS: [
      { rank: 1, user: 'khangh***', amount: 3450000 },
      { rank: 2, user: 'kittyc***', amount: 2810500 },
      { rank: 3, user: 'minhpr***', amount: 1960000 },
      { rank: 4, user: 'baoanv***', amount: 1420000 },
      { rank: 5, user: 'ngocha***', amount: 985000 }
    ],

    TOP_ROBUX_BUYERS: {
      month: [
        { rank: 1, user: 'khangh***', robux: 28400 },
        { rank: 2, user: 'kittyc***', robux: 21500 },
        { rank: 3, user: 'minhpr***', robux: 16200 },
        { rank: 4, user: 'hoangv***', robux: 12800 },
        { rank: 5, user: 'linh2k***', robux: 9400 },
        { rank: 6, user: 'ducanh***', robux: 7900 },
        { rank: 7, user: 'quocba***', robux: 6200 }
      ],
      all: [
        { rank: 1, user: 'khangh***', robux: 142500 },
        { rank: 2, user: 'minhpr***', robux: 118900 },
        { rank: 3, user: 'kittyc***', robux: 96400 },
        { rank: 4, user: 'hoangv***', robux: 74200 },
        { rank: 5, user: 'baoanv***', robux: 61800 },
        { rank: 6, user: 'ngocha***', robux: 49500 },
        { rank: 7, user: 'linh2k***', robux: 38200 }
      ]
    },

    RECENT_TOPUPS: [
      { user: 'minhk***', amount: 200000, method: 'VietQR', time: '2 phút trước' },
      { user: 'kitty***', amount: 500000, method: 'MoMo', time: '6 phút trước' },
      { user: 'hoang***', amount: 150000, method: 'VietQR', time: '11 phút trước' },
      { user: 'baoan***', amount: 100000, method: 'VietQR', time: '18 phút trước' },
      { user: 'ngoch***', amount: 300000, method: 'MoMo', time: '24 phút trước' },
      { user: 'ducan***', amount: 50000, method: 'VietQR', time: '31 phút trước' }
    ],

    CUSTOMER_REVIEWS: [
      {
        user: 'cuxoa***',
        time: '12 phút trước',
        item: 'Dark Blade (1.200 R$ — Blox Fruits)',
        stars: 5,
        comment: 'Shop giao diện Hello Kitty siêu cưng! Quét thẳng game Blox Fruits rồi bấm mua Dark Blade, nhận quà siêu nhanh không cần mật khẩu.'
      },
      {
        user: 'meoko***',
        time: '38 phút trước',
        item: 'VIP Pass (799 R$ — Dress To Impress)',
        stars: 5,
        comment: 'Mình tìm tên Dress To Impress là hiện hết Gamepass luôn, giá rẻ hơn nạp trực tiếp nhiều lắm. Ủng hộ Khang Hy Robux dài dài!'
      },
      {
        user: 'huybl***',
        time: '1 giờ trước',
        item: 'Robux 120h (1.700 R$)',
        stars: 5,
        comment: 'Tự quét được acc với Gamepass của mình luôn khỏi sợ đặt sai giá thuế 30%. Đã nhận đủ 1700 Robux uy tín 10 điểm!'
      }
    ],

    DEFAULT_ORDERS: [
      {
        id: 'KH-849201',
        createdAt: '2026-12-09 18:45',
        username: 'KhangHyVN',
        email: 'khanghy.robux@gmail.com',
        gamepassUrl: 'https://www.roblox.com/game-pass/19842105',
        paymentMethod: 'vietqr',
        status: 'completed',
        items: [
          {
            id: 'pkg-gp-800',
            name: 'Gói Ribbon 800 Robux (Gamepass)',
            category: 'gamepass',
            robux: 820,
            price: 105000,
            qty: 1
          }
        ],
        subtotal: 105000,
        discount: 10500,
        voucherCode: 'KITTY10',
        total: 94500,
        totalRobux: 820,
        gamepassPriceRequired: 1172,
        giftCodes: []
      },
      {
        id: 'KH-849188',
        createdAt: '2026-12-09 17:20',
        username: 'KittyCute2026',
        email: 'hellokitty.gamer@gmail.com',
        gamepassUrl: '',
        paymentMethod: 'momo',
        status: 'completed',
        items: [
          {
            id: 'pkg-gc-10',
            name: 'Roblox Gift Card $10 (Global)',
            category: 'giftcard',
            robux: 800,
            price: 245000,
            qty: 1
          }
        ],
        subtotal: 245000,
        discount: 20000,
        voucherCode: 'KHANGHY20',
        total: 225000,
        totalRobux: 800,
        gamepassPriceRequired: 0,
        giftCodes: ['RBX-7K9M-4PQ2-8VNX']
      },
      {
        id: 'KH-849154',
        createdAt: '2026-12-09 16:05',
        username: 'MinhProBlox',
        email: '',
        gamepassUrl: 'https://www.roblox.com/game-pass/20491823',
        paymentMethod: 'wallet',
        status: 'processing',
        items: [
          {
            id: 'pkg-combo-bf',
            name: 'Combo Siêu Cưng (2,500 R$)',
            category: 'combo',
            robux: 2650,
            price: 315000,
            qty: 1
          }
        ],
        subtotal: 315000,
        discount: 50000,
        voucherCode: 'VIP50',
        total: 265000,
        totalRobux: 2650,
        gamepassPriceRequired: 3786,
        giftCodes: []
      }
    ],

    FAQS: [
      {
        q: 'Khang Hy Robux bảo vệ thông tin cá nhân & tài khoản của tôi như thế nào?',
        a: 'Mọi thông tin phiên đăng nhập và hồ sơ cá nhân đều được mã hóa bằng Web Crypto API (AES-GCM-256), mật khẩu đăng ký được băm 1 chiều PBKDF2-SHA256 (100.000 vòng + muối ngẫu nhiên), email được ẩn danh khi hiển thị, và đặc biệt shop KHÔNG BAO GIỜ yêu cầu mật khẩu tài khoản Roblox của bạn.'
      },
      {
        q: 'Đăng nhập bằng Google tại Khang Hy Robux có an toàn không?',
        a: 'Rất an toàn! Đăng nhập bằng Google sử dụng cơ chế xác thực OAuth 2.0 chỉ nhận Tên hiển thị và Email để lưu lịch sử đơn hàng & bảo hành — hoàn toàn không đụng tới mật khẩu Google hay mật khẩu Roblox của bạn.'
      },
      {
        q: 'Thuế 30% của Roblox khi mua Gamepass là gì và tôi phải đặt giá bao nhiêu?',
        a: 'Roblox thu 30% phí giao dịch đối với mọi Gamepass. Tại Khang Hy Robux, shop chịu hoàn toàn phần thuế này cho bạn! Hệ thống tự tính chính xác giá Gamepass theo công thức: Giá đặt = Làm tròn lên(Robux thực nhận / 0.7). Ví dụ muốn nhận đủ 800 R$, bạn đặt giá Gamepass là 1,143 R$.'
      },
      {
        q: 'Bao lâu tôi sẽ nhận được Robux vào tài khoản?',
        a: '• Gift Card: Nhận mã tự động sau 10 giây, nạp tại roblox.com/redeem có Robux ngay.\n• Robux Chính Hãng: Xử lý trong 1 - 3 phút, sử dụng ngay lập tức.\n• Robux Gamepass: Shop mua Gamepass trong 5 - 15 phút; sau đó Roblox giữ Pending đúng 5 ngày (120 giờ) rồi cộng vào số dư.'
      },
      {
        q: 'Tôi có thể dùng mã giảm giá nào tại Khang Hy Robux?',
        a: 'Bạn có thể dùng các mã: KITTY10 (giảm 10% tối đa 60k), KHANGHY20 (giảm 20k đơn từ 100k), hoặc VIP50 (giảm 50k đơn từ 300k) ngay trong giỏ hàng hoặc khi thanh toán.'
      }
    ]
  };

  global.KhangHyData = KhangHyData;
})(window);
