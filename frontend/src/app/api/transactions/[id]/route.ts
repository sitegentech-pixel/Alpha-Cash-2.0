import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// PATCH /api/transactions/[id] — Edit individual transaction
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const supabase = await createClient();
    const { id } = await params;
    const body = await request.json();

    try {
        const updates: Record<string, any> = {};

        if (body.description !== undefined) updates.description = body.description;
        if (body.amount !== undefined) updates.amount = body.amount;
        if (body.date !== undefined) updates.date = body.date;
        if (body.beneficiary_id !== undefined) updates.beneficiary_id = body.beneficiary_id;
        if (body.is_ignored !== undefined) updates.is_ignored = body.is_ignored;
        if (body.counterparty_name !== undefined) updates.counterparty_name = body.counterparty_name;
        if (body.category !== undefined) updates.category = body.category;

        // category_override: set to null to revert to beneficiary default
        if (body.category_override !== undefined) {
            updates.category_override = body.category_override || null;

            // Also update the main category field for dashboard compatibility
            if (body.category_override) {
                updates.category = body.category_override;
            }
        }

        if (Object.keys(updates).length === 0) {
            return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
        }

        const { data, error } = await supabase
            .from('transactions')
            .update(updates)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;

        return NextResponse.json({ success: true, transaction: data });
    } catch (error: any) {
        console.error('Error updating transaction:', error);
        return NextResponse.json(
            { error: 'Failed to update transaction', details: error.message },
            { status: 500 }
        );
    }
}

// DELETE /api/transactions/[id] — Remove individual transaction
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const supabase = await createClient();
    const { id } = await params;

    const { data: { user } } = await supabase.auth.getUser();
    const userId = user?.id ?? process.env.DEFAULT_USER_ID ?? '';

    try {
        const { error, count } = await supabase
            .from('transactions')
            .delete({ count: 'exact' })
            .eq('id', id)
            .eq('user_id', userId);

        if (error) throw error;

        if (count === 0) {
            return NextResponse.json(
                { error: 'Transação não encontrada ou sem permissão para excluir' },
                { status: 404 }
            );
        }

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Error deleting transaction:', error);
        return NextResponse.json(
            { error: 'Failed to delete transaction', details: error.message },
            { status: 500 }
        );
    }
}
