require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// پەیوەندیکرن ب داتابێسا ئۆنلاینا Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ SUPABASE_URL یان SUPABASE_KEY د فایلا .env دا نینن!');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
console.log('✅ Connected to Supabase Cloud Database.');

// وەرگرتنا هەمی دەرمانان
app.get('/api/medicines', async (req, res) => {
    const { data, error } = await supabase
        .from('medicines')
        .select('*')
        .order('id', { ascending: true });

    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

// زێدەکرنا دەرمانەکی نوو بۆ مەخزەنی
app.post('/api/medicines', async (req, res) => {
    const { name, price, quantity } = req.body;

    const { data, error } = await supabase
        .from('medicines')
        .insert([{ name, price, quantity }])
        .select()
        .single();

    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
});

// فرۆتن (POS Checkout) - کێمکرنا مەخزەنی و تۆمارکرنا وەسلێ
app.post('/api/sell', async (req, res) => {
    const { cart, total } = req.body;
    const date = new Date().toLocaleString('ku-IQ');

    // 1. تۆمارکرنا فرۆتنێ د خشتێ sales دا
    const { data: saleData, error: saleError } = await supabase
        .from('sales')
        .insert([{ items: cart, total_price: total }])
        .select()
        .single();

    if (saleError) return res.status(500).json({ error: saleError.message });

    // 2. کێمکرنا ژمارەیا هەر دەرمانەکێ هاتیە فرۆتن ژ مەخزەنی
    for (const item of cart) {
        const { data: med, error: medError } = await supabase
            .from('medicines')
            .select('quantity')
            .eq('id', item.id)
            .single();

        if (!medError && med) {
            const newQty = Math.max(0, med.quantity - item.qty);
            await supabase
                .from('medicines')
                .update({ quantity: newQty })
                .eq('id', item.id);
        }
    }

    res.json({ success: true, saleId: saleData.id, date });
});

app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
});
