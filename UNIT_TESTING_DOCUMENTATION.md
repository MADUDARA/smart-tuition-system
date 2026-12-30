# Smart Tuition System - Unit Testing Documentation

## Table 1 - Authentication Unit Testing

**Test Case ID:** AUTH-001  
**Test Description:** User Authentication and Login Functionality  
**Pre-condition:** System is running and accessible, database is connected

| No | Action | Input | Expected Results | Actual Results | Pass/Fail | Comments |
|----|--------|-------|------------------|----------------|-----------|----------|
| 1 | Input correct email and correct password for Super Admin | email: admin@gmail.com<br>password: admin123 | Should successfully login and redirect to Super Admin Dashboard | | | |
| 2 | Input correct email and correct password for Sub Admin | email: subadmin@gmail.com<br>password: password123 | Should successfully login and redirect to Sub Admin Dashboard | | | |
| 3 | Input correct email and correct password for Student | email: student@example.com<br>password: password123 | Should successfully login and redirect to Student Dashboard | | | |
| 4 | Input correct email and incorrect password | email: admin@gmail.com<br>password: wrongpassword | Should display error message "Invalid email or password" | | | |
| 5 | Input incorrect email and correct password | email: wrong@email.com<br>password: admin123 | Should display error message "Invalid email or password" | | | |
| 6 | Input incorrect email and incorrect password | email: wrong@email.com<br>password: wrongpassword | Should display error message "Invalid email or password" | | | |
| 7 | Leave email field empty | email: (empty)<br>password: admin123 | Should display error message "Email and password are required" | | | |
| 8 | Leave password field empty | email: admin@gmail.com<br>password: (empty) | Should display error message "Email and password are required" | | | |
| 9 | Leave both fields empty | email: (empty)<br>password: (empty) | Should display error message "Email and password are required" | | | |
| 10 | Test student accessing admin login page | Navigate to /admin/login with student credentials | Should display "Access denied. This login is for administrators only." | | | |

---

## Table 2 - Role-Based Access Control Testing

**Test Case ID:** RBAC-001  
**Test Description:** Verify role-based access to different dashboards and features  
**Pre-condition:** User is logged in with valid credentials

| No | Action | Input | Expected Results | Actual Results | Pass/Fail | Comments |
|----|--------|-------|------------------|----------------|-----------|----------|
| 1 | Super Admin accessing Super Admin Dashboard | Navigate to /super-admin/dashboard | Should display Super Admin dashboard with full system access | | | |
| 2 | Super Admin accessing Sub Admin Dashboard | Navigate to /subadmin/dashboard | Should be redirected to Super Admin dashboard | | | |
| 3 | Sub Admin accessing Super Admin Dashboard | Navigate to /super-admin/dashboard | Should be redirected to login page | | | |
| 4 | Student accessing Admin Dashboard | Navigate to /admin/login | Should be denied access with appropriate message | | | |
| 5 | Teacher Admin accessing Teacher Dashboard | Navigate to /teacher/dashboard | Should be redirected to Teacher Admin dashboard | | | |
| 6 | Test logout functionality | Click logout button | Should clear session and redirect to login page | | | |
| 7 | Test session expiration | Wait for token to expire | Should redirect to login page | | | |
| 8 | Test multiple browser tabs | Open multiple tabs with same session | Should maintain session across tabs | | | |

---

## Table 3 - Payment System Testing

**Test Case ID:** PAY-001  
**Test Description:** Stripe Payment Integration and Processing  
**Pre-condition:** User is logged in, Stripe is configured

