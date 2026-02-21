async function triggerExtraction() {
    try {
        const res = await fetch('http://localhost:3000/api/beneficiaries/extract', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
        const data = await res.json();
        console.log('Extraction Result:', data);
    } catch (err) {
        console.error('Extraction failed:', err);
    }
}
triggerExtraction();
