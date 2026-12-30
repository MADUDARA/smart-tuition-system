-- Drop existing triggers and functions
DROP TRIGGER IF EXISTS handle_user_for_student ON students;
DROP TRIGGER IF EXISTS update_student_timestamps ON students;
DROP FUNCTION IF EXISTS handle_user_for_student();
DROP FUNCTION IF EXISTS update_timestamps();
DROP FUNCTION IF EXISTS generate_student_id();
DROP FUNCTION IF EXISTS generate_user_id();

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
    new_student_id VARCHAR;
BEGIN
    -- For new student
    IF TG_OP = 'INSERT' THEN
        -- Generate student ID first
        new_student_id := generate_student_id();
        NEW.student_id := new_student_id;
        
        -- Generate user ID
        new_user_id := generate_user_id();
        
        -- Hash the password
        hashed_password := crypt(NEW.password, gen_salt('bf'));
        
        -- Insert into users table
        INSERT INTO users (
            id,
            name,
            email,
            password,
            role,
            phone,
            country_code,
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
            NEW.country_code,
            NEW.street,
            NEW.city,
            NEW.district,
            NEW.country
        );

        -- Update the user_id in the students table
        NEW.user_id := new_user_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers
CREATE TRIGGER update_student_timestamps
    BEFORE UPDATE ON students
    FOR EACH ROW
    EXECUTE FUNCTION update_timestamps();

CREATE TRIGGER handle_user_for_student
    BEFORE INSERT ON students
    FOR EACH ROW
    EXECUTE FUNCTION handle_user_for_student();

-- Enable the pgcrypto extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pgcrypto; 