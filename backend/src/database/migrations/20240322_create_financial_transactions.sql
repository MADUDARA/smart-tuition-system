-- Create financial_transactions table
CREATE TABLE IF NOT EXISTS financial_transactions (
    id SERIAL PRIMARY KEY,
    transaction_id VARCHAR(50) NOT NULL UNIQUE,
    date DATE NOT NULL,
    description TEXT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('income', 'expense')),
    category VARCHAR(50) NOT NULL,
    created_by VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
);

-- Create function to generate transaction ID
CREATE OR REPLACE FUNCTION generate_transaction_id()
RETURNS VARCHAR AS $$
DECLARE
    new_id VARCHAR;
    counter INTEGER;
BEGIN
    -- Get the latest counter
    SELECT COALESCE(MAX(CAST(SUBSTRING(transaction_id FROM 4) AS INTEGER)), 0) + 1
    INTO counter
    FROM financial_transactions;

    -- Generate new ID (TRX + 6 digits)
    new_id := 'TRX' || LPAD(counter::TEXT, 6, '0');
    RETURN new_id;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically generate transaction_id
CREATE OR REPLACE FUNCTION set_transaction_id()
RETURNS TRIGGER AS $$
BEGIN
    NEW.transaction_id := generate_transaction_id();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER before_transaction_insert
    BEFORE INSERT ON financial_transactions
    FOR EACH ROW
    EXECUTE FUNCTION set_transaction_id();

-- Create trigger to update timestamp
CREATE TRIGGER update_transaction_timestamp
    BEFORE UPDATE ON financial_transactions
    FOR EACH ROW
    EXECUTE FUNCTION update_timestamp();

-- Create indexes for better performance
CREATE INDEX idx_transactions_date ON financial_transactions(date);
CREATE INDEX idx_transactions_type ON financial_transactions(type);
CREATE INDEX idx_transactions_category ON financial_transactions(category);
CREATE INDEX idx_transactions_created_by ON financial_transactions(created_by); 