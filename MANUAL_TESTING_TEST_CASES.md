# 📋 Manual Testing Test Cases - Smart Tuition System

## 🎯 Overview
This document provides comprehensive manual testing test cases for the Smart Tuition System, covering all user roles, functionalities, and system components.

## 👥 User Roles
1. **Super Admin** - Full system access and control
2. **Sub Admin** - Administrative access with limited permissions
3. **Teacher's Admin** - Manages teachers and their schedules
4. **Teacher** - Manages classes and student progress
5. **Student** - Accesses learning materials and tracks progress

---

## 🔐 Authentication & Authorization Testing
Test Case 1.1: Student Login
### ****
**Objective**: Verify student can login successfully
**Precondition**: Student account exists in database
**Test Steps**:
1. Navigate to `http://localhost:3000/`
2. Click "Login" button
3. Enter valid student email and password
4. Click "Sign In"
**Expected Result**: 
- User redirected to `/student/dashboard`
- JWT token stored in localStorage
- User data stored in localStorage
**Test Data**: 
- Email: `student@example.com`
- Password: `password123`

### **Test Case 1.2: Admin Login**
**Objective**: Verify admin can login through admin portal
**Precondition**: Admin account exists in database
**Test Steps**:
1. Navigate to `http://localhost:3000/admin/login`
2. Enter valid admin email and password
3. Click "Sign In"
**Expected Result**: 
- User redirected to appropriate admin dashboard based on role
- JWT token stored in localStorage
**Test Data**: 
- Email: `admin@example.com`
- Password: `admin123`

### **Test Case 1.3: Invalid Login Credentials**
**Objective**: Verify system handles invalid credentials properly
**Test Steps**:
1. Navigate to login page
2. Enter invalid email/password combination
3. Click "Sign In"
**Expected Result**: 
- Error message displayed: "Invalid email or password"
- User remains on login page
- No token stored in localStorage

### **Test Case 1.4: Role-Based Access Control**
**Objective**: Verify users can only access pages appropriate to their role
**Test Steps**:
1. Login as student
2. Try to access `/super-admin/dashboard`
3. Login as super admin
4. Try to access `/student/dashboard`
**Expected Result**: 
- Users redirected to appropriate pages based on role
- Unauthorized access attempts blocked

### **Test Case 1.5: Logout Functionality**
**Objective**: Verify logout clears session and redirects properly
**Test Steps**:
1. Login as any user
2. Click profile icon in navbar
3. Select "Logout"
**Expected Result**: 
- JWT token removed from localStorage
- User data removed from localStorage
- User redirected to appropriate login page
- Activity logged in database

---

## 👨‍💼 Super Admin Testing

### **Test Case 2.1: User Management**
**Objective**: Verify super admin can manage all users
**Test Steps**:
1. Login as super admin
2. Navigate to "Users" section
3. View list of all users
4. Click on a user to view details
5. Edit user information
6. Change user status (active/inactive)
**Expected Result**: 
- All users displayed with correct information
- User details editable
- Status changes saved successfully
- Changes reflected immediately

### **Test Case 2.2: Teacher Admin Management**
**Objective**: Verify super admin can manage teacher admins
**Test Steps**:
1. Navigate to "Teacher Admin" section
2. View list of teacher admins
3. Add new teacher admin
4. Edit existing teacher admin
5. Delete teacher admin
**Expected Result**: 
- CRUD operations work correctly
- Notifications sent to relevant users
- Real-time updates via Socket.IO

### **Test Case 2.3: System Settings**
**Objective**: Verify super admin can configure system settings
**Test Steps**:
1. Navigate to "Settings" section
2. Modify system configuration
3. Save changes
4. Verify changes persist after logout/login
**Expected Result**: 
- Settings saved successfully
- Changes applied system-wide
- Settings persist across sessions

### **Test Case 2.4: Financial Management**
**Objective**: Verify super admin can manage financial transactions
**Test Steps**:
1. Navigate to "Finance" section
2. View transaction history
3. Add new transaction
4. Generate financial reports
5. Export data
**Expected Result**: 
- All financial data displayed correctly
- Reports generated accurately
- Export functionality works

---

## 👨‍🏫 Teacher Admin Testing

### **Test Case 3.1: Class Management**
**Objective**: Verify teacher admin can manage classes
**Test Steps**:
1. Login as teacher admin
2. Navigate to "Classes" section
3. View assigned classes
4. Create new class
5. Edit class details
6. Delete class
**Expected Result**: 
- Classes displayed correctly
- CRUD operations work
- Class assignments saved

