import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

// Load environment variables from .env.local
dotenv.config({ path: '.env.local' });

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5001;

app.use(express.json());

// Paystack Verification Endpoint
app.post('/api/verify-payment', async (req, res) => {
  const { reference } = req.body;
  const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY;

  if (!reference) {
    return res.status(400).json({ status: 'error', message: 'Missing transaction reference' });
  }

  if (!PAYSTACK_SECRET_KEY || PAYSTACK_SECRET_KEY === 'sk_test_placeholder_key_please_replace') {
    console.error('PAYSTACK_SECRET_KEY not configured or is a placeholder');
    return res.status(500).json({ status: 'error', message: 'Payment gateway configuration error' });
  }

  try {
    const response = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
      },
    });

    const data = await response.json();

    if (data.status && data.data.status === 'success') {
      // Transaction is verified!
      // In a more robust system, you'd also check the amount here.
      return res.json({ 
        verified: true, 
        data: data.data 
      });
    } else {
      return res.status(400).json({ 
        verified: false, 
        message: data.message || 'Verification failed' 
      });
    }
  } catch (error) {
    console.error('Paystack Verification Error:', error);
    return res.status(500).json({ status: 'error', message: 'Internal server error during verification' });
  }
});

// Serve static files from dist folder
app.use(express.static(join(__dirname, 'dist')));

// Handle SPA routing - serve index.html for all routes
app.get('*', (req, res) => {
  res.sendFile(join(__dirname, 'dist', 'index.html'));
});

// Export for Vercel serverless function
export default app;

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on port ${PORT}`);
  });
}
