const express = require('express');
const router = express.Router();
const { Configuration, PlaidApi, PlaidEnvironments } = require('plaid');

// Check if Plaid credentials are properly configured
const isPlaidConfigured = process.env.PLAID_CLIENT_ID && 
                         process.env.PLAID_SECRET && 
                         process.env.PLAID_CLIENT_ID !== 'your-plaid-client-id-here' &&
                         process.env.PLAID_SECRET !== 'your-plaid-sandbox-secret-here';

console.log('Plaid Configuration Status:', isPlaidConfigured ? 'CONFIGURED' : 'NOT CONFIGURED');

let plaidClient = null;

if (isPlaidConfigured) {
  // Initialize Plaid client
  const configuration = new Configuration({
    basePath: PlaidEnvironments.sandbox,
    baseOptions: {
      headers: {
        'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
        'PLAID-SECRET': process.env.PLAID_SECRET,
      },
    },
  });

  plaidClient = new PlaidApi(configuration);
  console.log('Plaid client initialized successfully');
} else {
  console.log('Using mock Plaid mode - configure credentials for real integration');
}

// Enhanced Mock Plaid service for testing when credentials are not configured
const mockPlaidService = {
  createLinkToken: () => {
    return {
      data: {
        link_token: 'mock-link-token-' + Date.now(),
        expiration: new Date(Date.now() + 30 * 60 * 1000).toISOString(), // 30 minutes
        request_id: 'mock-request-id'
      }
    };
  },
  
  exchangePublicToken: (publicToken) => {
    return {
      data: {
        access_token: 'mock-access-token-' + Date.now(),
        item_id: 'mock-item-id',
        request_id: 'mock-request-id'
      }
    };
  },
  
  // Enhanced transaction data generator
  generateRealisticTransactions: () => {
    const transactionTemplates = [
      {
        name: 'Tuition Fee Payment',
        amount: 25000,
        category: ['Education', 'Tuition'],
        merchant_name: 'Smart Tuition System',
        type: 'payment'
      },
      {
        name: 'Book Purchase',
        amount: 3500,
        category: ['Education', 'Books'],
        merchant_name: 'University Bookstore',
        type: 'expense'
      },
      {
        name: 'Transportation Fee',
        amount: 1500,
        category: ['Transportation'],
        merchant_name: 'Public Transport',
        type: 'expense'
      },
      {
        name: 'Study Material',
        amount: 2000,
        category: ['Education', 'Supplies'],
        merchant_name: 'Stationery Store',
        type: 'expense'
      },
      {
        name: 'Registration Fee',
        amount: 5000,
        category: ['Education', 'Registration'],
        merchant_name: 'Smart Tuition System',
        type: 'payment'
      },
      {
        name: 'Exam Fee',
        amount: 3000,
        category: ['Education', 'Examination'],
        merchant_name: 'Smart Tuition System',
        type: 'payment'
      },
      {
        name: 'Library Fee',
        amount: 1000,
        category: ['Education', 'Library'],
        merchant_name: 'University Library',
        type: 'expense'
      },
      {
        name: 'Lab Fee',
        amount: 4000,
        category: ['Education', 'Laboratory'],
        merchant_name: 'Science Department',
        type: 'expense'
      }
    ];
    
    // Generate 15-20 realistic transactions
    const transactions = [];
    for (let i = 0; i < 18; i++) {
      const template = transactionTemplates[i % transactionTemplates.length];
      const variation = Math.floor(Math.random() * 1000) - 500; // ±500 variation
      const amount = Math.max(500, template.amount + variation); // Minimum 500
      
      transactions.push({
        transaction_id: `sandbox_tx_${i + 1}`,
        account_id: i % 2 === 0 ? 'sandbox_checking_001' : 'sandbox_savings_001',
        amount: template.type === 'expense' ? -amount : amount, // Negative for expenses
        date: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        name: template.name,
        merchant_name: template.merchant_name,
        category: template.category,
        pending: Math.random() > 0.85, // 15% chance of pending
        account_subtype: i % 2 === 0 ? 'checking' : 'savings'
      });
    }
    
    return transactions;
  },
  
  getTransactions: (accessToken) => {
    return {
      data: {
        transactions: mockPlaidService.generateRealisticTransactions(),
        total_transactions: 18,
        request_id: 'sandbox-request-id'
      }
    };
  },
  
  // Enhanced account data
  getAccounts: () => {
    return {
      data: {
        accounts: [
          {
            account_id: 'sandbox_checking_001',
            name: 'Sandbox Checking Account',
            subtype: 'checking',
            balances: {
              current: 45000,
              available: 45000,
              iso_currency_code: 'LKR'
            },
            mask: '1234'
          },
          {
            account_id: 'sandbox_savings_001',
            name: 'Sandbox Savings Account', 
            subtype: 'savings',
            balances: {
              current: 125000,
              available: 125000,
              iso_currency_code: 'LKR'
            },
            mask: '5678'
          }
        ],
        request_id: 'sandbox-accounts-request-id'
      }
    };
  }
};