### **Test Case 3.2: Material Upload**
**Objective**: Verify teacher admin can upload educational materials
**Test Steps**:
1. Navigate to "Materials" section
2. Click "Upload Material"
3. Select class for material
4. Choose material type (notes, quiz, paper, video, assignment)
5. Upload file
6. Add title and description
7. Save material
**Expected Result**: 
- Material uploaded successfully
- File stored correctly
- Material visible to enrolled students
- Download count tracked

### **Test Case 3.3: Attendance Management**
**Objective**: Verify teacher admin can manage student attendance
**Test Steps**:
1. Navigate to "Attendance" section
2. Select class and date
3. Mark students present/absent/late
4. Generate QR code for attendance
5. Scan QR code with student device
6. View attendance reports
**Expected Result**: 
- Attendance marked correctly
- QR codes generated and scannable
- Reports generated accurately
- Real-time updates

### **Test Case 3.4: Student Enrollment**
**Objective**: Verify teacher admin can manage student enrollments
**Test Steps**:
1. Navigate to "Students" section
2. View enrolled students
3. Add new student to class
4. Remove student from class
5. View enrollment history
**Expected Result**: 
- Enrollment operations work correctly
- Student access to materials updated
- Enrollment history maintained

---

## 👨‍🏫 Teacher Testing

### **Test Case 4.1: Class Overview**
**Objective**: Verify teacher can view assigned classes
**Test Steps**:
1. Login as teacher
2. Navigate to dashboard
3. View assigned classes
4. Check class details
5. View student list
**Expected Result**: 
- Assigned classes displayed
- Student information visible
- Class details accurate

### **Test Case 4.2: Student Progress Tracking**
**Objective**: Verify teacher can track student progress
**Test Steps**:
1. Navigate to "Students" section
2. Select student
3. View attendance record
4. Check material access
5. Review performance data
**Expected Result**: 
- Student data displayed correctly
- Progress tracking accurate
- Historical data available

---

## 👨‍🎓 Student Testing

### **Test Case 5.1: Dashboard Access**
**Objective**: Verify student can access dashboard
**Test Steps**:
1. Login as student
2. View dashboard
3. Check enrolled classes
4. View recent activities
5. Check notifications
**Expected Result**: 
- Dashboard loads correctly
- Enrolled classes displayed
- Activities shown
- Notifications visible

### **Test Case 5.2: Material Access**
**Objective**: Verify student can access materials for enrolled classes
**Test Steps**:
1. Navigate to "Materials" section
2. View available materials
3. Filter by class
4. Filter by material type
5. Download material
6. View material details
**Expected Result**: 
- Only enrolled class materials visible
- Filters work correctly
- Downloads successful
- Download count updated

### **Test Case 5.3: Attendance Tracking**
**Objective**: Verify student can view attendance record
**Test Steps**:
1. Navigate to "Attendance" section
2. View attendance history
3. Check attendance statistics
4. View attendance by class
**Expected Result**: 
- Attendance data displayed correctly
- Statistics accurate
- Class-wise breakdown available

### **Test Case 5.4: Payment Management**
**Objective**: Verify student can manage payments
**Test Steps**:
1. Navigate to "Payments" section
2. View payment history
3. Make new payment
4. Use Stripe payment form
5. Enter test card details
6. Complete payment
7. View payment confirmation
**Expected Result**: 
- Payment form loads correctly
- Stripe integration works
- Test payments processed
- Payment history updated
- Receipt generated

**Test Card Data**:
- **Successful Payment**: `4242 4242 4242 4242`
- **Declined Payment**: `4000 0000 0000 0002`
- **Expiry**: Any future date (e.g., 12/34)
- **CVC**: Any 3 digits (e.g., 123)

---

## 💳 Payment System Testing

### **Test Case 6.1: Stripe Integration**
**Objective**: Verify Stripe payment processing works correctly
**Test Steps**:
1. Login as student
2. Navigate to payments
3. Enter payment amount (minimum Rs. 50)
4. Enter payment description
5. Click "Make Payment"
6. Enter test card details
7. Complete payment
**Expected Result**: 
- Payment intent created
- Stripe form loads
- Payment processed successfully
- Transaction recorded in database
- Payment history updated

### **Test Case 6.2: Payment Validation**
**Objective**: Verify payment validation works
**Test Steps**:
1. Try to make payment with amount < Rs. 50
2. Try to make payment without description
3. Try to make payment with invalid card
**Expected Result**: 
- Validation errors displayed
- Payment not processed
- User informed of issues

### **Test Case 6.3: Payment History**
**Objective**: Verify payment history displays correctly
**Test Steps**:
1. Make several test payments
2. View payment history
3. Check payment details
4. Verify transaction IDs
**Expected Result**: 
- All payments listed
- Details accurate
- Transaction IDs unique
- Status correct

