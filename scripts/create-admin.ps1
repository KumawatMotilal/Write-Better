$ErrorActionPreference = 'Stop'
$project = (Read-Host 'Supabase Project URL (https://...supabase.co)').Trim()
$secret = Read-Host 'Supabase sb_secret_ key (hidden)' -AsSecureString
$priorSecret = $env:SUPABASE_SECRET_KEY
$priorUrl = $env:SUPABASE_URL
try {
  $env:SUPABASE_URL = $project
  $env:SUPABASE_SECRET_KEY = [Net.NetworkCredential]::new('', $secret).Password
  node (Join-Path $PSScriptRoot 'create-admin.js')
} finally {
  $env:SUPABASE_SECRET_KEY = $priorSecret
  $env:SUPABASE_URL = $priorUrl
  $secret.Dispose()
}