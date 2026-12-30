-- Add new fields to financial_transactions table for student payments
ALTER TABLE financial_transactions 
ADD COLUMN IF NOT EXISTS source VARCHAR(50),
ADD COLUMN IF NOT EXISTS account_id INTEGER,
ADD COLUMN IF NOT EXISTS account_number VARCHAR(50),
ADD COLUMN IF NOT EXISTS student_id VARCHAR(255),
ADD COLUMN IF NOT EXISTS class_id INTEGER,
ADD COLUMN IF NOT EXISTS transaction_id VARCHAR(50) UNIQUE,
ADD COLUMN IF NOT EXISTS date DATE;

-- Add comments to columns
COMMENT ON COLUMN financial_transactions.source IS 'Source of transaction: student_payment, student_refund, manual, etc.';
COMMENT ON COLUMN financial_transactions.account_id IS 'Organization bank account ID';
COMMENT ON COLUMN financial_transactions.account_number IS 'Organization bank account number';
COMMENT ON COLUMN financial_transactions.student_id IS 'Student ID for student payments';
COMMENT ON COLUMN financial_transactions.class_id IS 'Class ID for student payments';
COMMENT ON COLUMN financial_transactions.transaction_id IS 'Unique transaction identifier';
COMMENT ON COLUMN financial_transactions.date IS 'Transaction date';

-- Add foreign key constraints
ALTER TABLE financial_transactions 
ADD CONSTRAINT fk_financial_transactions_student 
FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE financial_transactions 
ADD CONSTRAINT fk_financial_transactions_class 
FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE SET NULL;

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_financial_transactions_source ON financial_transactions(source);
CREATE INDEX IF NOT EXISTS idx_financial_transactions_student_id ON financial_transactions(student_id);
CREATE INDEX IF NOT EXISTS idx_financial_transactions_class_id ON financial_transactions(class_id);
CREATE INDEX IF NOT EXISTS idx_financial_transactions_transaction_id ON financial_transactions(transaction_id);
CREATE INDEX IF NOT EXISTS idx_financial_transactions_date ON financial_transactions(date); 