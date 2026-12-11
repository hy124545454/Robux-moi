// ============================================================================
// Khang Hy Robux — Discord Interactions Endpoint (Ed25519 Verified)
// Handles 3 Buttons: 🎀 Đang xử lý | ✅ Hoàn thành | ❌ Hủy đơn
// Updates Supabase shop_orders + updates Bot 1 Embed + logs to Bot 2 Channel
// ============================================================================

import crypto from 'crypto';

export const config = {
  api: { bodyParser: false }
};

const STATUS_UI = {
  processing: { label: '🎀 Đang xử lý', color: 0xff2e63 },
  completed: { label: '✅ Hoàn thành', color: 0x10b981 },
  cancelled: { label: '❌ Đã hủy', color: 0xe11d48 }
};

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function verifyDiscordSignature(rawBody, signatureHex, timestamp, publicKeyHex) {
  if (!signatureHex || !timestamp || !publicKeyHex) return false;
  try {
    // Wrap 32-byte raw Ed25519 public key into SPKI DER format for Node.js crypto.verify
    const spkiPrefix = Buffer.from('302a300506032b6570032100', 'hex');
    const pubKeyDer = Buffer.concat([spkiPrefix, Buffer.from(publicKeyHex, 'hex')]);
    const keyObj = crypto.createPublicKey({ key: pubKeyDer, format: 'der', type: 'spki' });
    return crypto.verify(
      null,
      Buffer.from(timestamp + rawBody, 'utf8'),
      keyObj,
      Buffer.from(signatureHex, 'hex')
    );
  } catch {
    return false;
  }
}

function buildOrderButtons(orderId, currentStatus) {
  return [
    {
      type: 1,
      components: [
        {
          type: 2,
          style: 1,
          label: '🎀 Đang xử lý',
          custom_id: `kh_order:processing:${orderId}`,
          disabled: currentStatus === 'processing'
        },
        {
          type: 2,
          style: 3,
          label: '✅ Hoàn thành',
          custom_id: `kh_order:completed:${orderId}`,
          disabled: currentStatus === 'completed'
        },
        {
          type: 2,
          style: 4,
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
    return res.status(405).end('Method Not Allowed');
  }

  const rawBody = await readRawBody(req);
  const signature = req.headers['x-signature-ed25519'];
  const timestamp = req.headers['x-signature-timestamp'];
  const publicKey = process.env.DISCORD_PUBLIC_KEY;

  if (!verifyDiscordSignature(rawBody, signature, timestamp, publicKey)) {
    return res.status(401).end('Invalid request signature');
  }

  const interaction = JSON.parse(rawBody);

  // 1. Discord Endpoint Verification PING
  if (interaction.type === 1) {
    return res.status(200).json({ type: 1 });
  }

  // 2. Button Click Interaction (MESSAGE_COMPONENT)
  if (interaction.type === 3 && interaction.data && interaction.data.custom_id) {
    const customId = String(interaction.data.custom_id);
    const match = customId.match(/^kh_order:(processing|completed|cancelled):(KH-\d+)$/);
    if (!match) {
      return res.status(200).json({
        type: 4,
        data: { content: '🎀 Nút tương tác không hợp lệ.', flags: 64 }
      });
    }

    const [, newStatus, orderId] = match;
    const statusMeta = STATUS_UI[newStatus];
    const actor =
      (interaction.member && interaction.member.user && interaction.member.user.username) ||
      (interaction.user && interaction.user.username) ||
      'Admin';

    // Update Supabase shop_orders using Service Role Key (server-side only!)
    const sbUrl = process.env.SUPABASE_URL || 'https://mfpuhxgkysnuzsgzkixp.supabase.co';
    const sbServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    let dbUpdated = false;

    if (sbServiceKey) {
      try {
        const patchResp = await fetch(
          `${sbUrl}/rest/v1/shop_orders?id=eq.${encodeURIComponent(orderId)}`,
          {
            method: 'PATCH',
            headers: {
              apikey: sbServiceKey,
              Authorization: `Bearer ${sbServiceKey}`,
              'Content-Type': 'application/json',
              Prefer: 'return=minimal'
            },
            body: JSON.stringify({ status: newStatus, updated_at: new Date().toISOString() })
          }
        );
        dbUpdated = patchResp.ok;
      } catch {}
    }

    // Update existing embed in Channel 1 (Bot 1)
    const oldEmbed =
      interaction.message && interaction.message.embeds && interaction.message.embeds[0]
        ? { ...interaction.message.embeds[0] }
        : { title: `🎀 ĐƠN HÀNG • ${orderId} 🎀`, fields: [] };

    const updatedFields = (oldEmbed.fields || []).map((f) => {
      if (f.name.includes('Trạng thái')) {
        return { ...f, value: `\`${statusMeta.label}\` (bởi **@${actor}**)` };
      }
      return f;
    });

    const updatedEmbed = {
      ...oldEmbed,
      color: statusMeta.color,
      fields: updatedFields,
      footer: {
        text: `🎀 Khang Hy Robux • Cập nhật bởi @${actor}${dbUpdated ? ' • Đã đồng bộ Supabase ✓' : ''}`
      },
      timestamp: new Date().toISOString()
    };

    // Notify Bot 2 in Channel 2 (Log / Status Channel)
    const bot2Token = process.env.DISCORD_BOT_2_TOKEN;
    const logsChannelId = process.env.DISCORD_CHANNEL_LOGS_ID;
    if (bot2Token && logsChannelId) {
      try {
        await fetch(`https://discord.com/api/v10/channels/${logsChannelId}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bot ${bot2Token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            embeds: [
              {
                title: `🎀 Cập nhật đơn ${orderId}`,
                description: `Admin **@${actor}** đã chuyển đơn **\`${orderId}\`** sang trạng thái: **${statusMeta.label}**`,
                color: statusMeta.color,
                footer: { text: '🎀 Bot 2 • Lịch sử duyệt đơn Khang Hy Robux' },
                timestamp: new Date().toISOString()
              }
            ]
          })
        });
      } catch {}
    }

    // Type 7 = UPDATE_MESSAGE in-place
    return res.status(200).json({
      type: 7,
      data: {
        embeds: [updatedEmbed],
        components: buildOrderButtons(orderId, newStatus)
      }
    });
  }

  return res.status(200).json({ type: 1 });
}