| No | Action | Input | Expected Results | Actual Results | Pass/Fail | Comments |
|----|--------|-------|------------------|----------------|-----------|----------|
| 1 | Create payment intent with valid amount | amount: 5000 (Rs. 50)<br>description: "Test payment" | Should create payment intent and return client secret | | | |
| 2 | Create payment intent with invalid amount | amount: 1000 (Rs. 10) | Should display error "Amount must be at least Rs. 50" | | | |
| 3 | Process successful payment with test card | Card: 4242 4242 4242 4242<br>Expiry: 12/34<br>CVC: 123 | Should process payment successfully and update database | | | |
| 4 | Process failed payment with declined card | Card: 4000 0000 0000 0002<br>Expiry: 12/34<br>CVC: 123 | Should display payment failed message | | | |
| 5 | Process payment with insufficient funds | Card: 4000 0000 0000 9995<br>Expiry: 12/34<br>CVC: 123 | Should display insufficient funds error | | | |
| 6 | Test payment webhook processing | Send webhook event for successful payment | Should update payment status in database | | | |
| 7 | Test payment history retrieval | Request payment history | Should return list of user's payments | | | |
| 8 | Test payment receipt generation | Complete successful payment | Should generate and send email receipt | | | |

---

## Table 4 - QR Code System Testing

**Test Case ID:** QR-001  
**Test Description:** QR Code Generation and Validation for Attendance  
**Pre-condition:** Payment is approved, QR code system is active

| No | Action | Input | Expected Results | Actual Results | Pass/Fail | Comments |
|----|--------|-------|------------------|----------------|-----------|----------|
| 1 | Generate QR code for approved payment | payment_request_id: valid_id | Should generate unique QR code with expiration | | | |
| 2 | Generate QR code for unapproved payment | payment_request_id: pending_id | Should display error "Payment request not found or not approved" | | | |
| 3 | Validate QR code with correct hash | qr_hash: valid_hash<br>class_id: correct_class | Should mark attendance and update QR status | | | |
| 4 | Validate QR code with incorrect hash | qr_hash: invalid_hash<br>class_id: correct_class | Should display error "QR code not found" | | | |
| 5 | Validate expired QR code | qr_hash: expired_hash<br>class_id: correct_class | Should display error "QR code expired" | | | |
| 6 | Validate already used QR code | qr_hash: used_hash<br>class_id: correct_class | Should display error "QR code already used" | | | |
| 7 | Validate QR code for wrong class | qr_hash: valid_hash<br>class_id: wrong_class | Should display error "QR code not valid for this class" | | | |
| 8 | Test QR code expiration | Wait for QR code to expire | Should prevent usage after expiration time | | | |

---

## Table 5 - File Upload and Material Management Testing

**Test Case ID:** FILE-001  
**Test Description:** Class Material Upload and Management  
**Pre-condition:** Teacher Admin is logged in, has access to class

| No | Action | Input | Expected Results | Actual Results | Pass/Fail | Comments |
|----|--------|-------|------------------|----------------|-----------|----------|
| 1 | Upload PDF material | File: test.pdf<br>Title: "Test Material"<br>Type: "notes" | Should upload successfully and create database record | | | |
| 2 | Upload large file (>10MB) | File: large_file.pdf | Should display error "File size too large" | | | |
| 3 | Upload unsupported file type | File: test.exe | Should display error "Unsupported file type" | | | |
| 4 | Upload material without title | File: test.pdf<br>Title: (empty) | Should display error "Title is required" | | | |
| 5 | Download uploaded material | Click download button | Should download file successfully | | | |
| 6 | Delete material | Click delete button | Should remove file and database record | | | |
| 7 | Search materials by title | Search: "test" | Should return matching materials | | | |
| 8 | Filter materials by type | Filter: "notes" | Should return only note-type materials | | | |
| 9 | Update material information | Edit title and description | Should update database record | | | |
| 10 | Test material access permissions | Student accessing teacher-only material | Should deny access | | | |

---

## Table 6 - Attendance Management Testing

**Test Case ID:** ATT-001  
**Test Description:** Student Attendance Tracking and Management  
**Pre-condition:** Teacher Admin is logged in, class has enrolled students

