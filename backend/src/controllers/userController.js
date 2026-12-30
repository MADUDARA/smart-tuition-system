const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs').promises;
const { User, TeacherDetail, StudentDetail, SubAdminDetail } = require('../models');
const sequelize = require('../config/database');
require('dotenv').config();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../../', process.env.UPLOADS_DIR || 'uploads');
fs.mkdir(uploadsDir, { recursive: true }).catch(console.error);

const normalizeUploadPath = (rawPath) => {
    if (!rawPath) return null;
    const clean = String(rawPath).replace(/\\/g, '/').trim();
    if (!clean) return null;
    if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:')) {
        return clean;
    }
    const idx = clean.toLowerCase().lastIndexOf('uploads/');
    return idx >= 0 ? clean.slice(idx) : clean.replace(/^\/+/, '');
};

const resolveEffectiveProfileImage = async (user) => {
    if (!user) return null;
    if (user.profile_image_path) {
        return normalizeUploadPath(user.profile_image_path);
    }
    if (user.role === 'teacher' && TeacherDetail) {
        const td = await TeacherDetail.findOne({ where: { user_id: user.id }, attributes: ['profile_picture'], raw: true });
        if (td?.profile_picture) return normalizeUploadPath(td.profile_picture);
    }
    if (user.role === 'student' && StudentDetail) {
        const sd = await StudentDetail.findOne({ where: { user_id: user.id }, attributes: ['profile_picture'], raw: true });
        if (sd?.profile_picture) return normalizeUploadPath(sd.profile_picture);
    }
    if (user.role === 'subAdmin' && SubAdminDetail) {
        const sad = await SubAdminDetail.findOne({ where: { user_id: user.id }, attributes: ['profile_picture_path'], raw: true });
        if (sad?.profile_picture_path) return normalizeUploadPath(sad.profile_picture_path);
    }
    return null;
};

const getProfile = async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await User.findByPk(userId);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const effectivePhoto = await resolveEffectiveProfileImage(user);

        res.json({
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            countryCode: user.countryCode,
            street: user.street,
            city: user.city,
            district: user.district,
            country: user.country,
            profile_image_path: effectivePhoto,
            profile_picture_path: effectivePhoto,
            role: user.role
        });
    } catch (error) {
        console.error('Error fetching profile:', error);
        res.status(500).json({ message: 'Error fetching profile' });
    }
};

const updateProfile = async (req, res) => {
    try {
        const userId = req.user.id;
        const {
            name,
            email,
            phone,
            countryCode,
            street,
            city,
            district,
            country
        } = req.body;

        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Check if email is being changed and if it's already taken
        if (email !== user.email) {
            const existingUser = await User.findOne({ where: { email } });
            if (existingUser) {
                return res.status(400).json({ message: 'Email already registered' });
            }
        }

        // Handle profile image upload
        let profileImagePath = await resolveEffectiveProfileImage(user);
        if (req.file) {
            // Delete old profile image if it exists on user record
            if (user.profile_image_path) {
                try {
                    await fs.unlink(path.join(__dirname, '../../', user.profile_image_path));
                } catch (error) {
                    console.error('Error deleting old profile image:', error);
                }
            }
            profileImagePath = `uploads/${req.file.filename}`;
        }

        // Update user
        await user.update({
            name: (name || user.name || '').trim(),
            email: (email || user.email || '').trim(),
            phone: (phone ?? user.phone ?? '').trim(),
            countryCode: countryCode || user.countryCode,
            street: (street ?? user.street ?? '').trim(),
            city: (city ?? user.city ?? '').trim(),
            district: (district ?? user.district ?? '').trim(),
            country: (country ?? user.country ?? '').trim(),
            profile_image_path: profileImagePath
        });

        // Keep role-specific detail table photo in sync too
        if (req.file && profileImagePath) {
            try {
                if (user.role === 'teacher' && TeacherDetail) {
                    await TeacherDetail.update({ profile_picture: profileImagePath }, { where: { user_id: user.id } });
                } else if (user.role === 'student' && StudentDetail) {
                    await StudentDetail.update({ profile_picture: profileImagePath }, { where: { user_id: user.id } });
                } else if (user.role === 'subAdmin' && SubAdminDetail) {
                    await SubAdminDetail.update({ profile_picture_path: profileImagePath }, { where: { user_id: user.id } });
                }
            } catch (syncErr) {
                console.warn('Note syncing role detail profile photo:', syncErr.message);
            }
        }

        res.json({
            message: 'Profile updated successfully',
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                countryCode: user.countryCode,
                street: user.street,
                city: user.city,
                district: user.district,
                country: user.country,
                profile_image_path: profileImagePath,
                profile_picture_path: profileImagePath,
                role: user.role
            }
        });
    } catch (error) {
        console.error('Error updating profile:', error);
        res.status(500).json({ message: 'Error updating profile' });
    }
};

module.exports = {
    getProfile,
    updateProfile
}; 