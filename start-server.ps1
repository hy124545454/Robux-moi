param(
  [int[]]$Ports = @(3000, 8080)
)

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".sql"  = "text/plain; charset=utf-8"
  ".md"   = "text/plain; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".webp" = "image/webp"
  ".ico"  = "image/x-icon"
}

function Send-JsonResponse {
  param(
    [System.Net.HttpListenerResponse]$Response,
    [int]$StatusCode,
    $Data
  )
  $Response.StatusCode = $StatusCode
  $Response.ContentType = "application/json; charset=utf-8"
  $Response.Headers.Add("Cache-Control", "no-store")
  $Response.Headers.Add("X-Content-Type-Options", "nosniff")
  $Json = $Data | ConvertTo-Json -Depth 6 -Compress
  $Bytes = [System.Text.Encoding]::UTF8.GetBytes($Json)
  $Response.ContentLength64 = $Bytes.Length
  $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
  $Response.Close()
}

function Get-BatchGameIcons {
  param([string[]]$UniverseIds)
  $IconMap = @{}
  if (-not $UniverseIds -or $UniverseIds.Count -eq 0) { return $IconMap }
  for ($i = 0; $i -lt $UniverseIds.Count; $i += 50) {
    $end = [Math]::Min($i + 49, $UniverseIds.Count - 1)
    $chunk = $UniverseIds[$i..$end]
    $csv = $chunk -join ","
    try {
      $res = Invoke-RestMethod -Uri "https://thumbnails.roblox.com/v1/games/icons?universeIds=$csv&size=150x150&format=Png&isCircular=false" -Method Get -TimeoutSec 8
      if ($res.data) {
        foreach ($ic in $res.data) {
          $IconMap[[string]$ic.targetId] = [string]$ic.imageUrl
        }
      }
    } catch {}
  }
  return $IconMap
}

function Get-BatchGamepassIcons {
  param([string[]]$GamepassIds)
  $IconMap = @{}
  if (-not $GamepassIds -or $GamepassIds.Count -eq 0) { return $IconMap }
  for ($i = 0; $i -lt $GamepassIds.Count; $i += 100) {
    $end = [Math]::Min($i + 99, $GamepassIds.Count - 1)
    $chunk = $GamepassIds[$i..$end]
    $csv = $chunk -join ","
    try {
      $res = Invoke-RestMethod -Uri "https://thumbnails.roblox.com/v1/game-passes?gamePassIds=$csv&size=150x150&format=Png" -Method Get -TimeoutSec 8
      if ($res.data) {
        foreach ($ic in $res.data) {
          $IconMap[[string]$ic.targetId] = [string]$ic.imageUrl
        }
      }
    } catch {}
  }
  return $IconMap
}

function Invoke-RobloxScan {
  param([string]$Username)

  if (-not ($Username -match '^[a-zA-Z0-9_]{3,20}$')) {
    return @{ status = 400; body = @{ ok = $false; error = "Username Roblox khong hop le (3-20 ky tu chu, so, _)." } }
  }

  try {
    $ReqBody = (@{ usernames = @($Username); excludeBannedUsers = $false } | ConvertTo-Json -Compress)
    $Lookup = Invoke-RestMethod -Uri "https://users.roblox.com/v1/usernames/users" -Method Post -ContentType "application/json" -Body $ReqBody -TimeoutSec 10
    if (-not $Lookup.data -or $Lookup.data.Count -eq 0) {
      return @{ status = 404; body = @{ ok = $false; error = "Khong tim thay tai khoan Roblox '$Username'." } }
    }

    $UserBasic = $Lookup.data[0]
    $UserId = [long]$UserBasic.id

    $Created = ""
    $Description = ""
    $IsBanned = $false
    try {
      $UserDetail = Invoke-RestMethod -Uri "https://users.roblox.com/v1/users/$UserId" -Method Get -TimeoutSec 8
      $Created = [string]$UserDetail.created
      $Description = [string]$UserDetail.description
      $IsBanned = [bool]$UserDetail.isBanned
    } catch {}

    $AvatarUrl = ""
    try {
      $AvRes = Invoke-RestMethod -Uri "https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=$UserId&size=150x150&format=Png&isCircular=true" -Method Get -TimeoutSec 8
      if ($AvRes.data -and $AvRes.data.Count -gt 0) {
        $AvatarUrl = [string]$AvRes.data[0].imageUrl
      }
    } catch {}

    $GamesList = @()
    try {
      $GamesRes = Invoke-RestMethod -Uri "https://games.roblox.com/v2/users/$UserId/games?accessFilter=2&limit=50&sortOrder=Desc" -Method Get -TimeoutSec 10
      if ($GamesRes.data -and $GamesRes.data.Count -gt 0) {
        $UniverseIds = @($GamesRes.data | ForEach-Object { [string]$_.id })
        $IconMap = Get-BatchGameIcons -UniverseIds $UniverseIds

        foreach ($g in $GamesRes.data) {
          $uIdStr = [string]$g.id
          $rootPlaceId = if ($g.rootPlace) { [long]$g.rootPlace.id } else { 0 }
          $GamesList += @{
            universeId  = [long]$g.id
            rootPlaceId = $rootPlaceId
            name        = [string]$g.name
            visits      = [long]$g.placeVisits
            created     = [string]$g.created
            updated     = [string]$g.updated
            iconUrl     = if ($IconMap.ContainsKey($uIdStr)) { $IconMap[$uIdStr] } else { "" }
            gameUrl     = if ($rootPlaceId -gt 0) { "https://www.roblox.com/games/$rootPlaceId" } else { "" }
          }
        }
      }
    } catch {}

    return @{
      status = 200
      body   = @{
        ok    = $true
        user  = @{
          id               = $UserId
          name             = [string]$UserBasic.name
          displayName      = [string]$UserBasic.displayName
          hasVerifiedBadge = [bool]$UserBasic.hasVerifiedBadge
          isBanned         = $IsBanned
          created          = $Created
          description      = $Description
          avatarUrl        = $AvatarUrl
          profileUrl       = "https://www.roblox.com/users/$UserId/profile"
        }
        games = $GamesList
      }
    }
  }
  catch {
    return @{ status = 502; body = @{ ok = $false; error = "Khong the ket noi toi may chu Roblox luc nay. Vui long thu lai sau." } }
  }
}

