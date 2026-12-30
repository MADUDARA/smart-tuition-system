-- Drop existing constraints and indexes
ALTER TABLE classes DROP CONSTRAINT IF EXISTS valid_status;
ALTER TABLE classes DROP CONSTRAINT IF EXISTS valid_al_year;
DROP INDEX IF EXISTS idx_classes_class_id;
DROP INDEX IF EXISTS idx_classes_teacher_name;
DROP INDEX IF EXISTS idx_classes_subject;
DROP INDEX IF EXISTS idx_classes_al_year;
DROP INDEX IF EXISTS idx_classes_status;

-- Drop the name column
ALTER TABLE classes DROP COLUMN IF EXISTS name;

-- Create a temporary table to store the converted schedule data
CREATE TEMP TABLE temp_schedule AS
SELECT 
    id,
    jsonb_agg(
        jsonb_build_object(
            'day', day,
            'startTime', startTime,
            'endTime', endTime
        )
    ) as new_schedule
FROM (
    SELECT 
        id,
        unnest(string_to_array(schedule->>'days', ',')) as day,
        schedule->>'startTime' as startTime,
        schedule->>'endTime' as endTime
    FROM classes
    WHERE schedule->>'days' IS NOT NULL
) as schedule_data
GROUP BY id;

-- Modify the schedule column to use the new structure
ALTER TABLE classes 
    ALTER COLUMN schedule SET DEFAULT '{"slots": []}',
    ALTER COLUMN schedule SET NOT NULL;

-- Update the schedule data using the temporary table
UPDATE classes c
SET schedule = jsonb_build_object('slots', COALESCE(t.new_schedule, '[]'::jsonb))
FROM temp_schedule t
WHERE c.id = t.id;

-- Update any remaining rows that weren't in the temp table
UPDATE classes
SET schedule = '{"slots": []}'::jsonb
WHERE schedule->>'slots' IS NULL;

-- Add new constraints
ALTER TABLE classes
    ADD CONSTRAINT valid_status CHECK (status IN ('active', 'inactive')),
    ADD CONSTRAINT valid_al_year CHECK (al_year >= 2024);

-- Recreate indexes
CREATE INDEX idx_classes_class_id ON classes(class_id);
CREATE INDEX idx_classes_teacher_name ON classes(teacher_name);
CREATE INDEX idx_classes_subject ON classes(subject);
CREATE INDEX idx_classes_al_year ON classes(al_year);
CREATE INDEX idx_classes_status ON classes(status);

-- Drop the temporary table
DROP TABLE temp_schedule; 