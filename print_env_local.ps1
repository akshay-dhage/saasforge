$p = Resolve-Path ".env.local"
Get-Content $p | Where-Object { $_ -match '^(DATABASE_URL|REDIS_URL|JWT_SECRET|JWT_REFRESH_SECRET)=' } | ForEach-Object { $_ }

