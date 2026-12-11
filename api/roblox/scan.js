export default async function handler(req, res) {
  const username = String(req.query.username || '').trim();
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    return res.status(400).json({ ok: false, error: 'Username Roblox không hợp lệ (3-20 ký tự chữ, số, _).' });
  }

  try {
    const lookupResp = await fetch('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: false })
    });
    const lookup = await lookupResp.json();
    if (!lookup.data || lookup.data.length === 0) {
      return res.status(404).json({ ok: false, error: `Không tìm thấy tài khoản Roblox '${username}'.` });
    }

    const userBasic = lookup.data[0];
    const userId = userBasic.id;

    const [detailResp, avatarResp, gamesResp] = await Promise.all([
      fetch(`https://users.roblox.com/v1/users/${userId}`).catch(() => null),
      fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userId}&size=150x150&format=Png&isCircular=true`).catch(() => null),
      fetch(`https://games.roblox.com/v2/users/${userId}/games?accessFilter=2&limit=50&sortOrder=Desc`).catch(() => null)
    ]);

    const detail = detailResp && detailResp.ok ? await detailResp.json() : {};
    const avatarData = avatarResp && avatarResp.ok ? await avatarResp.json() : {};
    const gamesData = gamesResp && gamesResp.ok ? await gamesResp.json() : {};

    const avatarUrl = avatarData.data && avatarData.data[0] ? avatarData.data[0].imageUrl : '';
    const rawGames = Array.isArray(gamesData.data) ? gamesData.data : [];

    const iconMap = {};
    if (rawGames.length > 0) {
      try {
        const idsCsv = rawGames.slice(0, 50).map((g) => g.id).join(',');
        const iconsResp = await fetch(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${idsCsv}&size=150x150&format=Png&isCircular=false`);
        if (iconsResp.ok) {
          const iconsJson = await iconsResp.json();
          for (const ic of iconsJson.data || []) {
            iconMap[String(ic.targetId)] = ic.imageUrl;
          }
        }
      } catch {}
    }

    const games = rawGames.map((g) => {
      const rootPlaceId = g.rootPlace ? g.rootPlace.id : 0;
      return {
        universeId: g.id,
        rootPlaceId,
        name: g.name,
        visits: g.placeVisits || 0,
        created: g.created || '',
        updated: g.updated || '',
        iconUrl: iconMap[String(g.id)] || '',
        gameUrl: rootPlaceId ? `https://www.roblox.com/games/${rootPlaceId}` : ''
      };
    });

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      ok: true,
      user: {
        id: userId,
        name: userBasic.name,
        displayName: userBasic.displayName,
        hasVerifiedBadge: Boolean(userBasic.hasVerifiedBadge),
        isBanned: Boolean(detail.isBanned),
        created: detail.created || '',
        description: detail.description || '',
        avatarUrl,
        profileUrl: `https://www.roblox.com/users/${userId}/profile`
      },
      games
    });
  } catch {
    return res.status(502).json({ ok: false, error: 'Không thể kết nối tới máy chủ Roblox lúc này.' });
  }
}
