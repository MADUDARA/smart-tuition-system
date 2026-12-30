-- Create class materials table for storing educational materials
CREATE TABLE IF NOT EXISTS class_materials (
    id SERIAL PRIMARY KEY,
    class_id VARCHAR(255) NOT NULL,
    teacher_admin_id VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    material_type VARCHAR(50) NOT NULL CHECK (material_type IN ('quiz', 'paper', 'notes', 'video', 'assignment', 'other')),
    file_path VARCHAR(500),
    file_name VARCHAR(255),
    file_size BIGINT,
    file_type VARCHAR(100),
    download_count INTEGER DEFAULT 0,
    is_public BOOLEAN DEFAULT true,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'archived')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(class_id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_admin_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create indexes for better performance
CREATE INDEX idx_class_materials_class_id ON class_materials(class_id);
CREATE INDEX idx_class_materials_teacher_admin_id ON class_materials(teacher_admin_id);
CREATE INDEX idx_class_materials_type ON class_materials(material_type);
CREATE INDEX idx_class_materials_status ON class_materials(status);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION update_class_materials_timestamps()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updating timestamps
CREATE TRIGGER update_class_materials_timestamps_trigger
    BEFORE UPDATE ON class_materials
    FOR EACH ROW
    EXECUTE FUNCTION update_class_materials_timestamps(); 