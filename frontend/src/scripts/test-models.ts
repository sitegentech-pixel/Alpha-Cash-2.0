/**
 * Test Gemini model availability
 * Run: npx tsx src/scripts/test-models.ts
 */
import { GoogleGenerativeAI } from '@google/generative-ai';
import * as fs from 'fs';
import * as path from 'path';

// Load .env.local from frontend directory
const envPath = path.resolve(__dirname, '../../.env.local');
if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
        const [key, ...vals] = line.split('=');
        if (key?.trim() && !process.env[key.trim()]) {
            process.env[key.trim()] = vals.join('=').trim();
        }
    });
}

const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
    console.error('❌ GEMINI_API_KEY not set');
    process.exit(1);
}

const genAI = new GoogleGenerativeAI(API_KEY);

const MODELS_TO_TEST = [
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-2.0-flash-001',
    'gemini-2.0-flash-lite',
    'gemini-2.0-flash-lite-001',
    'gemini-flash-latest',
    'gemini-pro-latest',
];

const TEST_PROMPT = 'Responda apenas "OK" se você está funcionando.';

interface TestResult {
    model: string;
    status: 'ok' | 'error';
    latency?: number;
    tokens?: number;
    error?: string;
}

async function testModel(modelName: string): Promise<TestResult> {
    const start = Date.now();
    try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const result = await Promise.race([
            model.generateContent(TEST_PROMPT),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timeout 15s')), 15000))
        ]);

        const latency = Date.now() - start;
        const response = (result as any).response;
        const tokens = response.usageMetadata?.totalTokenCount || 0;

        return { model: modelName, status: 'ok', latency, tokens };
    } catch (error: any) {
        return {
            model: modelName,
            status: 'error',
            latency: Date.now() - start,
            error: error.message?.substring(0, 100) || String(error)
        };
    }
}

async function main() {
    console.log('🧪 Testing Gemini Models...\n');
    console.log(`📋 API Key: ${API_KEY!.substring(0, 8)}...${API_KEY!.substring(API_KEY!.length - 4)}`);
    console.log(`📅 Date: ${new Date().toISOString()}\n`);

    const results: TestResult[] = [];

    for (const model of MODELS_TO_TEST) {
        process.stdout.write(`  Testing ${model.padEnd(28)} → `);
        const result = await testModel(model);
        results.push(result);

        if (result.status === 'ok') {
            console.log(`✅ OK (${result.latency}ms, ${result.tokens} tokens)`);
        } else {
            console.log(`❌ ${result.error}`);
        }

        // Small delay between tests to avoid rate limiting
        await new Promise(r => setTimeout(r, 500));
    }

    // Summary
    const working = results.filter(r => r.status === 'ok');
    const failed = results.filter(r => r.status === 'error');

    console.log('\n' + '═'.repeat(60));
    console.log(`✅ Working: ${working.length}/${results.length}`);
    console.log(`❌ Failed:  ${failed.length}/${results.length}`);

    if (working.length > 0) {
        const fastest = working.reduce((a, b) => (a.latency! < b.latency! ? a : b));
        console.log(`\n🏆 Best model: ${fastest.model} (${fastest.latency}ms)`);
        console.log(`\n📝 Recommended MODEL_CHAIN:`);
        working.sort((a, b) => a.latency! - b.latency!);
        working.forEach((r, i) => console.log(`   ${i + 1}. '${r.model}' (${r.latency}ms)`));
    }

    if (failed.length > 0) {
        console.log(`\n⚠️ Failed models:`);
        failed.forEach(r => console.log(`   - ${r.model}: ${r.error}`));
    }

    console.log('\n' + '═'.repeat(60));
}

main().catch(console.error);
