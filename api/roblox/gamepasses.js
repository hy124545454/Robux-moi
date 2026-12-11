export default async function handler(req, res) {
  const universeId = String(req.query.universeId || '').trim();
  if (!/^\d{1,15}$/.test(universeId)) {
    return res.status(400).json({ ok: false, error: 'Universe ID không hợp lệ.' });
  }

  try {
    const passesRaw = [];
    let nextToken = '';
    let pages = 0;

    do {
      let url = `https://apis.roblox.com/game-passes/v1/universes/${universeId}/game-passes?passView=Full&pageSize=100`;
      if (nextToken) url += `&pageToken=${encodeURIComponent(nextToken)}`;
      const gpResp = await fetch(url);
      if (!gpResp.ok) break;
      const gpJson = await gpResp.json();
      if (Array.isArray(gpJson.gamePasses)) passesRaw.push(...gpJson.gamePasses);
      nextToken = gpJson.nextPageToken || '';
      pages++;
    } while (nextToken && pages < 3);

    const iconMap = {};
    if (passesRaw.length > 0) {
      try {
        const idsCsv = passesRaw.slice(0, 100).map((p) => p.id).join(',');
        const iconsResp = await fetch(`https://thumbnails.roblox.com/v1/game-passes?gamePassIds=${idsCsv}&size=150x150&format=Png`);
        if (iconsResp.ok) {
          const iconsJson = await iconsResp.json();
          for (const ic of iconsJson.data || []) {
            iconMap[String(ic.targetId)] = ic.imageUrl;
          }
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
        iconUrl: iconMap[String(p.id)] || '',
        url: `https://www.roblox.com/game-pass/${p.id}`
      };
    });

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, universeId: Number(universeId), creatorName, gamePasses });
  } catch {
    return res.status(502).json({ ok: false, error: 'Không thể quét danh sách Gamepass từ Roblox.' });
  }
}
