import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import { parsePicPayPDF } from '../src/lib/api-logic/parse-picpay';

// Load environment variables from frontend/.env.local (CWD is frontend/)
// Detect if running from root or frontend directory
const isFrontend = process.cwd().endsWith('frontend');
const rootDir = isFrontend ? path.resolve(process.cwd(), '..') : process.cwd();

const envPath = path.join(rootDir, 'frontend', '.env.local');
if (fs.existsSync(envPath)) {
    console.log(`Loading .env.local from ${envPath}...`);
    const content = fs.readFileSync(envPath, 'utf-8');
    content.split('\n').forEach(line => {
        if (!line || line.startsWith('#')) return;
        const [key, ...rest] = line.split('=');
        if (key && rest.length > 0) {
            const value = rest.join('=').trim().replace(/^["']|["']$/g, ''); // Remove quotes
            process.env[key.trim()] = value;
        }
    });
} else {
    console.warn(`.env.local not found at ${envPath}`);
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials in .env.local');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function runImport() {
    // PDF folder is in root (../PDF relative to frontend/)
    const pdfDir = path.join(process.cwd(), '../PDF');

    if (!fs.existsSync(pdfDir)) {
        console.error(`PDF directory not found at ${pdfDir}`);
        return;
    }
    const files = fs.readdirSync(pdfDir).filter(f => f.endsWith('.pdf'));

    if (files.length === 0) {
        console.error('No PDF files found');
        return;
    }

    // Default User for Dev
    const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';

    // Check if user exists or get first user
    let userId = DEFAULT_USER_ID;
    const { data: users } = await supabase.from('accounts').select('user_id').limit(1);
    if (users && users.length > 0) {
        userId = users[0].user_id;
        console.log(`Using existing user ID: ${userId}`);
    } else {
        console.log(`Using default user ID: ${userId}`);
    }

    // Ensure PicPay account exists
    let { data: account } = await supabase
        .from('accounts')
        .select('*')
        .eq('user_id', userId)
        .eq('name', 'PicPay')
        .single();

    if (!account) {
        console.log('Creating PicPay account...');
        const { data: newAccount, error: createError } = await supabase
            .from('accounts')
            .insert({ user_id: userId, name: 'PicPay' })
            .select()
            .single();

        if (createError) {
            console.error('Failed to create account:', createError);
            return;
        }
        account = newAccount;
    }

    console.log(`Target Account: ${account.name} (${account.id})`);

    let totalInserted = 0;

    for (const file of files) {
        console.log(`Processing ${file}...`);
        const buffer = fs.readFileSync(path.join(pdfDir, file));

        try {
            const transactions = await parsePicPayPDF(buffer);
            console.log(`Parsed ${transactions.length} transactions from ${file}`);

            if (transactions.length === 0) continue;

            const transactionsToInsert = transactions.map(t => ({
                account_id: account.id,
                user_id: userId,
                date: t.date,
                month: t.month,
                bank: 'picpay',
                description: t.description,
                amount: t.amount,
                type: t.type,
                category: t.category,
                external_id: t.external_id,
            }));

            // Upsert
            const { data: inserted, error: upsertError } = await supabase
                .from('transactions')
                .upsert(transactionsToInsert, {
                    onConflict: 'external_id',
                    ignoreDuplicates: true
                })
                .select();

            if (upsertError) {
                console.error(`Error upserting for ${file}:`, upsertError);
            } else {
                const count = inserted ? inserted.length : 0;
                console.log(`Saved ${count} transactions (duplicates ignored automatically).`);
                totalInserted += count;
            }

        } catch (err) {
            console.error(`Error processing ${file}:`, err);
        }
    }

    console.log('------------------------------------------------');
    console.log(`Total new/updated transactions: ${totalInserted}`);
    console.log('------------------------------------------------');
}

runImport();
