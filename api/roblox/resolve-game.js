export default async function handler(req, res) {
  const input = String(req.query.input || '').trim();
  let placeId = '';
  let slugHint = '';

  if (/^\d{4,15}$/.test(input)) {
    placeId = input;
  } else {
    const m = input.match(/roblox\.com\/games\/(\d{4,15})(?:\/([^/?#]+))?/i);
    if (m) {
      placeId = m[1];
      if (m[2]) slugHint = decodeURIComponent(m[2]).replace(/[-_]+/g, ' ').trim();
    }
  }

  if (!placeId) {
    return res.status(400).json({
      ok: false,
      error: 'Link game không hợp lệ. Ví dụ đúng: https://www.roblox.com/games/2753915549/Blox-Fruits'
    });
  }

  try {
    const univResp = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
    const univJson = await univResp.json();
    if (!univJson.universeId) {
      return res.status(404).json({ ok: false, error: `Không tìm thấy game Roblox với Place ID ${placeId}.` });
    }
    const universeId = univJson.universeId;

    const [iconResp, gpResp] = await Promise.all([
      fetch(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${universeId}&size=150x150&format=Png&isCircular=false`).catch(() => null),
      fetch(`https://apis.roblox.com/game-passes/v1/universes/${universeId}/game-passes?passView=Full&pageSize=100`).catch(() => null)
    ]);

    let iconUrl = '';
    if (iconResp && iconResp.ok) {
      const iconJson = await iconResp.json();
      if (iconJson.data && iconJson.data[0]) iconUrl = iconJson.data[0].imageUrl || '';
    }

    const passesRaw = gpResp && gpResp.ok ? (await gpResp.json()).gamePasses || [] : [];
    const gpIconMap = {};
    if (passesRaw.length > 0) {
      try {
        const idsCsv = passesRaw.slice(0, 100).map((p) => p.id).join(',');
        const giResp = await fetch(`https://thumbnails.roblox.com/v1/game-passes?gamePassIds=${idsCsv}&size=150x150&format=Png`);
        if (giResp.ok) {
          const giJson = await giResp.json();
          for (const ic of giJson.data || []) gpIconMap[String(ic.targetId)] = ic.imageUrl;
        }
      } catch {}
    }

    let creatorName = '';
    const gamePasses = passesRaw.map((p) => {
      if (!creatorName && p.creator && p.creator.name) creatorName = p.creator.name;
      return {
        id: p.id,
        name: p.displayName || p.name,
        description: p.displayDescription || '',
        price: typeof p.price === 'number' ? p.price : 0,
        isForSale: Boolean(p.isForSale),
        iconUrl: gpIconMap[String(p.id)] || '',
        url: `https://www.roblox.com/game-pass/${p.id}`
      };
    });

    const game = {
      universeId,
      rootPlaceId: Number(placeId),
      name: slugHint || `Roblox Game #${placeId}`,
      creatorName: creatorName || 'Roblox Creator',
      creatorHasVerifiedBadge: false,
      playerCount: 0,
      likeRatio: 0,
      iconUrl,
      gameUrl: `https://www.roblox.com/games/${placeId}`
    };

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, game, gamePasses });
  } catch {
    return res.status(502).json({ ok: false, error: 'Không thể quét thông tin từ link game Roblox này.' });
  }
}
