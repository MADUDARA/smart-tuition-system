-- Fix data types in financial_transactions table
-- Change student_id and class_id from INTEGER to VARCHAR to match actual database schema

-- First, drop any existing foreign key constraints
ALTER TABLE financial_transactions 
DROP CONSTRAINT IF EXISTS fk_financial_transactions_student;

ALTER TABLE financial_transactions 
DROP CONSTRAINT IF EXISTS fk_financial_transactions_class;

-- Change column data types
ALTER TABLE financial_transactions 
ALTER COLUMN student_id TYPE VARCHAR(255);

ALTER TABLE financial_transactions 
ALTER COLUMN class_id TYPE VARCHAR(255);

-- Re-add foreign key constraints with correct data types
ALTER TABLE financial_transactions 
ADD CONSTRAINT fk_financial_transactions_student 
FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE financial_transactions 
ADD CONSTRAINT fk_financial_transactions_class 
FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE SET NULL; 