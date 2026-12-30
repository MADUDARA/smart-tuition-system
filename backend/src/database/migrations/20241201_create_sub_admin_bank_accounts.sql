-- Create sub_admin_bank_accounts table
CREATE TABLE IF NOT EXISTS sub_admin_bank_accounts (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL,
    bank_name VARCHAR(100) NOT NULL,
    account_number VARCHAR(50) NOT NULL UNIQUE,
    account_type ENUM('checking', 'savings', 'business') NOT NULL DEFAULT 'checking',
    branch VARCHAR(100) NOT NULL,
    account_holder_name VARCHAR(100) NOT NULL,
    nic VARCHAR(20) NOT NULL,
    email VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    balance DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    currency VARCHAR(3) NOT NULL DEFAULT 'LKR',
    status ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verification_date TIMESTAMP NULL,
    plaid_access_token TEXT NULL,
    plaid_account_id VARCHAR(100) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_sub_admin_bank_accounts_user_id ON sub_admin_bank_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_sub_admin_bank_accounts_account_number ON sub_admin_bank_accounts(account_number);
CREATE INDEX IF NOT EXISTS idx_sub_admin_bank_accounts_status ON sub_admin_bank_accounts(status);
CREATE INDEX IF NOT EXISTS idx_sub_admin_bank_accounts_verified ON sub_admin_bank_accounts(is_verified);

-- Create trigger to update timestamp
CREATE TRIGGER update_sub_admin_bank_accounts_timestamp
    BEFORE UPDATE ON sub_admin_bank_accounts
    FOR EACH ROW
    EXECUTE FUNCTION update_timestamp();

-- Add comment to document the table
COMMENT ON TABLE sub_admin_bank_accounts IS 'Bank account information for sub-administrators';
COMMENT ON COLUMN sub_admin_bank_accounts.plaid_access_token IS 'Plaid access token for bank integration';
COMMENT ON COLUMN sub_admin_bank_accounts.plaid_account_id IS 'Plaid account ID for bank integration'; 