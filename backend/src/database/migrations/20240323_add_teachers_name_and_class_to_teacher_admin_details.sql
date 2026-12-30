-- Add teachers_name and class fields to teacher_admin_details table
ALTER TABLE teacher_admin_details 
ADD COLUMN teachers_name TEXT,
ADD COLUMN class VARCHAR(100); 