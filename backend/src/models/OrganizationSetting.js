const DEFAULT_ORGANIZATION_SETTINGS = {
    organization_name: 'Genesis',
    organization_tagline: 'Smart Tuition System',
    organization_logo: null,
    support_email: 'support@genesistuition.edu',
    support_phone: '+94 11 234 5678',
    organization_address: '123 Education St, Colombo, Sri Lanka',
    currency: 'LKR',
    default_institute_share: 20,
    subjects: [
        'Mathematics',
        'Physics',
        'Chemistry',
        'Biology',
        'ICT',
        'Business Studies',
        'Accounting',
        'Economics',
    ],
    class_types: [
        'Theory',
        'Revision',
        'Paper Class',
        'Paper Discussion',
        'Group Class',
    ],
    al_years: [2026, 2027, 2028],
    shy_attempts: ['First Shy', 'Second Shy', 'Third Shy'],
    classrooms: [
        { id: 1, name: 'Room 101', building: 'Main Building', floor: '1st Floor', capacity: 30 },
        { id: 2, name: 'Room 102', building: 'Main Building', floor: '1st Floor', capacity: 25 },
        { id: 3, name: 'Room 201', building: 'Main Building', floor: '2nd Floor', capacity: 35 },
        { id: 4, name: 'Room 202', building: 'Main Building', floor: '2nd Floor', capacity: 40 },
        { id: 5, name: 'Lab A', building: 'Science Wing', floor: '1st Floor', capacity: 20 },
        { id: 6, name: 'Lab B', building: 'Science Wing', floor: '1st Floor', capacity: 20 },
        { id: 7, name: 'Computer Lab', building: 'IT Wing', floor: '2nd Floor', capacity: 25 },
        { id: 8, name: 'Auditorium', building: 'Main Building', floor: 'Ground Floor', capacity: 100 },
    ],
    theme_config: {
        light: {
            navbarBg: '#FFFFFF',
            sidebarBg: '#FFFFFF',
            pageBg: '#F8FAFC',
            cardBg: '#FFFFFF',
            primaryColor: '#4F46E5',
            secondaryColor: '#0D9488',
        },
        dark: {
            navbarBg: '#0F172A',
            sidebarBg: '#0F172A',
            pageBg: '#0B1120',
            cardBg: '#1E293B',
            primaryColor: '#6366F1',
            secondaryColor: '#14B8A6',
        },
    },
    custom_admin_types: [],
    custom_user_types: [],
};

module.exports = (sequelize, DataTypes) => {
    const OrganizationSetting = sequelize.define(
        'OrganizationSetting',
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                defaultValue: 1,
            },
            organization_name: {
                type: DataTypes.STRING(120),
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.organization_name,
            },
            organization_tagline: {
                type: DataTypes.STRING(200),
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.organization_tagline,
            },
            organization_logo: {
                type: DataTypes.STRING(500),
                allowNull: true,
                defaultValue: null,
            },
            support_email: {
                type: DataTypes.STRING(150),
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.support_email,
            },
            support_phone: {
                type: DataTypes.STRING(50),
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.support_phone,
            },
            organization_address: {
                type: DataTypes.STRING(300),
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.organization_address,
            },
            currency: {
                type: DataTypes.STRING(15),
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.currency,
            },
            default_institute_share: {
                type: DataTypes.INTEGER,
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.default_institute_share,
            },
            subjects: {
                type: DataTypes.JSONB,
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.subjects,
            },
            class_types: {
                type: DataTypes.JSONB,
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.class_types,
            },
            al_years: {
                type: DataTypes.JSONB,
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.al_years,
            },
            shy_attempts: {
                type: DataTypes.JSONB,
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.shy_attempts,
            },
            classrooms: {
                type: DataTypes.JSONB,
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.classrooms,
            },
            theme_config: {
                type: DataTypes.JSONB,
                allowNull: true,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.theme_config,
            },
            custom_admin_types: {
                type: DataTypes.JSONB,
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.custom_admin_types,
            },
            custom_user_types: {
                type: DataTypes.JSONB,
                allowNull: false,
                defaultValue: DEFAULT_ORGANIZATION_SETTINGS.custom_user_types,
            },
        },
        {
            tableName: 'organization_settings',
            timestamps: true,
            createdAt: 'created_at',
            updatedAt: 'updated_at',
        }
    );

    OrganizationSetting.DEFAULTS = DEFAULT_ORGANIZATION_SETTINGS;
    return OrganizationSetting;
};
