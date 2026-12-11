export default async function handler(req, res) {
  const q = String(req.query.q || '').replace(/[\r\n\t]+/g, ' ').trim();
  if (q.length < 2 || q.length > 120) {
    return res.status(400).json({ ok: false, error: 'Vui lòng nhập tên game hợp lệ (từ 2 ký tự trở lên).' });
  }

  try {
    const sid = crypto.randomUUID();
    const searchResp = await fetch(
      `https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(q)}&sessionId=${sid}`
    );
    const searchJson = await searchResp.json();

    const found = [];
    const seen = new Set();
    for (const grp of searchJson.searchResults || []) {
      if (grp.contentGroupType === 'Game' && Array.isArray(grp.contents)) {
        for (const g of grp.contents) {
          const uid = String(g.universeId);
          if (!seen.has(uid) && found.length < 16) {
            seen.add(uid);
            found.push(g);
          }
        }
      }
    }

    const iconMap = {};
    if (found.length > 0) {
      try {
        const idsCsv = found.map((g) => g.universeId).join(',');
        const iconsResp = await fetch(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${idsCsv}&size=150x150&format=Png&isCircular=false`);
        if (iconsResp.ok) {
          const iconsJson = await iconsResp.json();
          for (const ic of iconsJson.data || []) {
            iconMap[String(ic.targetId)] = ic.imageUrl;
          }
        }
      } catch {}
    }

    const games = found.map((g) => {
      const up = g.totalUpVotes || 0;
      const down = g.totalDownVotes || 0;
      const likeRatio = up + down > 0 ? Math.round((up * 100) / (up + down)) : 0;
      return {
        universeId: g.universeId,
        rootPlaceId: g.rootPlaceId,
        name: g.name,
        creatorName: g.creatorName || 'Roblox',
        creatorHasVerifiedBadge: Boolean(g.creatorHasVerifiedBadge),
        playerCount: g.playerCount || 0,
        likeRatio,
        iconUrl: iconMap[String(g.universeId)] || '',
        gameUrl: `https://www.roblox.com/games/${g.rootPlaceId}`
      };
    });

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, query: q, games });
  } catch {
    return res.status(502).json({ ok: false, error: 'Không thể tìm kiếm game trên Roblox lúc này.' });
  }
}
