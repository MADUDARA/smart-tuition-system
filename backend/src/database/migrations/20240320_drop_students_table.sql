-- Drop existing triggers and functions with CASCADE
DROP TRIGGER IF EXISTS create_user_after_student_insert ON students;
DROP TRIGGER IF EXISTS update_student_updated_at ON students;
DROP TRIGGER IF EXISTS handle_user_for_student ON students;
DROP TRIGGER IF EXISTS update_student_timestamps ON students;

-- Drop functions with CASCADE to handle dependencies
DROP FUNCTION IF EXISTS create_user_for_student() CASCADE;
DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;
DROP FUNCTION IF EXISTS generate_student_id() CASCADE;
DROP FUNCTION IF EXISTS generate_user_id() CASCADE;
DROP FUNCTION IF EXISTS update_timestamps() CASCADE;
DROP FUNCTION IF EXISTS handle_user_for_student() CASCADE;
DROP FUNCTION IF EXISTS reset_student_password() CASCADE;

-- Drop view
DROP VIEW IF EXISTS student_details_view;

-- Drop indexes
DROP INDEX IF EXISTS idx_students_user_id;
DROP INDEX IF EXISTS idx_students_student_id;
DROP INDEX IF EXISTS idx_students_email;
DROP INDEX IF EXISTS idx_students_teacher_name;
DROP INDEX IF EXISTS idx_students_parent_email;

-- Drop existing table
DROP TABLE IF EXISTS students CASCADE; 