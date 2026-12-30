-- Create qr_codes table for storing generated QR codes
CREATE TABLE IF NOT EXISTS qr_codes (
    id SERIAL PRIMARY KEY,
    student_id VARCHAR(255) NOT NULL,
    class_id VARCHAR(255) NOT NULL,
    payment_request_id INTEGER NOT NULL,
    qr_data TEXT NOT NULL, -- Encrypted QR data containing student info, class, month
    qr_hash VARCHAR(255) UNIQUE NOT NULL, -- Unique hash for QR validation
    expires_at TIMESTAMP NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    used_at TIMESTAMP,
    used_by VARCHAR(255), -- Teacher admin who scanned the QR
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
    FOREIGN KEY (payment_request_id) REFERENCES payment_requests(id) ON DELETE CASCADE,
    FOREIGN KEY (used_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Create indexes for better performance
CREATE INDEX idx_qr_codes_student_id ON qr_codes(student_id);
CREATE INDEX idx_qr_codes_class_id ON qr_codes(class_id);
CREATE INDEX idx_qr_codes_payment_request_id ON qr_codes(payment_request_id);
CREATE INDEX idx_qr_codes_qr_hash ON qr_codes(qr_hash);
CREATE INDEX idx_qr_codes_expires_at ON qr_codes(expires_at);
CREATE INDEX idx_qr_codes_is_used ON qr_codes(is_used);

-- Create function to generate unique QR hash
CREATE OR REPLACE FUNCTION generate_qr_hash()
RETURNS VARCHAR AS $$
DECLARE
    new_hash VARCHAR;
    counter INTEGER;
BEGIN
    -- Get the latest counter
    SELECT COALESCE(MAX(CAST(SUBSTRING(qr_hash FROM 4) AS INTEGER)), 0) + 1
    INTO counter
    FROM qr_codes;

    -- Generate new hash (QR_ + 8 digits)
    new_hash := 'QR_' || LPAD(counter::TEXT, 8, '0');
    RETURN new_hash;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically generate qr_hash
CREATE OR REPLACE FUNCTION set_qr_hash()
RETURNS TRIGGER AS $$
BEGIN
    NEW.qr_hash := generate_qr_hash();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER before_qr_code_insert
    BEFORE INSERT ON qr_codes
    FOR EACH ROW
    EXECUTE FUNCTION set_qr_hash(); 