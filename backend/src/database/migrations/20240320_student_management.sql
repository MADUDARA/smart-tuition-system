-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Drop existing tables and functions
DROP TABLE IF EXISTS students CASCADE;
DROP FUNCTION IF EXISTS generate_student_id() CASCADE;
DROP FUNCTION IF EXISTS generate_user_id() CASCADE;
DROP FUNCTION IF EXISTS update_timestamps() CASCADE;
DROP FUNCTION IF EXISTS handle_user_for_student() CASCADE;
DROP FUNCTION IF EXISTS reset_student_password() CASCADE;
DROP VIEW IF EXISTS student_details_view;

-- Create students table
CREATE TABLE IF NOT EXISTS students (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    country_code VARCHAR(5) DEFAULT '+94',
    street VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    district VARCHAR(100) NOT NULL,
    country VARCHAR(100) NOT NULL DEFAULT 'Sri Lanka',
    birthday DATE NOT NULL,
    shy_attempt VARCHAR(20) CHECK (shy_attempt IN ('First Shy', 'Second Shy', 'Third Shy')) NOT NULL,
    school_name VARCHAR(255) NOT NULL,
    al_exam_year INTEGER NOT NULL CHECK (al_exam_year >= 2000 AND al_exam_year <= EXTRACT(YEAR FROM CURRENT_DATE)),
    subjects VARCHAR(255) NOT NULL,
    parent_name VARCHAR(100) NOT NULL,
    parent_phone VARCHAR(20) NOT NULL,
    parent_email VARCHAR(100) NOT NULL,
    profile_picture VARCHAR(255),
    id_card_path VARCHAR(255),
    class_id VARCHAR(50),
    role VARCHAR(20) DEFAULT 'student',
    status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create function to generate student ID
CREATE OR REPLACE FUNCTION generate_student_id()
RETURNS VARCHAR AS $$
DECLARE
    new_id VARCHAR;
    counter INTEGER;
BEGIN
    -- Get the latest counter
    SELECT COALESCE(MAX(CAST(SUBSTRING(id FROM 4) AS INTEGER)), 0) + 1
    INTO counter
    FROM students;

    -- Generate new ID (STU + 6 digits)
    new_id := 'STU' || LPAD(counter::TEXT, 6, '0');
    RETURN new_id;
END;
$$ LANGUAGE plpgsql;

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION update_timestamps()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updating timestamps
CREATE TRIGGER update_student_timestamps
    BEFORE UPDATE ON students
    FOR EACH ROW
    EXECUTE FUNCTION update_timestamps();

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_students_email ON students(email);
CREATE INDEX IF NOT EXISTS idx_students_phone ON students(phone);
CREATE INDEX IF NOT EXISTS idx_students_parent_email ON students(parent_email);
CREATE INDEX IF NOT EXISTS idx_students_class_id ON students(class_id);

-- Example usage:

-- 1. Insert new student
/*
INSERT INTO students (
    id,
    name,
    email,
    phone,
    street,
    city,
    district,
    country,
    birthday,
    shy_attempt,
    school_name,
    al_exam_year,
    subjects,
    parent_name,
    parent_phone,
    parent_email
) VALUES (
    generate_student_id(),
    'Student Name',
    'student@example.com',
    '+94771234567',
    '123 Main St',
    'Colombo',
    'Colombo',
    'Sri Lanka',
    '2000-01-01',
    'First Shy',
    'School Name',
    2024,
    'Mathematics,Physics',
    'Parent Name',
    '+94771234568',
    'parent@example.com'
);
*/

-- 2. Update student
/*
UPDATE students
SET 
    name = 'Updated Name',
    phone = '+94771234569',
    street = '456 New St',
    city = 'Kandy',
    district = 'Kandy',
    subjects = 'Mathematics,Physics,Chemistry'
WHERE email = 'student@example.com';
*/

-- 3. Reset student password
/*
SELECT reset_student_password('student@example.com');
*/

-- 4. View student details
/*
SELECT * FROM student_details_view WHERE email = 'student@example.com';
*/ 