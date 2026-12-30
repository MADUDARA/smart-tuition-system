-- Add student_rank and total_students columns to mcq_test_results table
-- Migration: 20250720_add_ranking_columns_to_mcq_test_results.sql

-- Check if table exists and add columns if they don't exist
DO $$
BEGIN
    -- Add student_rank column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'mcq_test_results' 
        AND column_name = 'student_rank'
    ) THEN
        ALTER TABLE mcq_test_results ADD COLUMN student_rank INTEGER;
        COMMENT ON COLUMN mcq_test_results.student_rank IS 'Student rank in this test';
    END IF;

    -- Add total_students column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'mcq_test_results' 
        AND column_name = 'total_students'
    ) THEN
        ALTER TABLE mcq_test_results ADD COLUMN total_students INTEGER;
        COMMENT ON COLUMN mcq_test_results.total_students IS 'Total number of students who took this test';
    END IF;

    -- Add unit_results column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'mcq_test_results' 
        AND column_name = 'unit_results'
    ) THEN
        ALTER TABLE mcq_test_results ADD COLUMN unit_results JSONB;
        COMMENT ON COLUMN mcq_test_results.unit_results IS 'Detailed results by unit';
    END IF;

    -- Add weak_areas column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'mcq_test_results' 
        AND column_name = 'weak_areas'
    ) THEN
        ALTER TABLE mcq_test_results ADD COLUMN weak_areas JSONB;
        COMMENT ON COLUMN mcq_test_results.weak_areas IS 'Areas that need improvement';
    END IF;

    -- Add recommendations column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'mcq_test_results' 
        AND column_name = 'recommendations'
    ) THEN
        ALTER TABLE mcq_test_results ADD COLUMN recommendations JSONB;
        COMMENT ON COLUMN mcq_test_results.recommendations IS 'Study recommendations';
    END IF;
END $$; 