// 1. Create a Link Token
router.post('/create-link-token', async (req, res) => {
  console.log('POST /api/bank/create-link-token called');
  
  // Debug: Log environment variables (without exposing secrets)
  console.log('Plaid Configuration:');
  console.log('- Client ID:', process.env.PLAID_CLIENT_ID ? 'SET' : 'NOT SET');
  console.log('- Secret:', process.env.PLAID_SECRET ? 'SET (' + process.env.PLAID_SECRET.length + ' chars)' : 'NOT SET');
  console.log('- Environment:', process.env.PLAID_ENV);
  console.log('- Using Mock Mode:', !isPlaidConfigured);
  
  try {
    if (isPlaidConfigured && plaidClient) {
      // Use real Plaid API
      const request = {
        user: { client_user_id: 'user-id-' + Date.now() },
        client_name: 'Smart Tuition System',
        products: ['transactions'],
        country_codes: ['US'],
        language: 'en',
        account_filters: {
          depository: {
            account_subtypes: ['checking', 'savings']
          }
        }
      };

      console.log('Creating link token with real Plaid API');
      const createTokenResponse = await plaidClient.linkTokenCreate(request);
      console.log('Link token created successfully:', createTokenResponse.data.link_token);
      
      res.json({
        link_token: createTokenResponse.data.link_token,
        expiration: createTokenResponse.data.expiration,
        request_id: createTokenResponse.data.request_id
      });
    } else {
      // Use mock service
      console.log('Using mock Plaid service');
      const response = mockPlaidService.createLinkToken();
      res.json(response.data);
    }
  } catch (err) {
    console.error('Error creating link token:', err);
    console.error('Error details:', {
      message: err.message,
      code: err.code,
      status: err.status,
      response: err.response?.data
    });
    
    // Send more detailed error information
    res.status(500).json({ 
      error: err.message,
      details: process.env.NODE_ENV === 'development' ? {
        code: err.code,
        status: err.status,
        response: err.response?.data
      } : undefined
    });
  }
});

// 2. Exchange Public Token for Access Token
router.post('/exchange-public-token', async (req, res) => {
  const { public_token } = req.body;
  console.log('Exchanging public token:', public_token);
  
  try {
    if (isPlaidConfigured && plaidClient) {
      // Use real Plaid API
      const exchangeResponse = await plaidClient.itemPublicTokenExchange({
        public_token: public_token
      });

      const accessToken = exchangeResponse.data.access_token;
      const itemId = exchangeResponse.data.item_id;

      console.log('Access token received for item:', itemId);

      res.json({
        access_token: accessToken,
        item_id: itemId,
        request_id: exchangeResponse.data.request_id
      });
    } else {
      // Use mock service
      console.log('Using mock exchange service');
      const response = mockPlaidService.exchangePublicToken(public_token);
      res.json(response.data);
    }
  } catch (err) {
    console.error('Error exchanging public token:', err);
    res.status(500).json({ error: err.message });
  }
});

// 3. Fetch Transactions
router.get('/transactions', async (req, res) => {
  try {
    const accessToken = req.query.access_token || 'test-access-token';
    
    // Check if this is a mock/sandbox token
    const isMockToken = accessToken.includes('mock') || accessToken.includes('sandbox') || accessToken.includes('test');
    
    if (isPlaidConfigured && plaidClient && !isMockToken) {
      // Use real Plaid API only for real tokens
      const request = {
        access_token: accessToken,
        start_date: '2024-01-01',
        end_date: new Date().toISOString().split('T')[0],
        options: {
          include_personal_finance_category: true
        }
      };

      const response = await plaidClient.transactionsGet(request);
      
      res.json({
        transactions: response.data.transactions,
        total_transactions: response.data.total_transactions,
        request_id: response.data.request_id
      });
    } else {
      // Use mock service for mock tokens or when Plaid not configured
      console.log('Using mock transactions service for token:', accessToken);
      const response = mockPlaidService.getTransactions(accessToken);
      res.json(response.data);
    }
  } catch (err) {
    console.error('Error fetching transactions:', err);
    res.status(500).json({ error: err.message });
  }
});

