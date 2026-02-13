# PASSO 1: Importar CSV (já funcionou antes!)
Write-Host "=== PASSO 1: Importando CSV ===" -ForegroundColor Cyan
curl.exe -F "file=@NU_394878659_01MAR2025_31MAR2025.csv" http://localhost:3000/import -o raw-preview.txt

# PASSO 2: Ler o resultado e fazer parse
$rawContent = Get-Content raw-preview.txt -Raw
$preview = $rawContent | ConvertFrom-Json

Write-Host "Transacoes encontradas: $($preview.total)" -ForegroundColor Green

# PASSO 3: Preparar e enviar
$token = (Get-Content .token).Trim()

Write-Host "=== PASSO 2: Salvando no Supabase ===" -ForegroundColor Cyan

$payload = @{
    account_name = "Nubank"
    transactions = $preview.preview
} | ConvertTo-Json -Depth 10 -Compress

try {
    $result = Invoke-WebRequest `
        -Uri "http://localhost:3000/transactions/confirm" `
        -Method Post `
        -Headers @{
            "Authorization" = "Bearer $token"
            "Content-Type" = "application/json"
        } `
        -Body $payload

    $response = $result.Content | ConvertFrom-Json
    
    Write-Host ""
    Write-Host "✅ SUCESSO!" -ForegroundColor Green
    Write-Host "Conta: $($response.account)"
    Write-Host "Inseridas: $($response.inserted) de $($response.total)"
    
} catch {
    Write-Host ""
    Write-Host "❌ ERRO" -ForegroundColor Red
    Write-Host $_.Exception.Message
    if ($_.ErrorDetails) {
        Write-Host $_.ErrorDetails.Message
    }
}
