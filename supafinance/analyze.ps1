# Script para análise financeira com Gemini
# Uso: .\analyze.ps1

$token = Get-Content .token -ErrorAction Stop

Write-Host "🤖 Analisando gastos com Gemini AI..." -ForegroundColor Cyan

$body = @{
    start_date = "2025-03-01"
    end_date = "2025-03-31"
} | ConvertTo-Json

try {
    $response = Invoke-RestMethod `
        -Uri "http://localhost:3000/analyze" `
        -Method Post `
        -Headers @{ 
            Authorization = "Bearer $token"
            "Content-Type" = "application/json"
        } `
        -Body $body

    Write-Host "`n✅ Análise Completa!" -ForegroundColor Green
    Write-Host "`n📊 Gastos por Categoria:" -ForegroundColor Yellow
    $response.analysis.gastos_por_categoria | ConvertTo-Json

    Write-Host "`n💸 Desperdícios Identificados:" -ForegroundColor Yellow
    $response.analysis.desperdícios | ForEach-Object { Write-Host "  - $_" }

    Write-Host "`n💡 Insights:" -ForegroundColor Yellow
    $response.analysis.insights | ForEach-Object { Write-Host "  - $_" }

    Write-Host "`n📈 Nota Geral: $($response.analysis.nota_geral)/10" -ForegroundColor Cyan
} catch {
    Write-Host "`n❌ ERRO:" -ForegroundColor Red
    Write-Host $_.Exception.Message
}
