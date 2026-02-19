
const http = require('http');

const checkUrl = (path) => {
    return new Promise((resolve, reject) => {
        const req = http.get(`http://127.0.0.1:3001${path}`, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                console.log(`Checking ${path}: Status ${res.statusCode}`);
                console.log('Response Body:', data);
                resolve(res.statusCode);
            });
        });
        req.on('error', (e) => {
            console.error(`Error checking ${path}: ${e.message}`);
            resolve(500);
        });
        req.end();
    });
};

async function run() {
    // Check Dec 2025 which is known to have 54 transactions
    await checkUrl('/api/transactions/summary-by-bank?month=2025-12');
}

run();
