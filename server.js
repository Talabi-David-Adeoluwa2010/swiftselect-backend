// server.js
require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();

// Allow requests from your store domains
const allowedOrigins = [
  'https://swiftselect.com.ng',
  'https://www.swiftselect.com.ng',
  'https://swiftselect-a6344.web.app',
  'https://swiftselect-a6344.firebaseapp.com'
];

app.use(cors({
  origin: function (origin, callback) {
    // allow requests with no origin (curl, mobile apps) and allowed store domains
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, true); // temporarily allow all to avoid blocking checkout; tighten later
    }
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Explicit preflight handler
app.options('*', cors());

app.use(express.json());

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY;

// Health check route so you can confirm the backend is alive
app.get('/', (req, res) => {
  res.json({
    status: true,
    message: 'SwiftSelect backend is running',
    hasPaystackKey: Boolean(PAYSTACK_SECRET_KEY)
  });
});

// Initialize transaction
app.post('/api/paystack/initialize', async (req, res) => {
  const { email, amount, callback_url } = req.body;

  if (!PAYSTACK_SECRET_KEY) {
    console.error('Missing PAYSTACK_SECRET_KEY environment variable');
    return res.status(500).json({
      status: false,
      message: 'Server configuration error: missing Paystack key'
    });
  }

  try {
    const response = await axios.post(
      'https://api.paystack.co/transaction/initialize',
      {
        email,
        amount,
        callback_url: callback_url || 'https://swiftselect.com.ng'
      },
      {
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    res.json(response.data.data);
  } catch (error) {
    console.error(
      'Paystack initialization error:',
      error.response ? error.response.data : error.message
    );
    res.status(500).json({
      status: false,
      message: 'Failed to initialize transaction'
    });
  }
});

// Verify transaction
app.get('/api/paystack/verify/:reference', async (req, res) => {
  const { reference } = req.params;

  if (!PAYSTACK_SECRET_KEY) {
    return res.status(500).json({
      status: false,
      message: 'Server configuration error: missing Paystack key'
    });
  }

  try {
    const response = await axios.get(
      `https://api.paystack.co/transaction/verify/${reference}`,
      {
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`
        }
      }
    );

    res.json(response.data);
  } catch (error) {
    console.error(
      'Paystack verification error:',
      error.response ? error.response.data : error.message
    );
    res.status(500).json({
      status: false,
      message: 'Failed to verify transaction'
    });
  }
});

// Render/local only: only listen when not on Vercel
if (process.env.VERCEL !== '1') {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

// REQUIRED for Vercel Express
module.exports = app;
