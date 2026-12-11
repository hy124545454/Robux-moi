// ============================================================================
// Khang Hy Robux — Real VietQR Auto Top-Up Webhook (SePay / Casso Compatible)
// Endpoint: https://new-robux.vercel.app/api/payment/vietqr-webhook
// Verifies Webhook Secret -> Credits Supabase Wallet Atomically -> Logs to Discord
// ============================================================================

function fmtVnd(n) {
  return new Intl.NumberFormat('vi-VN').format(Math.round(Number(n || 0))) + 'đ';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  // 1. Verify Webhook Secret (SePay sends: Authorization: Apikey <SECRET>; Casso sends: secure-token)
  const expectedSecret = process.env.VIETQR_WEBHOOK_SECRET;
  if (!expectedSecret) {
    return res.status(500).json({ ok: false, error: 'Missing VIETQR_WEBHOOK_SECRET on Vercel.' });
  }

  const authHeader = String(req.headers['authorization'] || '');
  const cassoHeader = String(req.headers['secure-token'] || req.headers['x-webhook-secret'] || '');
  const providedSecret = authHeader.replace(/^(Apikey|Bearer)\s+/i, '').trim() || cassoHeader.trim();

  if (providedSecret !== expectedSecret) {
    return res.status(401).json({ ok: false, error: 'Invalid webhook secret.' });
  }

  // 2. Parse SePay or Casso payload
  const body = req.body || {};
  const transactions = Array.isArray(body.data) ? body.data : [body];

  const sbUrl = process.env.SUPABASE_URL || 'https://mfpuhxgkysnuzsgzkixp.supabase.co';
  const sbServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!sbServiceKey) {
    return res.status(500).json({ ok: false, error: 'Missing SUPABASE_SERVICE_ROLE_KEY on Vercel.' });
  }

  const results = [];

  for (const tx of transactions) {
    const content = String(tx.content || tx.description || '').toUpperCase();
    const amount = Math.round(Number(tx.transferAmount || tx.amount || 0));
    const txType = String(tx.transferType || 'in').toLowerCase();
    const txId = String(tx.id || tx.referenceCode || `TX-${Date.now()}`);

    // Only process incoming positive transfers
    if (txType === 'out' || amount <= 0) continue;

    // Match unique transfer code: NAPKH123456
    const match = content.match(/NAPKH\d{6}/);
    if (!match) continue;
    const transferCode = match[0];

    try {
      const rpcResp = await fetch(`${sbUrl}/rest/v1/rpc/kh_process_vietqr_webhook`, {
        method: 'POST',
        headers: {
          apikey: sbServiceKey,
          Authorization: `Bearer ${sbServiceKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          p_transfer_code: transferCode,
          p_amount: amount,
          p_bank_tx_id: txId
        })
      });

      const rpcData = await rpcResp.json();
      results.push({ transferCode, amount, rpcData });

      // Notify Discord Bot 2 (Logs Channel) with Hello Kitty pink embed!
      if (rpcData && rpcData.ok && !rpcData.duplicate) {
        const bot2Token = process.env.DISCORD_BOT_2_TOKEN;
        const logsChannelId = process.env.DISCORD_CHANNEL_LOGS_ID;
        if (bot2Token && logsChannelId) {
          await fetch(`https://discord.com/api/v10/channels/${logsChannelId}/messages`, {
            method: 'POST',
            headers: {
              Authorization: `Bot ${bot2Token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              embeds: [
                {
                  title: `🎀 NẠP VIETQR TỰ ĐỘNG THÀNH CÔNG`,
                  description: `Tài khoản **\`${rpcData.email || 'Khách'}\`** vừa nạp thành công **+${fmtVnd(amount)}**!\nSố dư mới: **${fmtVnd(rpcData.new_balance)}** • Mã: \`${transferCode}\``,
                  color: 0xff6b9d,
                  footer: { text: '🎀 Khang Hy Robux • VietQR Auto Top-Up' },
                  timestamp: new Date().toISOString()
                }
              ]
            })
          }).catch(() => {});
        }
      }
    } catch (err) {
      results.push({ transferCode, error: 'RPC failed' });
    }
  }

  return res.status(200).json({ ok: true, processed: results.length, results });
}
