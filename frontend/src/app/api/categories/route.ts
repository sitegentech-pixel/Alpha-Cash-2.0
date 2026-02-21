import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
    try {
        const supabase = await createClient();

        // 1. Fetch system categories
        const { data: systemCategories, error: sysError } = await supabase
            .from('categories')
            .select('id, name, icon, color, type, parent_category_id, is_system, display_order')
            .order('display_order', { ascending: true });

        if (sysError) throw sysError;

        // 2. Discover user-defined categories (motivos) from beneficiaries
        const { data: usedInBeneficiaries, error: bError } = await supabase
            .from('beneficiaries')
            .select('default_category')
            .not('default_category', 'is', null);

        // 3. Discover user-defined categories from transactions
        const { data: usedInTransactions, error: tError } = await supabase
            .from('transactions')
            .select('category, category_override');

        if (bError) console.error('Error fetching categories from beneficiaries:', bError);
        if (tError) console.error('Error fetching categories from transactions:', tError);

        // Merge and deduplicate
        const systemNames = new Set(systemCategories?.map(c => c.name.toLowerCase()) || []);
        const discovered = new Set<string>();

        usedInBeneficiaries?.forEach(b => {
            if (b.default_category && !systemNames.has(b.default_category.toLowerCase())) {
                discovered.add(b.default_category);
            }
        });

        usedInTransactions?.forEach(tx => {
            if (tx.category && !systemNames.has(tx.category.toLowerCase())) {
                discovered.add(tx.category);
            }
            if (tx.category_override && !systemNames.has(tx.category_override.toLowerCase())) {
                discovered.add(tx.category_override);
            }
        });

        // Convert discovered to Category objects
        const discoveredCategories = Array.from(discovered).map((name, index) => ({
            id: `discovered-${index}`,
            name,
            icon: 'Tag',
            color: '#94a3b8', // Slating color for discovered categories
            type: 'OTHER',
            is_system: false,
            display_order: 1000 + index
        }));

        const allCategories = [...(systemCategories || []), ...discoveredCategories];

        return NextResponse.json({ categories: allCategories });
    } catch (error: any) {
        console.error('Error fetching categories:', error);
        return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 });
    }
}
