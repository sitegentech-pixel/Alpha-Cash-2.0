# Script para salvar transações do CSV no Supabase
# Uso: .\save.ps1

# 1. Importar CSV e salvar preview
Write-Host "Importando CSV..." -ForegroundColor Cyan
$importResult = curl.exe -F "file=@NU_394878659_01MAR2025_31MAR2025.csv" http://localhost:3000/import
$importResult | Set-Content preview.json -Encoding UTF8

# 2. Ler token
$token = Get-Content .token -ErrorAction Stop

# 3. Ler transactions do preview
$preview = Get-Content preview.json | ConvertFrom-Json
Write-Host "SUCESSO: $($preview.total) transacoes encontradas" -ForegroundColor Green

# 4. Preparar payload
$body = @{
    account_name = "Nubank"
    transactions = $preview.preview
} | ConvertTo-Json -Depth 10

# 5. Salvar no Supabase
Write-Host "Salvando no Supabase..." -ForegroundColor Cyan
try {
    $response = Invoke-RestMethod `
        -Uri "http://localhost:3000/transactions/confirm" `
        -Method Post `
        -Headers @{ 
            Authorization = "Bearer $token"
            "Content-Type" = "application/json"
        } `
        -Body $body

    Write-Host ""
    Write-Host "SUCESSO!" -ForegroundColor Green
    Write-Host "Conta: $($response.account)" -ForegroundColor Yellow
    Write-Host "Inseridas: $($response.inserted) de $($response.total)" -ForegroundColor Yellow
} catch {
    Write-Host ""
    Write-Host "ERRO:" -ForegroundColor Red
    Write-Host $_.Exception.Message
    Write-Host $_.ErrorDetails.Message
}
