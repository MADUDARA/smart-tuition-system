-- Drop existing triggers and functions
DROP TRIGGER IF EXISTS handle_user_for_student ON students;
DROP TRIGGER IF EXISTS update_student_timestamps ON students;
DROP FUNCTION IF EXISTS handle_user_for_student();
DROP FUNCTION IF EXISTS update_timestamps();
DROP FUNCTION IF EXISTS generate_student_id();
DROP FUNCTION IF EXISTS generate_user_id();

-- Drop existing table
DROP TABLE IF EXISTS students CASCADE;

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
BEGIN
    -- For new student
    IF TG_OP = 'INSERT' THEN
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

-- Create students table
CREATE TABLE IF NOT EXISTS students (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL,
    student_id VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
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
    teacher_name VARCHAR(100),
    parent_name VARCHAR(100) NOT NULL,
    parent_phone VARCHAR(20) NOT NULL,
    parent_email VARCHAR(100) NOT NULL,
    id_card_path VARCHAR(255),
    class_id VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (email) REFERENCES users(email) ON DELETE CASCADE
);

-- Create triggers
CREATE TRIGGER update_student_timestamps
    BEFORE UPDATE ON students
    FOR EACH ROW
    EXECUTE FUNCTION update_timestamps();

CREATE TRIGGER handle_user_for_student
    BEFORE INSERT ON students
    FOR EACH ROW
    EXECUTE FUNCTION handle_user_for_student();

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
    u.created_at as user_created_at,
    u.updated_at as user_updated_at
FROM students s
JOIN users u ON s.user_id = u.id; 