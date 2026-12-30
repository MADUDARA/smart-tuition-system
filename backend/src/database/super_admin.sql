-- Create users table
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    country_code VARCHAR(10) DEFAULT '+94',
    street VARCHAR(255),
    city VARCHAR(100),
    district VARCHAR(100),
    country VARCHAR(100) DEFAULT 'Sri Lanka',
    profile_image_path VARCHAR(255),
    role VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create super_admins table
CREATE TABLE IF NOT EXISTS super_admins (
    id VARCHAR(50) PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL,
    access_level VARCHAR(20) DEFAULT 'full',
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create function to generate user ID
CREATE OR REPLACE FUNCTION generate_user_id(role VARCHAR)
RETURNS VARCHAR AS $$
DECLARE
    prefix VARCHAR;
    new_id VARCHAR;
    counter INTEGER;
BEGIN
    -- Set prefix based on role
    CASE role
        WHEN 'superAdmin' THEN prefix := 'SA';
        WHEN 'subAdmin' THEN prefix := 'SUB';
        WHEN 'teacher' THEN prefix := 'TCH';
        WHEN 'student' THEN prefix := 'STU';
        ELSE prefix := 'USR';
    END CASE;

    -- Get the latest counter for the role
    SELECT COALESCE(MAX(CAST(SUBSTRING(id FROM 4) AS INTEGER)), 0) + 1
    INTO counter
    FROM users
    WHERE id LIKE prefix || '%';

    -- Generate new ID
    new_id := prefix || LPAD(counter::TEXT, 6, '0');
    RETURN new_id;
END;
$$ LANGUAGE plpgsql;

-- Create trigger function to update timestamps
CREATE OR REPLACE FUNCTION update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for users table
CREATE TRIGGER update_users_timestamp
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_timestamp();

-- Create trigger for super_admins table
CREATE TRIGGER update_super_admins_timestamp
    BEFORE UPDATE ON super_admins
    FOR EACH ROW
    EXECUTE FUNCTION update_timestamp();

-- Create trigger to automatically create super_admin record
CREATE OR REPLACE FUNCTION create_super_admin()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.role = 'superAdmin' THEN
        INSERT INTO super_admins (id, user_id, access_level)
        VALUES (
            'SA_' || NEW.id,
            NEW.id,
            'full'
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER after_user_insert
    AFTER INSERT ON users
    FOR EACH ROW
    EXECUTE FUNCTION create_super_admin();

-- Insert default super admin user
-- Password is: Admin@123
INSERT INTO users (
    id,
    name,
    email,
    password,
    role
) VALUES (
    generate_user_id('superAdmin'),
    'Super Admin',
    'admin@genesis.com',
    '$2a$10$Q2W2Ob2hI9HE5khUExDGaO2yfVuFNNxtqOUZfRvVQ6dfaeuEl1phG', -- hashed password for 'Admin@123'
    'superAdmin'
) ON CONFLICT (email) DO NOTHING;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_super_admins_user_id ON super_admins(user_id); 