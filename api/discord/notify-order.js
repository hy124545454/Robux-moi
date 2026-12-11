// ============================================================================
// Khang Hy Robux — Discord Dual-Bot Order Notification (Hello Kitty Pink Theme)
// Bot 1 -> Channel 1 (DISCORD_CHANNEL_ORDERS_ID): New Order + 3 Interactive Buttons
// Bot 2 -> Channel 2 (DISCORD_CHANNEL_LOGS_ID):   Pink Order Log Feed
// ============================================================================

const KITTY_PINK = 0xff6b9d;
const KITTY_THUMB = 'https://new-robux.vercel.app/images/kitty-hero.jpg';

function fmtVnd(n) {
  return new Intl.NumberFormat('vi-VN').format(Math.round(Number(n || 0))) + 'đ';
}

function fmtNum(n) {
  return new Intl.NumberFormat('vi-VN').format(Math.round(Number(n || 0)));
}

function buildOrderButtons(orderId, currentStatus = 'pending') {
  return [
    {
      type: 1, // Action Row
      components: [
        {
          type: 2, // Button
          style: 1, // Blurple/Primary
          label: '🎀 Đang xử lý',
          custom_id: `kh_order:processing:${orderId}`,
          disabled: currentStatus === 'processing'
        },
        {
          type: 2,
          style: 3, // Success (Green)
          label: '✅ Hoàn thành',
          custom_id: `kh_order:completed:${orderId}`,
          disabled: currentStatus === 'completed'
        },
        {
          type: 2,
          style: 4, // Danger (Red)
          label: '❌ Hủy đơn',
          custom_id: `kh_order:cancelled:${orderId}`,
          disabled: currentStatus === 'cancelled'
        }
      ]
    }
  ];
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const order = req.body && req.body.order ? req.body.order : req.body;
  if (!order || !order.id) {
    return res.status(400).json({ ok: false, error: 'Thiếu thông tin đơn hàng.' });
  }

  const bot1Token = process.env.DISCORD_BOT_1_TOKEN;
  const ordersChannelId = process.env.DISCORD_CHANNEL_ORDERS_ID;
  const bot2Token = process.env.DISCORD_BOT_2_TOKEN;
  const logsChannelId = process.env.DISCORD_CHANNEL_LOGS_ID;

  if (!bot1Token || !ordersChannelId) {
    return res.status(200).json({
      ok: false,
      skipped: true,
      message: 'Chưa cấu hình DISCORD_BOT_1_TOKEN / DISCORD_CHANNEL_ORDERS_ID trên Vercel.'
    });
  }

  const itemsText = (order.items || [])
    .map((i) => `🎀 **${i.qty}x** ${i.name} (${fmtNum(i.robux * i.qty)} R$)`)
    .join('\n') || 'Không có chi tiết';

  const orderEmbed = {
    title: `🎀 ĐƠN HÀNG MỚI • ${order.id} 🎀`,
    description: 'Một đơn hàng mới vừa được đặt tại **Khang Hy Robux**!\nNhấn một trong 3 nút bên dưới để cập nhật trạng thái trực tiếp lên web.',
    color: KITTY_PINK,
    thumbnail: { url: KITTY_THUMB },
    fields: [
      { name: '🎀 Trạng thái', value: '`⏳ Chưa xử lý`', inline: true },
      { name: '👤 Roblox Username', value: `\`${order.username || 'N/A'}\``, inline: true },
      { name: '💎 Tổng Robux', value: `**${fmtNum(order.totalRobux)} R$**`, inline: true },
      { name: '💰 Tổng thanh toán', value: `**${fmtVnd(order.total)}**`, inline: true },
      { name: '💳 Phương thức', value: `\`${order.paymentMethod || 'vietqr'}\``, inline: true },
      {
        name: '🎫 Giá Gamepass (bù 30%)',
        value: order.gamepassPriceRequired > 0 ? `**${fmtNum(order.gamepassPriceRequired)} R$**` : 'Không cần (Gift)',
        inline: true
      },
      { name: '🛍️ Sản phẩm đã đặt', value: itemsText, inline: false },
      ...(order.gamepassUrl
        ? [{ name: '🔗 Link Gamepass', value: order.gamepassUrl, inline: false }]
        : [])
    ],
    footer: { text: '🎀 Khang Hy Robux • Hello Kitty Safe Shop' },
    timestamp: new Date().toISOString()
  };

  try {
    // 1. Send to Channel 1 via Bot 1 WITH 3 Interactive Buttons
    const bot1Resp = await fetch(`https://discord.com/api/v10/channels/${ordersChannelId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${bot1Token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        embeds: [orderEmbed],
        components: buildOrderButtons(order.id, 'pending')
      })
    });

    // 2. Send compact pink log to Channel 2 via Bot 2 (if configured)
    let bot2Ok = false;
    if (bot2Token && logsChannelId) {
      const logEmbed = {
        title: `🎀 Log Đơn Mới • ${order.id}`,
        description: `Khách **\`${order.username}\`** vừa tạo đơn **${fmtNum(order.totalRobux)} R$** (${fmtVnd(order.total)}) — Trạng thái: **⏳ Chưa xử lý**`,
        color: 0xff85b3,
        footer: { text: '🎀 Bot 2 • Lịch sử Khang Hy Robux' },
        timestamp: new Date().toISOString()
      };
      const bot2Resp = await fetch(`https://discord.com/api/v10/channels/${logsChannelId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bot ${bot2Token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ embeds: [logEmbed] })
      });
      bot2Ok = bot2Resp.ok;
    }

    return res.status(200).json({ ok: bot1Resp.ok, bot1Ok: bot1Resp.ok, bot2Ok });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Lỗi gửi thông báo Discord.' });
  }
}
