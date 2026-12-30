-- Add profile_picture field to sub_admin_details table
-- This migration adds support for profile pictures in addition to ID cards

-- Add the profile_picture column
ALTER TABLE sub_admin_details 
ADD COLUMN profile_picture_path VARCHAR(255);

-- Add a comment to document the purpose of this field
COMMENT ON COLUMN sub_admin_details.profile_picture_path IS 'Path to the profile picture image file';

-- Create an index for better query performance
CREATE INDEX IF NOT EXISTS idx_sub_admin_details_profile_picture 
ON sub_admin_details(profile_picture_path);

-- Update the view to include the new field
DROP VIEW IF EXISTS sub_admin_view;

CREATE OR REPLACE VIEW sub_admin_view AS
SELECT 
    u.id,
    u.name,
    u.email,
    u.role,
    u.status,
    u.created_at,
    u.updated_at,
    u.phone,
    sd.address,
    sd.id_card_path,
    sd.profile_picture_path
FROM users u
LEFT JOIN sub_admin_details sd ON u.id = sd.user_id
WHERE u.role = 'subAdmin'; 