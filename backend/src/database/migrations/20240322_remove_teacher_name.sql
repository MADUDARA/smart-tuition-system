-- Remove teacher_name field from students table
ALTER TABLE students DROP COLUMN IF EXISTS teacher_name;

-- Drop the index for teacher_name
DROP INDEX IF EXISTS idx_students_teacher_name; 