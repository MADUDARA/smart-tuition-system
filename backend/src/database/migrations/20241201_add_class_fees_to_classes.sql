-- Add class_fees field to classes table
ALTER TABLE classes ADD COLUMN class_fees DECIMAL(10,2) DEFAULT 0.00;

-- Add constraint to ensure fees are non-negative
ALTER TABLE classes ADD CONSTRAINT check_class_fees CHECK (class_fees >= 0);

-- Update existing records to have default fees if needed
UPDATE classes SET class_fees = 0.00 WHERE class_fees IS NULL;

-- Make the column NOT NULL after setting default values
ALTER TABLE classes ALTER COLUMN class_fees SET NOT NULL;

-- Create index for better query performance on fees
CREATE INDEX idx_classes_fees ON classes(class_fees);

-- Display success message
SELECT 'Class fees field added successfully!' as status; 