function Invoke-RobloxGamepasses {
  param([string]$UniverseId)

  if (-not ($UniverseId -match '^\d{1,15}$')) {
    return @{ status = 400; body = @{ ok = $false; error = "Universe ID khong hop le." } }
  }

  try {
    $PassesRaw = @()
    $NextToken = ""
    $PageCount = 0

    # Paginate up to 3 pages (max 300 Gamepasses per game)
    do {
      $Url = "https://apis.roblox.com/game-passes/v1/universes/$UniverseId/game-passes?passView=Full&pageSize=100"
      if (-not [string]::IsNullOrWhiteSpace($NextToken)) {
        $Url += "&pageToken=" + [System.Uri]::EscapeDataString($NextToken)
      }
      $GpRes = Invoke-RestMethod -Uri $Url -Method Get -TimeoutSec 10
      if ($GpRes.gamePasses) {
        $PassesRaw += @($GpRes.gamePasses)
      }
      $NextToken = [string]$GpRes.nextPageToken
      $PageCount++
    } while (-not [string]::IsNullOrWhiteSpace($NextToken) -and $PageCount -lt 3)

    $GpIds = @($PassesRaw | ForEach-Object { [string]$_.id })
    $IconMap = Get-BatchGamepassIcons -GamepassIds $GpIds

    $PassesOut = @()
    $CreatorFallback = ""
    foreach ($p in $PassesRaw) {
      $pidStr = [string]$p.id
      $priceVal = if ($null -ne $p.price) { [int]$p.price } else { 0 }
      if ([string]::IsNullOrWhiteSpace($CreatorFallback) -and $p.creator -and $p.creator.name) {
        $CreatorFallback = [string]$p.creator.name
      }
      $PassesOut += @{
        id          = [long]$p.id
        name        = if ($p.displayName) { [string]$p.displayName } else { [string]$p.name }
        description = if ($p.displayDescription) { [string]$p.displayDescription } else { "" }
        price       = $priceVal
        isForSale   = [bool]$p.isForSale
        iconUrl     = if ($IconMap.ContainsKey($pidStr)) { $IconMap[$pidStr] } else { "" }
        url         = "https://www.roblox.com/game-pass/$pidStr"
      }
    }

    return @{
      status = 200
      body   = @{
        ok          = $true
        universeId  = [long]$UniverseId
        creatorName = $CreatorFallback
        gamePasses  = $PassesOut
      }
    }
  }
  catch {
    return @{ status = 502; body = @{ ok = $false; error = "Khong the quet danh sach Gamepass tu Roblox." } }
  }
}