| No | Action | Input | Expected Results | Actual Results | Pass/Fail | Comments |
|----|--------|-------|------------------|----------------|-----------|----------|
| 1 | Mark attendance via QR scan | Scan valid QR code | Should mark student as present | | | |
| 2 | Mark attendance manually | Select student and mark present | Should update attendance record | | | |
| 3 | Mark attendance for wrong date | Select future date | Should display error "Cannot mark future attendance" | | | |
| 4 | View attendance for specific date | Select date: today | Should display attendance list for that date | | | |
| 5 | Generate attendance report | Select date range | Should generate PDF/Excel report | | | |
| 6 | Update existing attendance | Change status from present to absent | Should update database record | | | |
| 7 | Test attendance statistics | View class attendance overview | Should display attendance percentages | | | |
| 8 | Export attendance data | Click export button | Should download attendance data | | | |
| 9 | Test attendance permissions | Teacher trying to mark attendance for other class | Should deny access | | | |
| 10 | Test duplicate attendance | Try to mark attendance twice for same student/date | Should prevent duplicate entry | | | |

---

## Table 7 - Notification System Testing

**Test Case ID:** NOTIF-001  
**Test Description:** Real-time Notifications and Email Integration  
**Pre-condition:** System is running, email service is configured

| No | Action | Input | Expected Results | Actual Results | Pass/Fail | Comments |
|----|--------|-------|------------------|----------------|-----------|----------|
| 1 | Send notification to specific user | user_id: valid_id<br>message: "Test notification" | Should create notification in database | | | |
| 2 | Send real-time notification | Use Socket.IO to send notification | Should display notification immediately | | | |
| 3 | Mark notification as read | Click on notification | Should update read status | | | |
| 4 | Delete notification | Click delete button | Should remove from database | | | |
| 5 | Test notification count | Check navbar notification badge | Should display correct unread count | | | |
| 6 | Import email as notification | Send email to configured address | Should create notification from email | | | |
| 7 | Test email notification sending | Trigger email notification event | Should send email successfully | | | |
| 8 | Test notification filtering | Filter by type: "payment" | Should return only payment notifications | | | |
| 9 | Test notification pagination | Navigate through notification pages | Should display notifications in pages | | | |
| 10 | Test notification permissions | User accessing other user's notifications | Should deny access | | | |

---

## Table 8 - User Management Testing

**Test Case ID:** USER-001  
**Test Description:** User Registration, Profile Management, and Administration  
**Pre-condition:** Admin is logged in with appropriate permissions

| No | Action | Input | Expected Results | Actual Results | Pass/Fail | Comments |
|----|--------|-------|------------------|----------------|-----------|----------|
| 1 | Create new student user | name: "John Doe"<br>email: "john@example.com"<br>role: "student" | Should create user with generated ID | | | |
| 2 | Create user with existing email | email: "admin@gmail.com" | Should display error "Email already exists" | | | |
| 3 | Update user profile | Change name and phone number | Should update database record | | | |
| 4 | Change user password | current_password: "old"<br>new_password: "new123" | Should update password hash | | | |
| 5 | Delete user account | Click delete user button | Should remove user and related data | | | |
| 6 | Search users by name | Search: "John" | Should return matching users | | | |
| 7 | Filter users by role | Filter: "student" | Should return only students | | | |
| 8 | Test user status management | Change status to "inactive" | Should prevent login | | | |
| 9 | Test user permissions | Student trying to access admin features | Should deny access | | | |
| 10 | Test user data export | Export user list | Should download user data | | | |

---

## Table 9 - Financial Management Testing

**Test Case ID:** FIN-001  
**Test Description:** Financial Transactions and Reporting  
**Pre-condition:** Sub Admin is logged in, financial system is active

| No | Action | Input | Expected Results | Actual Results | Pass/Fail | Comments |
|----|--------|-------|------------------|----------------|-----------|----------|
| 1 | Create financial transaction | amount: 1000<br>type: "revenue"<br>category: "Tuition Fees" | Should create transaction record | | | |
| 2 | View financial reports | Select date range | Should display revenue/expense reports | | | |
| 3 | Export financial data | Click export button | Should download financial report | | | |
| 4 | Filter transactions by category | Filter: "Tuition Fees" | Should return only tuition transactions | | | |
| 5 | Test transaction validation | amount: -100 | Should display error "Invalid amount" | | | |
| 6 | Test transaction permissions | Teacher trying to create transaction | Should deny access | | | |
| 7 | Generate monthly report | Select month and year | Should generate monthly financial summary | | | |
| 8 | Test transaction search | Search by transaction ID | Should return specific transaction | | | |
| 9 | Test transaction editing | Edit transaction description | Should update database record | | | |
| 10 | Test transaction deletion | Delete transaction | Should remove from database | | | |