---

## 🔔 Notification System Testing

### **Test Case 7.1: Real-Time Notifications**
**Objective**: Verify real-time notifications work
**Test Steps**:
1. Login as super admin in one browser
2. Login as teacher admin in another browser
3. Delete teacher admin account
4. Check for real-time notification
**Expected Result**: 
- Notification appears instantly
- Socket.IO connection active
- Browser notification shown (if permitted)

### **Test Case 7.2: Notification Types**
**Objective**: Verify different notification types work
**Test Steps**:
1. Trigger different system events
2. Check notification types
3. Verify notification content
**Expected Result**: 
- Different notification types displayed
- Content appropriate for event
- Icons match notification type

### **Test Case 7.3: Notification Management**
**Objective**: Verify notification management features
**Test Steps**:
1. View notifications
2. Mark notification as read
3. Mark all notifications as read
4. Delete notifications
**Expected Result**: 
- Read status updated
- Count badges updated
- Notifications managed correctly

---

## 📱 Mobile App Testing

### **Test Case 8.1: Mobile Login**
**Objective**: Verify mobile app login works
**Test Steps**:
1. Open mobile app
2. Enter credentials
3. Login
4. Check dashboard
**Expected Result**: 
- Login successful
- Dashboard loads
- Navigation works

### **Test Case 8.2: Mobile Notifications**
**Objective**: Verify mobile notifications work
**Test Steps**:
1. Enable push notifications
2. Trigger system event
3. Check mobile notification
**Expected Result**: 
- Push notification received
- Notification content correct
- App opens on notification tap

---

## 🔧 System Integration Testing

### **Test Case 9.1: Database Operations**
**Objective**: Verify all database operations work correctly
**Test Steps**:
1. Perform CRUD operations on all entities
2. Check data integrity
3. Verify foreign key constraints
4. Test transaction rollback
**Expected Result**: 
- All operations successful
- Data integrity maintained
- Constraints enforced
- Rollbacks work

### **Test Case 9.2: API Endpoints**
**Objective**: Verify all API endpoints work correctly
**Test Steps**:
1. Test all GET endpoints
2. Test all POST endpoints
3. Test all PUT endpoints
4. Test all DELETE endpoints
5. Verify authentication required
**Expected Result**: 
- All endpoints respond correctly
- Authentication enforced
- Error handling works
- Response format correct

### **Test Case 9.3: File Upload**
**Objective**: Verify file upload functionality
**Test Steps**:
1. Upload different file types
2. Test file size limits
3. Verify file storage
4. Test file download
**Expected Result**: 
- Files uploaded successfully
- Size limits enforced
- Files stored correctly
- Downloads work

---

## 🚨 Error Handling Testing

### **Test Case 10.1: Network Errors**
**Objective**: Verify system handles network errors gracefully
**Test Steps**:
1. Disconnect internet
2. Try to perform operations
3. Reconnect internet
4. Check system recovery
**Expected Result**: 
- Error messages displayed
- System doesn't crash
- Recovery after reconnection

### **Test Case 10.2: Invalid Data**
**Objective**: Verify system handles invalid data correctly
**Test Steps**:
1. Submit forms with invalid data
2. Try to access non-existent resources
3. Test boundary conditions
**Expected Result**: 
- Validation errors displayed
- System doesn't crash
- User informed of issues

### **Test Case 10.3: Concurrent Access**
**Objective**: Verify system handles concurrent users
**Test Steps**:
1. Login multiple users simultaneously
2. Perform operations concurrently
3. Check data consistency
**Expected Result**: 
- No data corruption
- Operations complete successfully
- System remains stable

---

## 🔒 Security Testing

### **Test Case 11.1: Authentication Security**
**Objective**: Verify authentication security measures
**Test Steps**:
1. Try to access protected routes without token
2. Try to use expired token
3. Try to use invalid token
4. Test password requirements
**Expected Result**: 
- Unauthorized access blocked
- Expired tokens rejected
- Invalid tokens rejected
- Strong passwords enforced

### **Test Case 11.2: Authorization Security**
**Objective**: Verify role-based access control
**Test Steps**:
1. Try to access admin features as student
2. Try to access super admin features as teacher admin
3. Test cross-role access attempts
**Expected Result**: 
- Unauthorized access blocked
- Role restrictions enforced
- Proper error messages

### **Test Case 11.3: Data Security**
**Objective**: Verify data security measures
**Test Steps**:
1. Check sensitive data encryption
2. Verify password hashing
3. Test SQL injection prevention
4. Check XSS prevention
**Expected Result**: 
- Sensitive data encrypted
- Passwords properly hashed
- SQL injection prevented
- XSS attacks prevented