// 4. Get Account Balance
router.get('/balance', async (req, res) => {
  try {
    const accessToken = req.query.access_token || 'test-access-token';
    
    // Check if this is a mock/sandbox token
    const isMockToken = accessToken.includes('mock') || accessToken.includes('sandbox') || accessToken.includes('test');
    
    if (isPlaidConfigured && plaidClient && !isMockToken) {
      // Use real Plaid API only for real tokens
      const request = {
        access_token: accessToken
      };

      const response = await plaidClient.accountsBalanceGet(request);
      
      res.json({
        accounts: response.data.accounts,
        request_id: response.data.request_id
      });
    } else {
      // Use mock service for mock tokens or when Plaid not configured
      console.log('Using mock balance service for token:', accessToken);
      const response = mockPlaidService.getAccounts();
      res.json({
        accounts: response.data.accounts,
        request_id: 'sandbox-balance-request-id'
      });
    }
  } catch (err) {
    console.error('Error fetching balance:', err);
    res.status(500).json({ error: err.message });
  }
});

// 5. Get Account Information
router.get('/accounts', async (req, res) => {
  try {
    const accessToken = req.query.access_token || 'test-access-token';
    
    // Check if this is a mock/sandbox token
    const isMockToken = accessToken.includes('mock') || accessToken.includes('sandbox') || accessToken.includes('test');
    
    if (isPlaidConfigured && plaidClient && !isMockToken) {
      // Use real Plaid API only for real tokens
      const request = {
        access_token: accessToken
      };

      const response = await plaidClient.accountsGet(request);
      
      res.json({
        accounts: response.data.accounts,
        request_id: response.data.request_id
      });
    } else {
      // Use mock service for mock tokens or when Plaid not configured
      console.log('Using mock accounts service for token:', accessToken);
      const response = mockPlaidService.getAccounts();
      res.json(response.data);
    }
  } catch (err) {
    console.error('Error fetching accounts:', err);
    res.status(500).json({ error: err.message });
  }
});

// 6. Webhook for real-time transaction updates
router.post('/webhook', async (req, res) => {
  try {
    const { webhook_type, webhook_code, item_id, new_transactions } = req.body;
    
    console.log('Plaid webhook received:', { webhook_type, webhook_code, item_id });
    
    if (webhook_type === 'TRANSACTIONS' && webhook_code === 'DEFAULT_UPDATE') {
      console.log('New transactions detected:', new_transactions);
      
      // In production, you would:
      // 1. Get the access_token for this item_id from your database
      // 2. Fetch the new transactions
      // 3. Update your database
      // 4. Notify the frontend (via WebSocket or polling)
      
      // For now, just log the event
      console.log('Transaction update webhook processed');
    }
    
    res.json({ status: 'ok' });
  } catch (err) {
    console.error('Error processing webhook:', err);
    res.status(500).json({ error: err.message });
  }
});

// 7. Sync transactions (for manual refresh)
router.post('/sync', async (req, res) => {
  try {
    const { access_token } = req.body;
    
    if (!access_token) {
      return res.status(400).json({ error: 'Access token required' });
    }
    
    const request = {
      access_token: access_token,
      start_date: '2024-01-01',
      end_date: new Date().toISOString().split('T')[0],
      options: {
        include_personal_finance_category: true
      }
    };

    const response = await plaidClient.transactionsGet(request);
    
    res.json({
      transactions: response.data.transactions,
      total_transactions: response.data.total_transactions,
      request_id: response.data.request_id
    });
  } catch (err) {
    console.error('Error syncing transactions:', err);
    res.status(500).json({ error: err.message });
  }
});