---

## Table 10 - System Integration Testing

**Test Case ID:** INT-001  
**Test Description:** End-to-End System Integration and Workflows  
**Pre-condition:** All system components are running

| No | Action | Input | Expected Results | Actual Results | Pass/Fail | Comments |
|----|--------|-------|------------------|----------------|-----------|----------|
| 1 | Complete student payment workflow | Student submits payment → Admin approves → QR generated | Should complete entire workflow successfully | | | |
| 2 | Complete attendance workflow | Student shows QR → Teacher scans → Attendance marked | Should mark attendance and update records | | | |
| 3 | Complete material upload workflow | Teacher uploads → Students notified → Students download | Should notify students and allow download | | | |
| 4 | Test system performance under load | 50 concurrent users | Should handle load without errors | | | |
| 5 | Test database connectivity | Restart database service | Should reconnect automatically | | | |
| 6 | Test API endpoint availability | Check all API endpoints | Should return appropriate responses | | | |
| 7 | Test file system operations | Upload/download multiple files | Should handle file operations correctly | | | |
| 8 | Test email service integration | Send test email | Should deliver email successfully | | | |
| 9 | Test Stripe webhook processing | Send webhook event | Should process webhook correctly | | | |
| 10 | Test system backup and restore | Perform backup/restore operation | Should maintain data integrity | | | |

---

## Test Execution Instructions

### Prerequisites
1. Ensure all servers are running (Backend: port 5000, Frontend: port 3000)
2. Database is connected and accessible
3. Test data is prepared
4. Test environment is configured

### Test Execution Steps
1. **Setup Phase**
   - Clear browser cache and cookies
   - Prepare test credentials
   - Set up test data in database

2. **Execution Phase**
   - Execute test cases in order
   - Document actual results
   - Mark pass/fail status
   - Add comments for any issues

3. **Reporting Phase**
   - Compile test results
   - Document any bugs found
   - Create bug reports for failed tests
   - Generate test summary report

### Test Data Requirements
- Valid user credentials for each role
- Test files for upload testing
- Test payment cards
- Sample email addresses
- Test class and student data

### Environment Setup
```bash
# Backend
cd backend
npm install
npm start

# Frontend
cd web
npm install
npm start

# Database
# Ensure PostgreSQL is running on port 5421
```

### Test Completion Criteria
- All critical functionality tested
- All user roles covered
- All error scenarios tested
- Performance benchmarks met
- Security requirements satisfied

---

## Bug Reporting Template

**Bug ID:** BUG-001  
**Severity:** High/Medium/Low  
**Priority:** High/Medium/Low  
**Module:** Authentication/Payment/Attendance/etc.  
**Test Case:** AUTH-001-01  
**Description:** Brief description of the bug  
**Steps to Reproduce:** Detailed steps to reproduce the issue  
**Expected Result:** What should happen  
**Actual Result:** What actually happened  
**Environment:** Browser, OS, version  
**Screenshots:** Attach relevant screenshots  
**Additional Notes:** Any additional information

---

## Test Results Summary

| Module | Total Tests | Passed | Failed | Pass Rate |
|--------|-------------|--------|--------|-----------|
| Authentication | 10 | | | |
| Role-Based Access | 8 | | | |
| Payment System | 8 | | | |
| QR Code System | 8 | | | |
| File Management | 10 | | | |
| Attendance | 10 | | | |
| Notifications | 10 | | | |
| User Management | 10 | | | |
| Financial Management | 10 | | | |
| System Integration | 10 | | | |
| **Total** | **94** | | | |

**Overall Pass Rate:** ___%

**Test Execution Date:** ___  
**Test Executed By:** ___  
**Test Environment:** ___

---

## Sign-off

**Test Lead:** _________________ Date: ___  
**Development Lead:** _________________ Date: ___  
**Project Manager:** _________________ Date: ___ 