function Invoke-RobloxSearchGames {
  param([string]$Query)

  $CleanQ = ($Query -replace '[\r\n\t]+', ' ').Trim()
  if ([string]::IsNullOrWhiteSpace($CleanQ) -or $CleanQ.Length -lt 2 -or $CleanQ.Length -gt 120) {
    return @{ status = 400; body = @{ ok = $false; error = "Vui long nhap ten game hop le (tu 2 ky tu tro len)." } }
  }

  try {
    $Sid = [guid]::NewGuid().ToString()
    $Encoded = [System.Uri]::EscapeDataString($CleanQ)
    $Res = Invoke-RestMethod -Uri "https://apis.roblox.com/search-api/omni-search?searchQuery=$Encoded&sessionId=$Sid" -Method Get -TimeoutSec 10

    $Found = @()
    $Seen = @{}
    if ($Res.searchResults) {
      foreach ($grp in $Res.searchResults) {
        if ($grp.contentGroupType -eq "Game" -and $grp.contents) {
          foreach ($g in $grp.contents) {
            $uIdStr = [string]$g.universeId
            if (-not $Seen.ContainsKey($uIdStr) -and $Found.Count -lt 16) {
              $Seen[$uIdStr] = $true
              $Found += $g
            }
          }
        }
      }
    }

    $UniverseIds = @($Found | ForEach-Object { [string]$_.universeId })
    $IconMap = Get-BatchGameIcons -UniverseIds $UniverseIds

    $GamesOut = @()
    foreach ($g in $Found) {
      $uIdStr = [string]$g.universeId
      $up = if ($g.totalUpVotes) { [long]$g.totalUpVotes } else { 0 }
      $down = if ($g.totalDownVotes) { [long]$g.totalDownVotes } else { 0 }
      $likePct = if (($up + $down) -gt 0) { [int][Math]::Round(($up * 100.0) / ($up + $down)) } else { 0 }
      $GamesOut += @{
        universeId              = [long]$g.universeId
        rootPlaceId             = [long]$g.rootPlaceId
        name                    = [string]$g.name
        creatorName             = [string]$g.creatorName
        creatorHasVerifiedBadge = [bool]$g.creatorHasVerifiedBadge
        playerCount             = if ($g.playerCount) { [long]$g.playerCount } else { 0 }
        likeRatio               = $likePct
        iconUrl                 = if ($IconMap.ContainsKey($uIdStr)) { $IconMap[$uIdStr] } else { "" }
        gameUrl                 = "https://www.roblox.com/games/$($g.rootPlaceId)"
      }
    }

    return @{
      status = 200
      body   = @{
        ok    = $true
        query = $CleanQ
        games = $GamesOut
      }
    }
  }
  catch {
    return @{ status = 502; body = @{ ok = $false; error = "Khong the tim kiem game tren Roblox luc nay." } }
  }
}

function Invoke-RobloxResolveGameLink {
  param([string]$InputVal)

  $Trimmed = [string]$InputVal
  if (-not $Trimmed) {
    return @{ status = 400; body = @{ ok = $false; error = "Vui long nhap link game hoac Place ID Roblox." } }
  }
  $Trimmed = $Trimmed.Trim()

  $PlaceId = ""
  $SlugHint = ""
  if ($Trimmed -match '^\d{4,15}$') {
    $PlaceId = $Trimmed
  } elseif ($Trimmed -match 'roblox\.com/games/(\d{4,15})(?:/([^/?#]+))?') {
    $PlaceId = $Matches[1]
    if ($Matches[2]) {
      $SlugHint = ([System.Uri]::UnescapeDataString($Matches[2]) -replace '[-_]+', ' ').Trim()
    }
  } else {
    return @{ status = 400; body = @{ ok = $false; error = "Link game khong hop le. Vi du dung: https://www.roblox.com/games/2753915549/Blox-Fruits" } }
  }

  try {
    $UnivRes = Invoke-RestMethod -Uri "https://apis.roblox.com/universes/v1/places/$PlaceId/universe" -Method Get -TimeoutSec 10
    if (-not $UnivRes.universeId) {
      return @{ status = 404; body = @{ ok = $false; error = "Khong tim thay game Roblox voi Place ID $PlaceId." } }
    }
    $UniverseId = [long]$UnivRes.universeId
    $uIdStr = [string]$UniverseId

    # Fetch icon + gamepasses
    $IconMap = Get-BatchGameIcons -UniverseIds @($uIdStr)
    $GpResult = Invoke-RobloxGamepasses -UniverseId $uIdStr

    # Try enriching official name, creator & playerCount via omni-search if slug exists
    $GameInfo = @{
      universeId              = $UniverseId
      rootPlaceId             = [long]$PlaceId
      name                    = if ($SlugHint) { $SlugHint } else { "Roblox Game #$PlaceId" }
      creatorName             = if ($GpResult.body.creatorName) { $GpResult.body.creatorName } else { "Roblox Creator" }
      creatorHasVerifiedBadge = $false
      playerCount             = 0
      likeRatio               = 0
      iconUrl                 = if ($IconMap.ContainsKey($uIdStr)) { $IconMap[$uIdStr] } else { "" }
      gameUrl                 = "https://www.roblox.com/games/$PlaceId"
    }

    if ($SlugHint -and $SlugHint.Length -ge 2) {
      $SearchRes = Invoke-RobloxSearchGames -Query $SlugHint
      if ($SearchRes.status -eq 200 -and $SearchRes.body.games) {
        $Exact = $SearchRes.body.games | Where-Object { $_.universeId -eq $UniverseId -or $_.rootPlaceId -eq [long]$PlaceId } | Select-Object -First 1
        if ($Exact) {
          $GameInfo = $Exact
        }
      }
    }

    return @{
      status = 200
      body   = @{
        ok         = $true
        game       = $GameInfo
        gamePasses = if ($GpResult.status -eq 200) { $GpResult.body.gamePasses } else { @() }
      }
    }
  }
  catch {
    return @{ status = 502; body = @{ ok = $false; error = "Khong the quet thong tin tu link game Roblox nay." } }
  }
}

