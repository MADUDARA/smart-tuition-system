# Smart Tuition System - Routing Guide

## Overview
The Smart Tuition System now supports separate entry points for students and administrators, providing a better user experience for different user types.

## Access Points

### For Students
- **URL**: `http://localhost:3000/` (or your domain root)
- **Page**: Landing Page with student-focused content
- **Features**:
  - Student registration and login
  - Information about classes and teachers
  - Access to student dashboard after login

### For Administrators
- **URL**: `http://localhost:3000/admin/login`
- **Page**: Dedicated admin login portal
- **Features**:
  - Professional admin interface
  - Role-based access control
  - Direct access to admin dashboards

## User Roles and Access

### Student Role
- Can access: `/` (landing page), `/login`, `/register`, `/student/dashboard`
- Login redirects to: `/student/dashboard`

### Sub-Admin Role
- Can access: `/admin/login`, `/subadmin/dashboard`, and related sub-admin pages
- Login redirects to: `/subadmin/dashboard`

### Super Admin Role
- Can access: `/admin/login`, `/super-admin/dashboard`, and all admin pages
- Login redirects to: `/super-admin/dashboard`

### Teachers Admin Role
- Can access: `/admin/login`, `/teachers-admin/dashboard`, and related pages
- Login redirects to: `/teachers-admin/dashboard`

## Navigation

### From Landing Page
- Students can click "Login" or "Register" for student access
- Administrators can click "Admin Login" in the navigation bar
- Mobile users can access admin login through the hamburger menu

### From Admin Login Page
- Administrators can sign in with their credentials
- Students can click "Access Student Portal" to go back to the landing page

## Security Features

### Role Validation
- Admin login page validates that only admin roles (superAdmin, subAdmin, teachersAdmin) can access
- Students attempting to login through admin portal will be denied access
- Each role is redirected to their appropriate dashboard

### Protected Routes
- All dashboard routes are protected and require authentication
- Users are redirected to appropriate login pages if not authenticated
- Role-based access control prevents unauthorized access

## Development Notes

### Adding New Routes
1. Add the route to `App.jsx`
2. Create appropriate protected route components if needed
3. Update navigation components as required

### Styling
- Student landing page uses blue theme (#1976d2)
- Admin login page uses darker blue theme (#1a237e)
- Both pages are responsive and support dark mode

### Backend Integration
- Both login pages use the same backend endpoint (`/api/auth/login`)
- Role validation happens on the frontend after successful authentication
- Token-based authentication is used for session management 