// Add after other endpoints
router.post('/sandbox-public-token', async (req, res) => {
  try {
    if (isPlaidConfigured && plaidClient) {
      // Use Plaid's sandboxPublicTokenCreate to generate a valid sandbox public_token
      const request = {
        institution_id: 'ins_109508', // First Platypus Bank
        initial_products: ['transactions']
      };
      const response = await plaidClient.sandboxPublicTokenCreate(request);
      res.json({ public_token: response.data.public_token });
    } else {
      res.status(400).json({ error: 'Plaid is not configured for sandbox public token creation.' });
    }
  } catch (err) {
    console.error('Error creating sandbox public token:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get all transactions (for dashboard) - combines sample data and connected account data
router.get('/transactions/all', async (req, res) => {
  try {
    let allTransactions = [];
    
    // Add sample transactions (same as frontend)
    const sampleTransactions = [
      {
        id: 'sample_saving_tx_1',
        date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        description: 'Interest Credit',
        transaction_type: 'payment',
        amount: 2000,
        account_number: '987654321',
        account_id: 'plaid_saving_account',
        source: 'sample',
      },
      {
        id: 'sample_saving_tx_2',
        date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        description: 'ATM Withdrawal',
        transaction_type: 'expense',
        amount: 10000,
        account_number: '987654321',
        account_id: 'plaid_saving_account',
        source: 'sample',
      },
      {
        id: 'sample_saving_tx_3',
        date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        description: 'Deposit',
        transaction_type: 'payment',
        amount: 25000,
        account_number: '987654321',
        account_id: 'plaid_saving_account',
        source: 'sample',
      },
      {
        id: 'sample_saving_tx_4',
        date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        description: 'Online Transfer',
        transaction_type: 'expense',
        amount: 5000,
        account_number: '987654321',
        account_id: 'plaid_saving_account',
        source: 'sample',
      },
      {
        id: 'sample_saving_tx_5',
        date: new Date().toISOString().split('T')[0],
        description: 'Bill Payment',
        transaction_type: 'expense',
        amount: 3000,
        account_number: '987654321',
        account_id: 'plaid_saving_account',
        source: 'sample',
      }
    ];
    
    allTransactions = [...sampleTransactions];
    
    // Check if there's a connected Plaid account and add its transactions
    const accessToken = req.query.access_token || localStorage.getItem('plaid_access_token');
    
    if (accessToken && accessToken !== 'null' && isPlaidConfigured && plaidClient) {
      try {
        const request = {
          access_token: accessToken,
          start_date: '2024-01-01',
          end_date: new Date().toISOString().split('T')[0],
          options: {
            include_personal_finance_category: true
          }
        };

        const response = await plaidClient.transactionsGet(request);
        
        // Transform Plaid transactions to match our format
        const plaidTransactions = response.data.transactions.map(tx => ({
          id: tx.transaction_id,
          date: tx.date,
          description: tx.name,
          transaction_type: tx.amount > 0 ? 'payment' : 'expense',
          amount: Math.abs(tx.amount),
          account_id: tx.account_id,
          source: 'plaid',
          category: tx.category?.[0] || 'Other',
          merchant_name: tx.merchant_name,
          pending: tx.pending
        }));
        
        allTransactions = [...allTransactions, ...plaidTransactions];
      } catch (plaidError) {
        console.log('Plaid transactions not available, using sample data only');
      }
    }
    
    res.json({
      transactions: allTransactions,
      total_transactions: allTransactions.length
    });
  } catch (err) {
    console.error('Error fetching all transactions:', err);
    res.status(500).json({ error: err.message });
  }
});

// Generate fresh demo data endpoint
router.post('/generate-demo-data', async (req, res) => {
  try {
    console.log('Generating fresh demo data...');
    
    // Generate new realistic transactions
    const newTransactions = mockPlaidService.generateRealisticTransactions();
    
    // Update account balances based on transactions
    const accountBalances = {
      'sandbox_checking_001': 45000,
      'sandbox_savings_001': 125000
    };
    
    // Calculate new balances based on transactions
    newTransactions.forEach(tx => {
      if (accountBalances[tx.account_id]) {
        accountBalances[tx.account_id] += tx.amount;
      }
    });
    
    // Update mock accounts with new balances
    const updatedAccounts = mockPlaidService.getAccounts().data.accounts.map(acc => ({
      ...acc,
      balances: {
        ...acc.balances,
        current: Math.max(0, accountBalances[acc.account_id] || acc.balances.current),
        available: Math.max(0, accountBalances[acc.account_id] || acc.balances.available)
      }
    }));
    
    res.json({
      success: true,
      message: 'Demo data generated successfully',
      data: {
        transactions: newTransactions,
        accounts: updatedAccounts,
        total_transactions: newTransactions.length
      }
    });
  } catch (err) {
    console.error('Error generating demo data:', err);
    res.status(500).json({ 
      success: false,
      error: err.message 
    });
  }
});

// Get system mode and status
router.get('/system-status', async (req, res) => {
  try {
    res.json({
      mode: isPlaidConfigured ? 'plaid' : 'sandbox',
      plaid_configured: isPlaidConfigured,
      sandbox_available: true,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Error getting system status:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router; 