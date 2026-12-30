-- Drop existing triggers and functions
DROP TRIGGER IF EXISTS create_user_after_student_insert ON students;
DROP TRIGGER IF EXISTS update_student_updated_at ON students;
DROP FUNCTION IF EXISTS create_user_for_student();
DROP FUNCTION IF EXISTS update_updated_at_column();

-- Drop existing table
DROP TABLE IF EXISTS students CASCADE;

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

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION update_timestamps()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create function to handle user creation/update
CREATE OR REPLACE FUNCTION handle_user_for_student()
RETURNS TRIGGER AS $$
DECLARE
    hashed_password VARCHAR;
    new_user_id VARCHAR;
    existing_user RECORD;
BEGIN
    -- Check if this is an update
    IF TG_OP = 'UPDATE' THEN
        -- Update existing user
        UPDATE users SET
            name = NEW.name,
            email = NEW.email,
            phone = NEW.phone,
            street = NEW.street,
            city = NEW.city,
            district = NEW.district,
            country = NEW.country,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = NEW.user_id;
        
        RETURN NEW;
    END IF;

    -- For new student
    -- Generate user ID
    new_user_id := generate_user_id();
    
    -- Generate a temporary password (first 8 characters of student_id)
    hashed_password := crypt(SUBSTRING(NEW.student_id FROM 1 FOR 8), gen_salt('bf'));
    
    -- Insert into users table
    INSERT INTO users (
        id,
        name,
        email,
        password,
        role,
        phone,
        street,
        city,
        district,
        country
    ) VALUES (
        new_user_id,
        NEW.name,
        NEW.email,
        hashed_password,
        'student',
        NEW.phone,
        NEW.street,
        NEW.city,
        NEW.district,
        NEW.country
    );

    -- Update the user_id in the students table
    NEW.user_id := new_user_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers
CREATE TRIGGER update_student_timestamps
    BEFORE UPDATE ON students
    FOR EACH ROW
    EXECUTE FUNCTION update_timestamps();

CREATE TRIGGER handle_user_for_student
    BEFORE INSERT OR UPDATE ON students
    FOR EACH ROW
    EXECUTE FUNCTION handle_user_for_student();

-- Create function to reset student password
CREATE OR REPLACE FUNCTION reset_student_password(student_email VARCHAR)
RETURNS VARCHAR AS $$
DECLARE
    student_record RECORD;
    new_password VARCHAR;
    hashed_password VARCHAR;
BEGIN
    -- Get student record
    SELECT * INTO student_record
    FROM students
    WHERE email = student_email;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Student not found';
    END IF;

    -- Generate new password (first 8 characters of student_id)
    new_password := SUBSTRING(student_record.student_id FROM 1 FOR 8);
    hashed_password := crypt(new_password, gen_salt('bf'));

    -- Update password in users table
    UPDATE users
    SET password = hashed_password,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = student_record.user_id;

    RETURN new_password;
END;
$$ LANGUAGE plpgsql;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_students_user_id ON students(user_id);
CREATE INDEX IF NOT EXISTS idx_students_student_id ON students(student_id);
CREATE INDEX IF NOT EXISTS idx_students_email ON students(email);
CREATE INDEX IF NOT EXISTS idx_students_teacher_name ON students(teacher_name);
CREATE INDEX IF NOT EXISTS idx_students_parent_email ON students(parent_email);

-- Create view for student details with login info
CREATE OR REPLACE VIEW student_details_view AS
SELECT 
    s.*,
    u.profile_image_path,
    u.created_at as user_created_at,
    u.updated_at as user_updated_at,
    SUBSTRING(s.student_id FROM 1 FOR 8) as initial_password
FROM students s
JOIN users u ON s.user_id = u.id; 