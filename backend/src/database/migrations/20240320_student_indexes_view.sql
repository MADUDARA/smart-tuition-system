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
    u.updated_at as user_updated_at,
    SUBSTRING(s.student_id FROM 1 FOR 8) as initial_password
FROM students s
JOIN users u ON s.user_id = u.id; 