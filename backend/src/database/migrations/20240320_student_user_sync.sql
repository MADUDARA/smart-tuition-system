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
        role
    ) VALUES (
        new_user_id,
        NEW.name,
        NEW.email,
        hashed_password,
        'student'
    );

    -- Update the user_id in the students table
    NEW.user_id := new_user_id;
    RETURN NEW;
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

-- Create triggers
CREATE TRIGGER update_student_timestamps
    BEFORE UPDATE ON students
    FOR EACH ROW
    EXECUTE FUNCTION update_timestamps();

CREATE TRIGGER handle_user_for_student
    BEFORE INSERT OR UPDATE ON students
    FOR EACH ROW
    EXECUTE FUNCTION handle_user_for_student(); 