---

## 📊 Performance Testing

### **Test Case 12.1: Load Testing**
**Objective**: Verify system performance under load
**Test Steps**:
1. Simulate multiple concurrent users
2. Monitor response times
3. Check memory usage
4. Test database performance
**Expected Result**: 
- Response times acceptable
- Memory usage stable
- Database performs well
- No crashes or errors

### **Test Case 12.2: Scalability Testing**
**Objective**: Verify system scales with data growth
**Test Steps**:
1. Add large amounts of test data
2. Monitor system performance
3. Test with many users
4. Check database performance
**Expected Result**: 
- System remains responsive
- Performance acceptable
- No memory leaks
- Database handles load

---

## 🌐 Browser Compatibility Testing

### **Test Case 13.1: Cross-Browser Testing**
**Objective**: Verify system works across different browsers
**Test Steps**:
1. Test in Chrome
2. Test in Firefox
3. Test in Safari
4. Test in Edge
**Expected Result**: 
- All features work in all browsers
- UI consistent across browsers
- No browser-specific issues

### **Test Case 13.2: Responsive Design**
**Objective**: Verify responsive design works
**Test Steps**:
1. Test on desktop
2. Test on tablet
3. Test on mobile
4. Test different screen sizes
**Expected Result**: 
- UI adapts to screen size
- All features accessible
- Touch interactions work
- No horizontal scrolling

---

## 📝 Test Execution Checklist

### **Pre-Test Setup**
- [ ] Backend server running on port 5000
- [ ] Frontend running on port 3000
- [ ] Database connected and populated with test data
- [ ] Stripe test keys configured
- [ ] Socket.IO server running
- [ ] Test user accounts created

### **Test Environment**
- [ ] Chrome browser (latest version)
- [ ] Firefox browser (latest version)
- [ ] Mobile device/emulator
- [ ] Network connection stable
- [ ] Test data prepared

### **Test Execution**
- [ ] Execute test cases in order
- [ ] Document any failures
- [ ] Take screenshots of issues
- [ ] Record test results
- [ ] Verify fixes for failed tests

### **Post-Test Cleanup**
- [ ] Clear test data
- [ ] Reset system state
- [ ] Document test results
- [ ] Report any issues found

---

## 🐛 Bug Reporting Template

### **Bug Report Format**
```
**Bug Title**: [Brief description]

**Severity**: [Critical/High/Medium/Low]

**Environment**: 
- Browser: [Chrome/Firefox/Safari/Edge]
- Version: [Version number]
- OS: [Windows/Mac/Linux]

**Steps to Reproduce**:
1. [Step 1]
2. [Step 2]
3. [Step 3]

**Expected Result**: [What should happen]

**Actual Result**: [What actually happened]

**Screenshots**: [If applicable]

**Additional Notes**: [Any other relevant information]
```

---

## ✅ Test Completion Criteria

### **All Test Cases Must Pass**
- [ ] Authentication tests pass
- [ ] Authorization tests pass
- [ ] User role tests pass
- [ ] Payment system tests pass
- [ ] Notification system tests pass
- [ ] Mobile app tests pass
- [ ] Security tests pass
- [ ] Performance tests pass
- [ ] Browser compatibility tests pass

### **No Critical Bugs**
- [ ] No security vulnerabilities
- [ ] No data loss issues
- [ ] No system crashes
- [ ] No authentication bypasses

### **Performance Requirements Met**
- [ ] Page load times < 3 seconds
- [ ] API response times < 1 second
- [ ] Database queries optimized
- [ ] Memory usage stable

---

## 📋 Test Results Summary

| Test Category | Total Cases | Passed | Failed | Pass Rate |
|---------------|-------------|--------|--------|-----------|
| Authentication | 5 | - | - | - |
| Super Admin | 4 | - | - | - |
| Teacher Admin | 4 | - | - | - |
| Teacher | 2 | - | - | - |
| Student | 4 | - | - | - |
| Payment System | 3 | - | - | - |
| Notifications | 3 | - | - | - |
| Mobile App | 2 | - | - | - |
| System Integration | 3 | - | - | - |
| Error Handling | 3 | - | - | - |
| Security | 3 | - | - | - |
| Performance | 2 | - | - | - |
| Browser Compatibility | 2 | - | - | - |
| **Total** | **44** | **-** | **-** | **-** |

---

## 🎯 Conclusion

This comprehensive manual testing document covers all major functionalities of the Smart Tuition System. Execute these test cases systematically to ensure the system works correctly across all user roles and scenarios.

**Remember**: 
- Test thoroughly before deployment
- Document all issues found
- Verify fixes before closing test cases
- Maintain test data consistency
- Update test cases as system evolves 