-- Add status field to teacher_admin_details table
ALTER TABLE teacher_admin_details 
ADD COLUMN status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'rejected')); 