$Listener = New-Object System.Net.HttpListener
foreach ($p in $Ports) {
  try {
    $Listener.Prefixes.Add("http://localhost:$p/")
  } catch {}
}
$Listener.Start()

Write-Host "Khang Hy Robux (Hello Kitty Edition + Roblox Scanner API) dang chay tai:" -ForegroundColor Magenta
foreach ($pref in $Listener.Prefixes) {
  Write-Host "  -> $pref" -ForegroundColor Green
}
Write-Host "Nhan Ctrl+C de dung server." -ForegroundColor Yellow

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $Request = $Context.Request
    $Response = $Context.Response
    $Path = $Request.Url.AbsolutePath

    # API Route 1: Scan Roblox User + Public Games
    if ($Path -eq "/api/roblox/scan") {
      $Username = $Request.QueryString["username"]
      $Res = Invoke-RobloxScan -Username $Username
      Send-JsonResponse -Response $Response -StatusCode $Res.status -Data $Res.body
      continue
    }

    # API Route 2: Scan ALL Gamepasses for a Universe (paginated)
    if ($Path -eq "/api/roblox/gamepasses") {
      $UniverseId = $Request.QueryString["universeId"]
      $Res = Invoke-RobloxGamepasses -UniverseId $UniverseId
      Send-JsonResponse -Response $Response -StatusCode $Res.status -Data $Res.body
      continue
    }

    # API Route 3: Search ANY Roblox Game by Name
    if ($Path -eq "/api/roblox/search-games") {
      $Q = $Request.QueryString["q"]
      $Res = Invoke-RobloxSearchGames -Query $Q
      Send-JsonResponse -Response $Response -StatusCode $Res.status -Data $Res.body
      continue
    }

    # API Route 4: Resolve ANY Roblox Game Link or Place ID -> Game + ALL Gamepasses
    if ($Path -eq "/api/roblox/resolve-game") {
      $InputVal = $Request.QueryString["input"]
      $Res = Invoke-RobloxResolveGameLink -InputVal $InputVal
      Send-JsonResponse -Response $Response -StatusCode $Res.status -Data $Res.body
      continue
    }

    # Static File Serving
    $RelPath = $Path.TrimStart('/')
    if ([string]::IsNullOrWhiteSpace($RelPath)) {
      $RelPath = "index.html"
    }

    $SafePath = Join-Path $Root ($RelPath -replace '/', '\')
    if (-not ($SafePath.StartsWith($Root)) -or -not (Test-Path $SafePath -PathType Leaf)) {
      $Response.StatusCode = 404
      $Bytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
      $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
      $Response.Close()
      continue
    }

    $Ext = [System.IO.Path]::GetExtension($SafePath).ToLowerInvariant()
    $Response.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
    if ($Ext -in @(".jpg", ".jpeg", ".png", ".webp", ".svg", ".ico")) {
      $Response.Headers.Add("Cache-Control", "public, max-age=86400")
    } else {
      $Response.Headers.Add("Cache-Control", "no-cache")
    }
    $Response.Headers.Add("X-Content-Type-Options", "nosniff")
    $Response.Headers.Add("X-Frame-Options", "DENY")
    $Response.Headers.Add("Referrer-Policy", "no-referrer")

    $FileBytes = [System.IO.File]::ReadAllBytes($SafePath)
    $Response.ContentLength64 = $FileBytes.Length
    $Response.OutputStream.Write($FileBytes, 0, $FileBytes.Length)
    $Response.Close()
  }
}
finally {
  $Listener.Stop()
}
