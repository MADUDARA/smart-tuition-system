-- Add teacher admin fields to classes table
ALTER TABLE classes 
ADD COLUMN teacher_admin_id VARCHAR(255),
ADD COLUMN teacher_admin_name VARCHAR(255);

-- Add foreign key constraint for teacher_admin_id
ALTER TABLE classes 
ADD CONSTRAINT fk_classes_teacher_admin 
FOREIGN KEY (teacher_admin_id) REFERENCES users(id) ON DELETE SET NULL; 