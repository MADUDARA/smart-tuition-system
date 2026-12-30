# Complete API Documentation

## Base URL
```
http://localhost:5000/api
```

## Authentication
All endpoints require a valid JWT token in the Authorization header:
```
Authorization: Bearer <your_token>
```

## Table of Contents
1. [Authentication APIs](#authentication-apis)
2. [Student APIs](#student-apis)
3. [Teacher APIs](#teacher-apis)
4. [Teacher Admin APIs](#teacher-admin-apis)
5. [Super Admin APIs](#super-admin-apis)
6. [Statistics APIs](#statistics-apis)
7. [File Upload APIs](#file-upload-apis)

## Authentication APIs

### Login
```http
POST /api/auth/login
```

#### Request Body
```json
{
    "email": "user@example.com",
    "password": "password123"
}
```

#### Response
```json
{
    "status": "success",
    "data": {
        "token": "jwt_token_here",
        "user": {
            "id": "USER_001",
            "name": "John Doe",
            "email": "user@example.com",
            "role": "student"
        }
    }
}
```

### Register
```http
POST /api/auth/register
```

#### Request Body
```json
{
    "name": "John Doe",
    "email": "user@example.com",
    "password": "password123",
    "role": "student"
}
```

#### Response
```json
{
    "status": "success",
    "message": "User registered successfully",
    "data": {
        "id": "USER_001",
        "name": "John Doe",
        "email": "user@example.com",
        "role": "student"
    }
}
```

### Change Password
```http
POST /api/auth/change-password
```

#### Request Body
```json
{
    "currentPassword": "oldpassword123",
    "newPassword": "newpassword123"
}
```

#### Response
```json
{
    "status": "success",
    "message": "Password changed successfully"
}
```

## Student APIs

### Get All Students
```http
GET /api/students
```

#### Response
```json
{
    "status": "success",
    "data": [
        {
            "student_id": "STU_001",
            "name": "John Doe",
            "email": "john.doe@gmail.com",
            "formatted_phone": "+94 771234567",
            "shy_attempt": "First Shy",
            "school_name": "Example School",
            "parent_contact": "Jane Doe (+94 771234568)",
            "status": "active"
        }
    ]
}
```

### Get Student by ID
```http
GET /api/students/:id
```

### Register New Student
```http
POST /api/students/register
```

### Update Student
```http
PUT /api/students/:id
```

### Delete Student
```http
DELETE /api/students/:id
```

### Search Students
```http
GET /api/students/search
```

## Teacher APIs

### Get All Teachers
```http
GET /api/teachers
```

#### Response
```json
{
    "status": "success",
    "data": [
        {
            "teacher_id": "TCH_001",
            "name": "Jane Smith",
            "email": "jane.smith@gmail.com",
            "formatted_phone": "+94 771234567",
            "subject": "Mathematics",
            "qualification": "BSc. Mathematics",
            "status": "active"
        }
    ]
}
```

### Get Teacher by ID
```http
GET /api/teachers/:id
```

### Register New Teacher
```http
POST /api/teachers/register
```

### Update Teacher
```http
PUT /api/teachers/:id
```

### Delete Teacher
```http
DELETE /api/teachers/:id
```

### Search Teachers
```http
GET /api/teachers/search
```

## Teacher Admin APIs

### Get All Teacher Admins
```http
GET /api/teacher-admin
```

#### Response
```json
{
    "status": "success",
    "data": [
        {
            "id": "Gen_Teacher-admin_001",
            "name": "Admin User",
            "email": "admin@example.com",
            "phone": "+94 771234567",
            "address": "123 Main St, Colombo",
            "status": "active"
        }
    ]
}
```

### Get Teacher Admin by ID
```http
GET /api/teacher-admin/:id
```

### Register New Teacher Admin
```http
POST /api/teacher-admin/register
```

### Update Teacher Admin
```http
PUT /api/teacher-admin/:id
```

### Delete Teacher Admin
```http
DELETE /api/teacher-admin/:id
```

## Super Admin APIs

### Get System Statistics
```http
GET /api/super-admin/stats
```

#### Response
```json
{
    "status": "success",
    "data": {
        "total_students": 150,
        "total_teachers": 25,
        "total_teacher_admins": 5,
        "active_students": 145,
        "active_teachers": 23,
        "active_teacher_admins": 5
    }
}
```

### Get User Activity Logs
```http
GET /api/super-admin/logs
```

### Get System Settings
```http
GET /api/super-admin/settings
```

### Update System Settings
```http
PUT /api/super-admin/settings
```

## Statistics APIs

### Get Total Students
```http
GET /api/stats/students/total
```

#### Response
```json
{
    "status": "success",
    "data": {
        "total": 150
    }
}
```

### Get Total Teachers
```http
GET /api/stats/teachers/total
```

### Get Total Teacher Admins
```http
GET /api/stats/teacher-admin/total
```

### Get Student Distribution
```http
GET /api/stats/students/distribution
```

#### Response
```json
{
    "status": "success",
    "data": {
        "by_district": {
            "Colombo": 50,
            "Gampaha": 30,
            "Kalutara": 20
        },
        "by_shy_attempt": {
            "First Shy": 100,
            "Second Shy": 30,
            "Third Shy": 20
        }
    }
}
```

## File Upload APIs

### Upload ID Card
```http
POST /api/upload/id-card
```

#### Request Body (multipart/form-data)
```
id_card: [file]
```

#### Response
```json
{
    "status": "success",
    "data": {
        "file_path": "uploads/id_card_123456789.jpg"
    }
}
```

### Upload Profile Picture
```http
POST /api/upload/profile-picture
```

### Upload Document
```http
POST /api/upload/document
```

## Common Error Responses

### 400 Bad Request
```json
{
    "status": "error",
    "message": "Invalid input data",
    "errors": [
        {
            "field": "email",
            "message": "Invalid email format"
        }
    ]
}
```

### 401 Unauthorized
```json
{
    "status": "error",
    "message": "Unauthorized access"
}
```

### 403 Forbidden
```json
{
    "status": "error",
    "message": "Insufficient permissions"
}
```

### 404 Not Found
```json
{
    "status": "error",
    "message": "Resource not found"
}
```

### 500 Internal Server Error
```json
{
    "status": "error",
    "message": "Internal server error"
}
```

## Common Features

### Pagination
All list endpoints support pagination using query parameters:
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 10)

Example:
```http
GET /api/students?page=1&limit=20
```

### Sorting
All list endpoints support sorting using query parameters:
- `sort_by`: Field to sort by
- `order`: Sort order (asc/desc)

Example:
```http
GET /api/students?sort_by=name&order=asc
```

### Filtering
All list endpoints support filtering using query parameters specific to each endpoint.

### Search
All list endpoints support search using the `query` parameter.

## Rate Limiting
- 100 requests per minute per IP
- 1000 requests per hour per IP

## Security
- All endpoints require authentication
- Passwords are hashed using bcrypt
- File uploads are validated for type and size
- Input data is sanitized
- CORS is enabled for specific origins
- Rate limiting is implemented 