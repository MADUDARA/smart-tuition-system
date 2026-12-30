-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create classes table
CREATE TABLE classes (
    id SERIAL PRIMARY KEY,                    -- Auto-incrementing primary key
    class_id VARCHAR(50) UNIQUE NOT NULL,     -- Unique class identifier
    al_year INTEGER NOT NULL,                 -- A/L Year
    subject VARCHAR(100) NOT NULL,            -- Subject name
    teacher_name VARCHAR(100) NOT NULL,       -- Teacher's name
    schedule JSONB NOT NULL DEFAULT '{"slots": []}', -- Schedule in JSON format with slots array
    cover_image VARCHAR(255),                 -- Cover image URL
    status VARCHAR(20) NOT NULL DEFAULT 'active', -- Class status
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,  -- Creation timestamp
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP   -- Last update timestamp
);

-- Add constraints
ALTER TABLE classes
    ADD CONSTRAINT valid_status CHECK (status IN ('active', 'inactive')),
    ADD CONSTRAINT valid_al_year CHECK (al_year >= 2024);

-- Create indexes for better query performance
CREATE INDEX idx_classes_class_id ON classes(class_id);
CREATE INDEX idx_classes_teacher_name ON classes(teacher_name);
CREATE INDEX idx_classes_subject ON classes(subject);
CREATE INDEX idx_classes_al_year ON classes(al_year);
CREATE INDEX idx_classes_status ON classes(status);

-- Create trigger function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_classes_updated_at
    BEFORE UPDATE ON classes
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column(); 