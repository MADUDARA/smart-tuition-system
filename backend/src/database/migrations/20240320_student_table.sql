-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Create students table
CREATE TABLE IF NOT EXISTS students (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL,
    student_id VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(20) NOT NULL,
    street VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    district VARCHAR(100) NOT NULL,
    country VARCHAR(100) NOT NULL DEFAULT 'Sri Lanka',
    birthday DATE NOT NULL,
    shy_attempt VARCHAR(20) CHECK (shy_attempt IN ('First Shy', 'Second Shy', 'Third Shy')) NOT NULL,
    school_name VARCHAR(255) NOT NULL,
    al_exam_year INTEGER NOT NULL CHECK (al_exam_year >= 2000 AND al_exam_year <= EXTRACT(YEAR FROM CURRENT_DATE)),
    subjects VARCHAR(255) NOT NULL,
    teacher_name VARCHAR(100),
    parent_name VARCHAR(100) NOT NULL,
    parent_phone VARCHAR(20) NOT NULL,
    parent_email VARCHAR(100) NOT NULL,
    id_card_path VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (email) REFERENCES users(email) ON DELETE CASCADE
);

-- Create function to generate student ID
CREATE OR REPLACE FUNCTION generate_student_id()
RETURNS VARCHAR AS $$
DECLARE
    new_id VARCHAR;
    counter INTEGER;
BEGIN
    -- Get the latest counter
    SELECT COALESCE(MAX(CAST(SUBSTRING(student_id FROM 4) AS INTEGER)), 0) + 1
    INTO counter
    FROM students;

    -- Generate new ID (STU + 6 digits)
    new_id := 'STU' || LPAD(counter::TEXT, 6, '0');
    RETURN new_id;
END;
$$ LANGUAGE plpgsql;

-- Create function to generate user ID
CREATE OR REPLACE FUNCTION generate_user_id()
RETURNS VARCHAR AS $$
DECLARE
    new_id VARCHAR;
    counter INTEGER;
BEGIN
    -- Get the latest counter
    SELECT COALESCE(MAX(CAST(SUBSTRING(id FROM 4) AS INTEGER)), 0) + 1
    INTO counter
    FROM users
    WHERE id LIKE 'STU%';

    -- Generate new ID (STU + 6 digits)
    new_id := 'STU' || LPAD(counter::TEXT, 6, '0');
    RETURN new_id;
END;
$$ LANGUAGE plpgsql; 