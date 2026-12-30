-- Create physical_class_qr_codes table
CREATE TABLE IF NOT EXISTS physical_class_qr_codes (
    id SERIAL PRIMARY KEY,
    student_id VARCHAR(255) NOT NULL REFERENCES users(id),
    class_id VARCHAR(255) NOT NULL REFERENCES classes(class_id),
    payment_intent_id VARCHAR(255) NOT NULL REFERENCES payment_intents(stripe_payment_intent_id),
    qr_data TEXT NOT NULL,
    qr_hash VARCHAR(255) NOT NULL UNIQUE,
    month_start DATE NOT NULL,
    month_end DATE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    is_used BOOLEAN DEFAULT FALSE,
    used_at TIMESTAMP,
    used_by VARCHAR(255) REFERENCES users(id),
    attendance_marked BOOLEAN DEFAULT FALSE,
    attendance_id INTEGER REFERENCES attendance(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_physical_class_qr_student_id ON physical_class_qr_codes(student_id);
CREATE INDEX IF NOT EXISTS idx_physical_class_qr_class_id ON physical_class_qr_codes(class_id);
CREATE INDEX IF NOT EXISTS idx_physical_class_qr_payment_intent_id ON physical_class_qr_codes(payment_intent_id);
CREATE INDEX IF NOT EXISTS idx_physical_class_qr_hash ON physical_class_qr_codes(qr_hash);
CREATE INDEX IF NOT EXISTS idx_physical_class_qr_month_start ON physical_class_qr_codes(month_start);
CREATE INDEX IF NOT EXISTS idx_physical_class_qr_month_end ON physical_class_qr_codes(month_end);
CREATE INDEX IF NOT EXISTS idx_physical_class_qr_is_active ON physical_class_qr_codes(is_active);
CREATE INDEX IF NOT EXISTS idx_physical_class_qr_is_used ON physical_class_qr_codes(is_used);
CREATE INDEX IF NOT EXISTS idx_physical_class_qr_attendance_marked ON physical_class_qr_codes(attendance_marked);

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_physical_class_qr_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_physical_class_qr_updated_at
    BEFORE UPDATE ON physical_class_qr_codes
    FOR EACH ROW
    EXECUTE FUNCTION update_physical_class_qr_updated_at();

-- Add comments for documentation
COMMENT ON TABLE physical_class_qr_codes IS 'QR codes for physical class access after payment approval';
COMMENT ON COLUMN physical_class_qr_codes.student_id IS 'Student who owns this QR code';
COMMENT ON COLUMN physical_class_qr_codes.class_id IS 'Class this QR code is for';
COMMENT ON COLUMN physical_class_qr_codes.payment_intent_id IS 'Payment intent that generated this QR code';
COMMENT ON COLUMN physical_class_qr_codes.qr_data IS 'JSON data encoded in the QR code';
COMMENT ON COLUMN physical_class_qr_codes.qr_hash IS 'Unique hash identifier for the QR code';
COMMENT ON COLUMN physical_class_qr_codes.month_start IS 'Start date of the month this QR code is valid for';
COMMENT ON COLUMN physical_class_qr_codes.month_end IS 'End date of the month this QR code is valid for';
COMMENT ON COLUMN physical_class_qr_codes.is_active IS 'Whether this QR code is currently active';
COMMENT ON COLUMN physical_class_qr_codes.is_used IS 'Whether this QR code has been scanned/used';
COMMENT ON COLUMN physical_class_qr_codes.used_at IS 'When this QR code was scanned/used';
COMMENT ON COLUMN physical_class_qr_codes.used_by IS 'Teacher admin who scanned this QR code';
COMMENT ON COLUMN physical_class_qr_codes.attendance_marked IS 'Whether attendance was marked when QR was scanned';
COMMENT ON COLUMN physical_class_qr_codes.attendance_id IS 'Attendance record created when QR was scanned'; 