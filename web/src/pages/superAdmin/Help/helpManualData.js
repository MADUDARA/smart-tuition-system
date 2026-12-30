import React from 'react';
import {
    Dashboard as DashboardIcon,
    SupervisorAccount as SubAdminIcon,
    AdminPanelSettings as AdminIcon,
    People as PeopleIcon,
    School as SchoolIcon,
    Class as ClassIcon,
    Payment as PaymentIcon,
    Assessment as AssessmentIcon,
    Notifications as NotificationsIcon,
    Settings as SettingsIcon,
    AccountCircle as ProfileIcon,
    ManageAccounts as CustomRoleIcon,
    EventAvailable as AttendanceIcon,
    History as ActivityIcon,
} from '@mui/icons-material';

// ============================================================
// SUPER ADMIN USER MANUAL
// ============================================================
export const SUPER_ADMIN_CONFIG = {
    roleLabel: 'Super Admin',
    title: 'Super Admin User Manual & Help Center',
    subtitle: 'Complete feature-by-feature administrator guide',
    quickStartTitle: 'Quick Start: 5-Step Institute Setup Workflow',
    manualHeading: 'Super Admin Complete Feature Manual',
    searchPlaceholder:
        'Search Super Admin features (e.g., classroom, refund, free card, custom role, logo, revenue, PDF)...',
    categories: [
        { key: 'all', label: 'All Modules' },
        { key: 'overview', label: 'Dashboard & Reports' },
        { key: 'admins', label: 'Admin & Custom Roles' },
        { key: 'users', label: 'Students & Teachers' },
        { key: 'academics', label: 'Classes & Classrooms' },
        { key: 'billing', label: 'Payments & Free Cards' },
        { key: 'system', label: 'Settings & Security' },
    ],
    quickStart: [
        {
            step: '1',
            title: 'Configure Organization & Classrooms',
            description:
                'Open Settings to set your institute name, logo, theme colors, subjects, A/L exam years, and physical classrooms.',
            path: '/super-admin/settings',
        },
        {
            step: '2',
            title: 'Create Admin Staff Accounts',
            description: 'Add Sub Admins and Teacher’s Admins under the Admin menu to delegate day-to-day operations.',
            path: '/super-admin/sub-admin',
        },
        {
            step: '3',
            title: 'Register Teachers & Assign Admins',
            description: 'Add teachers under Users → Teachers and link each teacher to their Teacher’s Admin.',
            path: '/super-admin/teachers',
        },
        {
            step: '4',
            title: 'Create Classes & Assign Classrooms',
            description: 'Set up Theory, Revision, or Paper classes with fees and timetables, then assign physical classrooms.',
            path: '/super-admin/class',
        },
        {
            step: '5',
            title: 'Enroll Students & Record Payments',
            description: 'Register students, issue receipts or Free Cards under Payments, and monitor live revenue on the Dashboard.',
            path: '/super-admin/payments',
        },
    ],
    sections: [
        {
            id: 'sa-dashboard',
            category: 'overview',
            title: '1. Dashboard & Live Revenue Analytics',
            path: '/super-admin/dashboard',
            badge: 'Core Overview',
            icon: <DashboardIcon />,
            summary:
                'Central command center displaying live institute headcounts and real-time monthly revenue trends pulled directly from completed payments.',
            capabilities: [
                'Live KPI cards showing Total Students, Total Teachers, Total Sub-Admins, and Total Teacher Admins.',
                'Live Revenue Overview Area Chart aggregating completed revenue from financial transactions and approved payment requests (refunded payments are automatically excluded).',
                'Header summary displaying All-Time Total Revenue, This Month’s Revenue, and total completed payment count.',
                'Hover tooltips showing exact LKR revenue and payment count per month.',
                'Auto-refreshes every 30 seconds and whenever the browser tab regains focus, plus a manual Refresh button.',
            ],
            steps: [
                'Click "Dashboard" in the left sidebar after signing in through Administrator Sign In.',
                'Review the four live KPI cards at the top for current active user totals.',
                'Hover over any point on the Revenue Overview chart to inspect that month’s revenue and transaction count.',
                'Click the Refresh icon next to the "Live Data" badge at any time to immediately pull newly recorded payments.',
            ],
            tip: 'Whenever a payment is recorded, approved, or refunded on the Payments page, the Revenue Overview chart updates automatically.',
        },
        {
            id: 'sa-sub-admin',
            category: 'admins',
            title: '2. Sub Admin Management',
            path: '/super-admin/sub-admin',
            badge: 'Admin Control',
            icon: <SubAdminIcon />,
            summary:
                'Create and govern Sub Admin accounts (Gen_Sub-admin_XXX) who assist with student administration, payments, classes, and classroom scheduling.',
            capabilities: [
                'Register new Sub Admins with name, email, phone, address, and ID card upload.',
                'Search, filter, inspect full profiles, and edit existing Sub Admin details.',
                'Block or unblock Sub Admin accounts to immediately revoke or restore portal access.',
                'Receive automatic Super Admin audit notifications whenever a Sub Admin adds, edits, refunds, or deletes records.',
                'Delete Sub Admin accounts when staff leave the institute.',
            ],
            steps: [
                'Expand "Admin" in the sidebar and click "Sub Admin".',
                'Click "Add Sub Admin", fill in the required account details, upload an ID card if needed, and submit.',
                'Use the search bar to locate an existing Sub Admin, then use the row action icons to View, Edit, Block/Unblock, or Delete.',
                'Monitor Sub Admin actions in real time via the Notifications page.',
            ],
            tip: 'Sub Admins cannot directly register or delete teachers without Super Admin approval—they submit Teacher Action Requests for your review on the Teachers page.',
        },
        {
            id: 'sa-teacher-admin',
            category: 'admins',
            title: "3. Teacher's Admin Management & Teacher Assignments",
            path: '/super-admin/teacher-admin',
            badge: 'Admin Control',
            icon: <AdminIcon />,
            summary:
                "Manage Teacher's Admins (Gen_Teacher-admin_XXX) who run day-to-day class LMS, attendance, materials, MCQ papers, and student device approvals for specific teachers.",
            capabilities: [
                "Create, edit, block/unblock, and delete Teacher's Admin accounts with ID card generation.",
                "Assign one or more Teachers to a Teacher's Admin so they only see and manage those teachers' classes and students.",
                'Reassign or remove teacher-to-admin relationships at any time without losing class data.',
                "Inspect assigned teachers and contact details for each Teacher's Admin.",
            ],
            steps: [
                'Expand "Admin" in the sidebar and open "Teacher\'s Admin".',
                'Click "Add Teacher\'s Admin" to register a new coordinator and generate their login credentials and ID card.',
                'Click the Assign Teacher action on a Teacher’s Admin and select the teachers they are responsible for.',
                'To remove an assignment, open the assignment dialog or list and click Remove next to the teacher.',
            ],
            tip: "Teacher's Admins automatically inherit scoped access to only their assigned teachers' classes, enrolled students, attendance, and device change requests.",
        },
        {
            id: 'sa-custom-roles',
            category: 'admins',
            title: '4. Custom Admin & Custom User Types',
            path: '/super-admin/settings',
            badge: 'Super Admin Only',
            icon: <CustomRoleIcon />,
            summary:
                'Extend the platform with your own custom staff or user roles (e.g., Cashier, Receptionist, Academic Coordinator) with granular page-level permissions.',
            capabilities: [
                'Create Custom Admin Types (appear under Admin in the sidebar) and Custom User Types (appear under Users in the sidebar).',
                'Choose exact allowed modules per role: Dashboard, Teacher’s Admin, Students, Teachers, Class, Payments, Reports, Notifications, and Help.',
                'Manage accounts for every custom type from its dedicated sidebar menu entry (Add, Edit, Block/Unblock, Delete).',
                'Edit permissions or remove unused custom types anytime from Organization Settings.',
            ],
            steps: [
                'Go to Settings → Organization Settings and scroll to the Custom Admin & User Types section.',
                'Click "Add Custom Admin Type" or "Add Custom User Type", enter a label (e.g., "Finance Clerk"), and check the allowed permissions.',
                'Save the role—a new menu item automatically appears under Admin or Users in the sidebar.',
                'Open that new sidebar item to create and manage user accounts belonging to that custom role.',
            ],
            tip: 'Super Admin-only operations (uploading the organization logo, resetting system defaults, or managing custom role definitions) remain protected even from custom admin roles.',
        },
        {
            id: 'sa-students',
            category: 'users',
            title: '5. Student Management',
            path: '/super-admin/students',
            badge: 'User Management',
            icon: <PeopleIcon />,
            summary:
                'Full lifecycle management for student accounts (STUXXXXXX), including academic profiles, parent contact info, ID cards, blocking, and safe deletion.',
            capabilities: [
                'Register students with personal details, NIC, gender, school name, A/L exam year, shy attempt, subjects, address, and parent/guardian details.',
                'Upload student ID cards / profile images and generate downloadable student ID cards.',
                'Search students by name, Student ID, email, phone, or school, and filter by status (Active / Inactive / Blocked).',
                'Block or unblock a student to immediately suspend or restore portal access.',
                'Safe deletion with a Deletion Impact preview showing linked enrollments, payments, and attendance before confirming.',
            ],
            steps: [
                'Expand "Users" in the sidebar and click "Students".',
                'Click "Add Student", complete the student and parent fields, and save to generate a unique Student ID.',
                'Use the search and status filter controls to find any student record.',
                'Click the action buttons on a student row to View Details, Edit Profile, Block/Unblock, or Delete.',
            ],
            tip: 'Blocking a student preserves all historical payment receipts, exam results, and attendance logs while preventing login—use Block instead of Delete whenever you want to keep audit records.',
        },
        {
            id: 'sa-teachers',
            category: 'users',
            title: '6. Teacher Management & Sub Admin Request Approvals',
            path: '/super-admin/teachers',
            badge: 'User Management',
            icon: <SchoolIcon />,
            summary:
                'Manage faculty profiles (TCH_XXX) and approve or reject teacher add/edit/delete requests submitted by Sub Admins.',
            capabilities: [
                'Directly register new teachers with subjects, qualifications, years of experience, bio, phone, address, and profile photo/ID card.',
                'Edit teacher details, toggle Active/Blocked status, or remove teacher accounts.',
                'Review the pending Teacher Requests queue submitted by Sub Admins with a live pending counter badge.',
                'Approve requests (automatically applying the requested create/update/delete) or Reject with a reason.',
            ],
            steps: [
                'Expand "Users" in the sidebar and click "Teachers".',
                'Click "Add Teacher" to register a new teacher directly as Super Admin.',
                'If a pending badge is visible on the Requests tab/button, open it to inspect Sub Admin requests.',
                'Click "Approve" to commit the change or "Reject" with an explanation to notify the Sub Admin.',
            ],
            tip: 'After creating a teacher, assign them to a Teacher’s Admin (Admin → Teacher’s Admin) and create their classes under the Class page.',
        },
        {
            id: 'sa-classes',
            category: 'academics',
            title: '7. Class Management & Classroom Assignment',
            path: '/super-admin/class',
            badge: 'Academics',
            icon: <ClassIcon />,
            summary:
                'Create and maintain all tuition classes, schedules, fees, content protection policies, and physical classroom assignments with instant notifications.',
            capabilities: [
                'Create classes specifying Subject, Class Type (Theory / Revision / Paper), A/L Year, assigned Teacher, monthly fee, cover image, and multi-slot weekly schedule.',
                'Configure online security policies per class (allow/block student screenshots and screen recording).',
                'Assign Classroom / Change Classroom: pick a physical room from Organization Settings, check available equipment, add notes, and broadcast real-time notifications.',
                'Release Classroom manually at any time—or let the system auto-release when a class status is changed to "Finished".',
                'Edit class details, filter by subject/status/teacher, or delete classes.',
            ],
            steps: [
                'Click "Class" in the left sidebar.',
                'Click "Add Class", select the teacher, subject, class type, A/L year, fee, and weekly schedule slots, then save.',
                'On any class card, click "Assign Classroom" (or "Change Classroom"), select a room from the Classroom dropdown, choose equipment & notification recipients, and click "Assign Classroom & Send Notifications".',
                'When a class finishes or moves rooms, click "Release Classroom" to free the hall and notify staff.',
            ],
            tip: 'Need more halls or buildings in the Assign Classroom dropdown? Add them once under Settings → Academic & Classroom Setup and they appear immediately here.',
        },
        {
            id: 'sa-payments',
            category: 'billing',
            title: '8. Payments, Receipts, Refunds & Free Cards',
            path: '/super-admin/payments',
            badge: 'Billing & Finance',
            icon: <PaymentIcon />,
            summary:
                'Complete tuition fee collection hub with KPI totals, cash/bank/card recording, printable & emailable PDF receipts, refunds, and scholarship Free Cards.',
            capabilities: [
                'Live KPI summary cards: Total Collected, Collected Today, Collected This Month, Completed Payments, and Cash / Bank Transfer / Card breakdown.',
                'Record student payments for enrolled classes with billing month, payment date, reference number, and optional auto-open receipt.',
                'View, Print, Download PDF, or Email official branded payment receipts directly to students.',
                'Process Refunds with a reason—automatically marks the original payment as "refunded", logs a refund transaction, and removes it from net revenue.',
                'Manage Free Cards tab: grant active Free Cards per student & class and end/revoke Free Cards anytime.',
            ],
            steps: [
                'Click "Payments" in the sidebar.',
                'Click "Record Payment", select the Student and their enrolled Class, verify the amount, choose Cash / Bank Transfer / Card, set the billing month, and save.',
                'Click the Receipt icon on any completed row to print, download PDF, or email the receipt to the student.',
                'To issue a refund, click the Refund icon on a completed payment, enter the reason, and confirm.',
                'Switch to the "Free Cards" tab to grant, filter, or revoke student Free Cards.',
            ],
            tip: 'Recording a payment or granting a Free Card immediately unlocks that student’s access to the class LMS, live sessions, and materials for the billing month.',
        },
        {
            id: 'sa-reports',
            category: 'overview',
            title: '9. Reports & PDF / CSV Exports',
            path: '/super-admin/reports',
            badge: 'Analytics & Export',
            icon: <AssessmentIcon />,
            summary:
                'Generate executive financial, class performance, and student enrollment reports with one-click branded PDF and CSV downloads.',
            capabilities: [
                'Financial Reports (Super Admin exclusive): inspect annual or complete transaction ledgers with revenue, expense, and net totals.',
                'Class & Enrollment Reports: analyze active classes, subject distribution, enrollment counts, and attendance averages.',
                'Student Reports: review student rosters and status breakdowns across the institute.',
                'Export cleanly formatted, organization-branded PDF reports or raw CSV spreadsheets for external accounting.',
            ],
            steps: [
                'Click "Reports" in the left sidebar.',
                'Choose the report type (Financial, Classes, or Students) and select your desired scope/year filter.',
                'Review the on-screen summary cards and transaction/record tables.',
                'Click "Download PDF" for a formatted printable report or "Export CSV" for spreadsheet analysis.',
            ],
            tip: 'Your Organization Name, Tagline, and Currency from Settings are automatically embedded in every generated PDF report header.',
        },
        {
            id: 'sa-notifications',
            category: 'system',
            title: '10. Real-Time Notifications & Audit Alerts',
            path: '/super-admin/notifications',
            badge: 'Monitoring',
            icon: <NotificationsIcon />,
            summary:
                'Stay informed in real time via Socket.IO push notifications for Sub Admin actions, payment activity, teacher requests, and classroom updates.',
            capabilities: [
                'Instant live alerts when Sub Admins create, edit, delete, or refund records.',
                'Notifications for incoming Teacher Action Requests awaiting Super Admin approval.',
                'Classroom assignment and classroom release broadcasts.',
                'Filter between All and Unread notifications, mark individual items as read, or click "Mark All as Read".',
            ],
            steps: [
                'Click the bell icon in the top bar or open "Notifications" in the left sidebar.',
                'Review recent alerts ordered newest-first with sender and timestamp metadata.',
                'Click a notification to mark it read, or use "Mark All as Read" to clear the unread badge.',
            ],
            tip: 'Super Admins automatically join the real-time super_admin_room channel on login so critical audit alerts appear without refreshing the browser.',
        },
        {
            id: 'sa-settings',
            category: 'system',
            title: '11. Organization Settings, Branding, Theme & Languages',
            path: '/super-admin/settings',
            badge: 'System Config',
            icon: <SettingsIcon />,
            summary:
                'White-label the entire system—customize logo, colors, subjects, classrooms, custom roles, multi-language interface, dark mode, and password security.',
            capabilities: [
                'Organization Identity: update Institute Name, Tagline, Support Email, Phone, Address, and Currency.',
                'Logo Upload: upload or remove your institute logo (displayed across login pages, sidebar, ID cards, and PDF receipts).',
                'Theme Customization: pick curated Theme Presets or customize Light & Dark mode colors with live preview and Reset to Default.',
                'Academic & Classroom Lists: add or remove Subjects, Class Types, A/L Exam Years, and Physical Classrooms (Building, Floor, Capacity).',
                'Custom Roles: create, edit, and delete Custom Admin Types and Custom User Types.',
                'Language & Appearance: switch between English, Sinhala (සිංහල), and Tamil (தமிழ்), toggle Dark Mode, and change your Super Admin password.',
            ],
            steps: [
                'Click your avatar / Settings icon in the top bar (or navigate to /super-admin/settings).',
                'Update Organization Identity, upload a logo, or choose a color theme preset to preview changes live.',
                'Add or edit Subjects, Class Types, A/L Years, or Classrooms in the Academic & Classroom Setup section.',
                'Click "Save Settings" to persist all updates globally for every user across the platform.',
            ],
            tip: 'Changes to Organization Name, Logo, and Theme Colors propagate automatically to all portals (Super Admin, Sub Admin, Teacher, Student, and Login pages).',
        },
        {
            id: 'sa-profile',
            category: 'system',
            title: '12. Super Admin Profile & Account Security',
            path: '/super-admin/profile',
            badge: 'Account',
            icon: <ProfileIcon />,
            summary: 'Maintain your personal Super Admin account details, profile picture, and password security.',
            capabilities: [
                'View and update your Super Admin name, email, and phone number.',
                'Update your account password securely (passwords are bcrypt-hashed in PostgreSQL).',
                'Review active role badge and account status.',
            ],
            steps: [
                'Click your profile avatar in the top-right header and select "Profile".',
                'Edit your contact details or click Change Password to update your credentials.',
                'Save changes and always click "Logout" in the sidebar when finishing on a shared computer.',
            ],
            tip: 'Use a strong password combining uppercase, lowercase, numbers, and symbols for all Super Admin accounts.',
        },
    ],
    faqs: [
        {
            question: 'Why did the Dashboard Revenue Overview chart update automatically?',
            answer: 'The Revenue Overview chart fetches live aggregated totals from completed rows in financial_transactions and approved payment_requests via /api/stats/revenue/monthly. Refunded payments are excluded automatically, and the chart refreshes every 30 seconds or when you click its Refresh icon.',
        },
        {
            question: 'How do I add a new physical classroom/hall so it appears in Assign Classroom?',
            answer: 'Go to Settings → Organization Settings → Academic & Classroom Setup, add the new classroom with its Building, Floor, and Capacity, and save. It will immediately appear in the Assign Classroom dropdown on the Class page.',
        },
        {
            question: 'Can Super Admin assign and release classrooms, or only Sub Admin?',
            answer: 'Both Super Admin and Sub Admin can assign, change, and release classrooms from the Class page. Releasing a classroom clears the assignment and broadcasts a real-time availability notification.',
        },
        {
            question: 'How do Sub Admin teacher requests work?',
            answer: 'When a Sub Admin wants to register, edit, or delete a teacher, the system creates a pending Teacher Action Request. Open Users → Teachers as Super Admin to review the pending queue and Approve or Reject each request.',
        },
        {
            question: 'What is the difference between Blocking and Deleting a user?',
            answer: 'Blocking immediately stops the user from logging in or using existing tokens while preserving all payment history, enrollments, attendance, and exam records. Deleting permanently removes the account (students show a deletion impact summary first).',
        },
        {
            question: 'How do Free Cards affect student class access?',
            answer: 'Granting an active Free Card under Payments → Free Cards gives that student full access to the selected class (materials, live streams, MCQ papers) without requiring monthly fee payments until the Free Card is ended.',
        },
        {
            question: 'How do I create a custom staff role with limited page access?',
            answer: 'Open Settings → Organization Settings → Custom Admin & User Types, click Add Custom Admin Type (or User Type), select only the specific pages/permissions that role should see, and save. A new menu section appears in your sidebar to create accounts for that role.',
        },
        {
            question: 'How do I change the system language or institute branding?',
            answer: 'Open Settings to switch between English, Sinhala, and Tamil, toggle Dark/Light Mode, upload your institute logo, and pick or customize theme colors.',
        },
    ],
};

// ============================================================
// SUB ADMIN USER MANUAL (Strictly Sub Admin Features Only)
// ============================================================
export const SUB_ADMIN_CONFIG = {
    roleLabel: 'Sub Admin',
    title: 'Sub Admin User Manual & Help Center',
    subtitle: 'Complete guide to Sub Admin operations, approvals, payments, and classes',
    quickStartTitle: 'Quick Start: Daily Sub Admin Operations Workflow',
    manualHeading: 'Sub Admin Feature Manual',
    searchPlaceholder:
        'Search Sub Admin features (e.g., student, teacher request, classroom, payment, receipt, free card, report)...',
    categories: [
        { key: 'all', label: 'All Modules' },
        { key: 'overview', label: 'Dashboard & Activities' },
        { key: 'staff', label: "Teacher's Admin & Teachers" },
        { key: 'students', label: 'Students' },
        { key: 'academics', label: 'Classes & Classrooms' },
        { key: 'billing', label: 'Payments & Free Cards' },
        { key: 'system', label: 'Reports, Notifications & Settings' },
    ],
    quickStart: [
        {
            step: '1',
            title: 'Check Dashboard & Notifications',
            description: 'Review active counts, recent institute activities, and responses to your submitted teacher requests.',
            path: '/subadmin/dashboard',
        },
        {
            step: '2',
            title: 'Register & Manage Students',
            description: 'Add new students, update profiles, issue ID cards, or block/unblock student accounts.',
            path: '/subadmin/students',
        },
        {
            step: '3',
            title: 'Coordinate Teachers & Admins',
            description: "Manage Teacher's Admins, assign teachers to them, or submit Teacher Action Requests for Super Admin approval.",
            path: '/subadmin/teachers',
        },
        {
            step: '4',
            title: 'Schedule Classes & Classrooms',
            description: 'Create or edit classes and assign or release physical classrooms with instant alerts.',
            path: '/subadmin/class',
        },
        {
            step: '5',
            title: 'Collect Fees & Issue Free Cards',
            description: 'Record Cash, Bank Transfer, or Card payments, email/print receipts, and manage Free Cards.',
            path: '/subadmin/payments',
        },
    ],
    sections: [
        {
            id: 'sub-dashboard',
            category: 'overview',
            title: '1. Sub Admin Dashboard',
            path: '/subadmin/dashboard',
            badge: 'Overview',
            icon: <DashboardIcon />,
            summary:
                'Your daily operational overview displaying live student, teacher, Teacher’s Admin, and class statistics with quick navigation.',
            capabilities: [
                'Live summary cards showing Total Students, Total Teachers, Total Teacher’s Admins, and Active Classes.',
                'Quick access to recent institute activities and operational metrics.',
                'One-click Refresh button to pull the latest numbers from the server.',
            ],
            steps: [
                'Sign in via Administrator Sign In to open the Sub Admin Dashboard automatically.',
                'Review the live KPI cards to monitor current institute enrollment and staffing.',
                'Click Refresh whenever you want to reload updated counts after registering users or classes.',
            ],
            tip: 'All administrative changes you make (adding students, recording payments, editing classes, etc.) are automatically logged and shared with the Super Admin for audit visibility.',
        },
        {
            id: 'sub-teacher-admin',
            category: 'staff',
            title: "2. Teacher's Admin Management & Assignments",
            path: '/subadmin/teacher-admin',
            badge: 'Staff Coordination',
            icon: <AdminIcon />,
            summary:
                "Register and manage Teacher's Admins and assign which teachers each Teacher's Admin coordinates.",
            capabilities: [
                "Add new Teacher's Admin accounts with ID card generation and contact details.",
                "Edit Teacher's Admin profiles and block/unblock accounts as needed.",
                "Assign one or more teachers to a Teacher's Admin so they can manage those teachers' classes, attendance, and students.",
                'Remove or update teacher assignments anytime.',
            ],
            steps: [
                'Expand "Admin" in the left sidebar and click "Teacher\'s Admin".',
                'Click "Add Teacher\'s Admin", complete the registration form, and submit.',
                'Use the Assign Teacher option on a Teacher’s Admin row/card to link teachers to them.',
                'Click Edit or Block/Unblock on any record to update their details or access.',
            ],
            tip: "Make sure every active teacher is assigned to a Teacher's Admin so attendance, LMS materials, and student device change requests are handled smoothly.",
        },
        {
            id: 'sub-students',
            category: 'students',
            title: '3. Student Management',
            path: '/subadmin/students',
            badge: 'Student Operations',
            icon: <PeopleIcon />,
            summary:
                'Register new students, maintain student & parent profiles, manage student ID cards, and control account status.',
            capabilities: [
                'Register students with personal details, NIC, gender, school, A/L exam year, shy attempt, subjects, and parent/guardian contact info.',
                'Upload and preview student ID cards and profile details.',
                'Search students by name, Student ID, email, phone, or school, and filter by Active / Inactive / Blocked status.',
                'Edit student profiles, block/unblock accounts, or delete accounts after reviewing deletion impact.',
            ],
            steps: [
                'Expand "Users" in the sidebar and click "Students".',
                'Click "Add Student", enter the student and guardian information, and save to generate a unique Student ID.',
                'Use the search box and status filter to locate any student.',
                'Use the action icons on a student row to View, Edit, Block/Unblock, or Delete.',
            ],
            tip: 'Use Block instead of Delete if a student temporarily leaves—blocking keeps their payment receipts and academic history intact.',
        },
        {
            id: 'sub-teachers',
            category: 'staff',
            title: '4. Teachers & Super Admin Approval Requests',
            path: '/subadmin/teachers',
            badge: 'Approval Workflow',
            icon: <SchoolIcon />,
            summary:
                'View faculty records and submit Teacher Action Requests (Add, Edit, or Delete) to the Super Admin for approval.',
            capabilities: [
                'Browse all active teachers, their subjects, qualifications, experience, and contact details.',
                'Submit a Request to Add a New Teacher, Edit Teacher Details, or Delete a Teacher.',
                'Track your submitted requests with live status badges (Pending, Approved, Rejected) and view Super Admin feedback.',
            ],
            steps: [
                'Expand "Users" in the sidebar and click "Teachers".',
                'Click "Request Add Teacher" (or Edit/Delete on an existing teacher) and enter the required details and reason.',
                'Submit the request—the Super Admin receives an instant notification to review it.',
                'Check the My Requests section or your Notifications to see when your request is Approved or Rejected.',
            ],
            tip: 'Teacher account additions, edits, and deletions require Super Admin approval for security, so always include clear details when submitting a request.',
        },
        {
            id: 'sub-classes',
            category: 'academics',
            title: '5. Class Management & Classroom Assignment',
            path: '/subadmin/class',
            badge: 'Academics & Halls',
            icon: <ClassIcon />,
            summary:
                'Create and maintain tuition classes, set timetables and fees, and assign or release physical classrooms with instant notifications.',
            capabilities: [
                'Create new classes with Subject, Class Type (Theory / Revision / Paper), A/L Year, Teacher, monthly fee, cover image, and weekly schedule slots.',
                'Edit class schedules, fees, status (Active / Finished), and online screenshot/recording settings.',
                'Assign Classroom / Change Classroom: select a room from configured classrooms, mark available equipment (Projector, Smart Board, AC, etc.), add notes, and notify students, teachers, and Teacher’s Admins.',
                'Release Classroom manually when a hall is vacated (classrooms also auto-release when a class is marked Finished).',
            ],
            steps: [
                'Click "Class" in the left sidebar.',
                'Click "Add Class" to set up a new class, or click Edit on an existing class card.',
                'Click "Assign Classroom" (or "Change Classroom") on a class card, pick the room from the Classroom dropdown, check equipment and notification recipients, and click "Assign Classroom & Send Notifications".',
                'Click "Release Classroom" whenever you need to free up an assigned hall.',
            ],
            tip: 'Need to add a new physical hall or building? You can add classrooms under Settings → Academic & Classroom Setup.',
        },
        {
            id: 'sub-payments',
            category: 'billing',
            title: '6. Payments, Receipts, Refunds & Free Cards',
            path: '/subadmin/payments',
            badge: 'Fee Collection',
            icon: <PaymentIcon />,
            summary:
                'Record student tuition payments, issue printable/emailable receipts, handle refunds, and manage student Free Cards.',
            capabilities: [
                'View real-time collection KPIs: Total Collected, Collected Today, This Month’s Collection, Completed Count, and Cash / Bank Transfer / Card totals.',
                'Record new student payments for enrolled classes with billing month, payment date, reference number, and notes.',
                'Preview, Print, Download PDF, or Email official payment receipts directly to students.',
                'Process Refunds with a required reason (automatically updates payment status to "refunded" and notifies the Super Admin).',
                'Free Cards tab: grant active Free Cards to students for specific classes and end/revoke Free Cards when no longer applicable.',
            ],
            steps: [
                'Click "Payments" in the left sidebar.',
                'Click "Record Payment", choose the Student and enrolled Class, select Cash / Bank Transfer / Card, set the billing month and amount, and save.',
                'Use the Receipt icon to view, print, download PDF, or email the receipt to the student.',
                'To refund a payment, click the Refund icon on a completed row, enter the reason, and confirm.',
                'Open the "Free Cards" tab to grant or end student Free Cards.',
            ],
            tip: 'Once a student’s payment is recorded or a Free Card is granted, their access to that class’s online LMS and materials unlocks automatically.',
        },
        {
            id: 'sub-reports',
            category: 'system',
            title: '7. Academic & Student Reports',
            path: '/subadmin/reports',
            badge: 'Reports & Export',
            icon: <AssessmentIcon />,
            summary:
                'Generate Class and Student reports and download formatted PDF or CSV files for institute administration.',
            capabilities: [
                'Generate Class Reports showing active classes, subject breakdowns, enrollments, and attendance summaries.',
                'Generate Student Reports with enrollment and status details.',
                'Export reports to branded PDF documents or CSV spreadsheets.',
            ],
            steps: [
                'Click "Reports" in the sidebar.',
                'Select an available report card (Classes Report or Students Report) and apply any filters.',
                'Click "Download PDF" or "Export CSV" to save the report.',
            ],
            tip: 'Financial Ledger and Annual Financial Reports are restricted to Super Admin accounts; for payment collection totals, use the Payments page.',
        },
        {
            id: 'sub-notifications',
            category: 'overview',
            title: '8. Notifications & Activity Log',
            path: '/subadmin/notifications',
            badge: 'Alerts & Logs',
            icon: <NotificationsIcon />,
            summary:
                'Receive real-time alerts on Teacher Request approvals/rejections, classroom availability, and review recent Sub Admin activities.',
            capabilities: [
                'Real-time Socket.IO notifications when the Super Admin approves or rejects your Teacher Action Requests.',
                'Classroom assignment and release alerts.',
                'Filter unread notifications and click "Mark All as Read".',
                'Review filtered Sub Admin activity history under Activities.',
            ],
            steps: [
                'Click "Notifications" in the sidebar (or the bell icon in the header) to view incoming alerts.',
                'Click any notification to mark it as read, or click "Mark All as Read".',
                'Open your Activity Log to filter past actions by role, action type, entity, or date range.',
            ],
            tip: 'Keep an eye on the notification bell after submitting a Teacher Request so you know immediately when the Super Admin approves it.',
        },
        {
            id: 'sub-settings',
            category: 'system',
            title: '9. Academic Settings, Preferences & Profile',
            path: '/subadmin/settings',
            badge: 'Settings & Profile',
            icon: <SettingsIcon />,
            summary:
                'Configure Subjects, Class Types, A/L Exam Years, and Classrooms, switch Dark Mode or Language, and manage your Sub Admin profile.',
            capabilities: [
                'Academic & Classroom Setup: add or remove Subjects, Class Types, A/L Exam Years, and Physical Classrooms (Building, Floor, Capacity).',
                'Appearance & Language: toggle Dark/Light Mode and switch between English, Sinhala (සිංහල), and Tamil (தமிழ்).',
                'Profile & Security: update your personal contact info and change your Sub Admin password.',
            ],
            steps: [
                'Click your avatar in the top-right bar to open Settings or Profile.',
                'In Settings, update Subjects, Class Types, A/L Years, or Classrooms and click Save.',
                'Switch Language or Dark Mode anytime, or click Change Password to update your login credentials.',
            ],
            tip: 'Organization Branding (Institute Name, Logo, Theme Colors) and Custom Role creation are managed exclusively by the Super Admin.',
        },
    ],
    faqs: [
        {
            question: 'Why do my teacher additions or edits show as "Pending"?',
            answer: 'For security and governance, Sub Admin requests to add, edit, or delete teachers are sent to the Super Admin as Teacher Action Requests. Once the Super Admin approves the request, the change takes effect automatically and you receive a notification.',
        },
        {
            question: 'How do I add a new classroom so it appears in Assign Classroom?',
            answer: 'Open Settings → Academic & Classroom Setup, add the new classroom with its Building, Floor, and Capacity, and save. It immediately becomes selectable in the Assign Classroom dialog on the Class page.',
        },
        {
            question: 'How do I email or print a payment receipt for a student?',
            answer: 'Go to Payments, locate the student’s completed payment row, and click the Receipt icon. Inside the receipt dialog you can Print, Download PDF, or click Email Receipt to send it directly to the student.',
        },
        {
            question: 'Why can’t I see Financial Reports or Custom Roles?',
            answer: 'Financial Ledger reports, Organization Branding/Logo/Themes, Sub Admin management, and Custom Role creation are Super Admin-only features. Sub Admins have full access to operational student, payment, class, classroom, and academic report tools.',
        },
        {
            question: 'How do I grant or revoke a student Free Card?',
            answer: 'Go to Payments and switch to the "Free Cards" tab. Click Grant Free Card, select the teacher/class and student, and save. To revoke it later, click End Free Card on the active Free Card entry.',
        },
        {
            question: 'How do I change the interface language or Dark Mode?',
            answer: 'Open Settings from your top-right account menu to toggle Dark Mode or switch between English, Sinhala (සිංහල), and Tamil (தமிழ்).',
        },
    ],
};

// ============================================================
// TEACHER'S ADMIN USER MANUAL
// ============================================================
export const TEACHER_ADMIN_CONFIG = {
    roleLabel: "Teacher's Admin",
    title: "Teacher's Admin User Manual & Help Center",
    subtitle: "Complete guide to managing your assigned teachers' classes, LMS, students, and attendance",
    quickStartTitle: "Quick Start: Teacher's Admin Daily Workflow",
    manualHeading: "Teacher's Admin Feature Manual",
    searchPlaceholder:
        'Search features (e.g., class LMS, live stream, MCQ paper, device request, class access, attendance)...',
    categories: [
        { key: 'all', label: 'All Modules' },
        { key: 'academics', label: 'Classes & LMS' },
        { key: 'students', label: 'Students & Devices' },
        { key: 'attendance', label: 'Attendance & Reports' },
        { key: 'system', label: 'Notifications & Settings' },
    ],
    quickStart: [
        {
            step: '1',
            title: 'Check Your Dashboard',
            description: 'Review assigned classes, enrolled student counts, and pending actions.',
            path: '/teachers-admin/dashboard',
        },
        {
            step: '2',
            title: 'Manage Class LMS Content',
            description: 'Open Classes to upload materials, host live sessions, and create MCQ speed tests.',
            path: '/teachers-admin/classes',
        },
        {
            step: '3',
            title: 'Control Student Access & Devices',
            description: 'Review enrolled students, grant/revoke per-class access, and approve device change requests.',
            path: '/teachers-admin/students',
        },
        {
            step: '4',
            title: 'Track Attendance',
            description: 'Record physical QR or online attendance for your assigned classes.',
            path: '/teachers-admin/attendance',
        },
    ],
    sections: [
        {
            id: 'ta-dashboard',
            category: 'academics',
            title: "1. Teacher's Admin Dashboard",
            path: '/teachers-admin/dashboard',
            badge: 'Overview',
            icon: <DashboardIcon />,
            summary: 'Snapshot of all classes, students, and tasks belonging to your assigned teachers.',
            capabilities: [
                'Scoped metrics for only the teachers assigned to you by the Super Admin or Sub Admin.',
                'Quick links into Classes, Students, Attendance, and Reports.',
            ],
            steps: [
                'Open Dashboard from the left sidebar to check your assigned teachers’ class totals.',
                'Use the sidebar or quick cards to jump into active class operations.',
            ],
            tip: 'If a teacher’s classes do not appear here, ask your Super Admin or Sub Admin to assign that teacher to your account.',
        },
        {
            id: 'ta-classes',
            category: 'academics',
            title: '2. Classes & Class LMS (Materials, Live Stream & MCQ Papers)',
            path: '/teachers-admin/classes',
            badge: 'Class LMS',
            icon: <ClassIcon />,
            summary: 'Manage lesson sections, upload PDFs/videos/notes, start built-in live classes, and publish MCQ speed tests inside each class.',
            capabilities: [
                'Organize learning materials into sections and topics with dates and cover images.',
                'Start and manage live online class sessions with recordings.',
                'Upload and edit MCQ question papers (including OCR/diagram extraction) and review student attempts.',
            ],
            steps: [
                'Click "Class" / "Classes" in the sidebar and select a class to enter its LMS.',
                'Use the LMS tabs to add sections/materials, launch live sessions, or publish MCQ papers.',
            ],
            tip: 'Materials and MCQ papers are organized directly inside each Class LMS so students find everything in one place.',
        },
        {
            id: 'ta-students',
            category: 'students',
            title: '3. Enrolled Students, Class Access & Device Change Requests',
            path: '/teachers-admin/students',
            badge: 'Student Control',
            icon: <PeopleIcon />,
            summary: 'View students enrolled in your classes, manage per-class payment/manual access overrides, and approve student device resets.',
            capabilities: [
                'Filter students by class, access status (Open / Unpaid / Manual Access), or account status, and export CSV.',
                'Grant temporary/manual class access or revoke access per student & class.',
                'Review and approve/reject Student Device Change Requests (students are locked to a single device) or manually reset a student’s registered device.',
            ],
            steps: [
                'Click "Students" in the sidebar.',
                'Use the Enrolled Students tab to inspect class access badges and click Grant/Revoke Access or Reset Device when needed.',
                'Switch to the "Device Change Requests" tab to approve or reject pending student device requests.',
            ],
            tip: 'If a student is enrolled in two of your classes, they appear once per class so you can manage each class’s payment/access status independently.',
        },
        {
            id: 'ta-attendance',
            category: 'attendance',
            title: '4. Attendance & Reports',
            path: '/teachers-admin/attendance',
            badge: 'Attendance',
            icon: <AttendanceIcon />,
            summary: 'Mark and review physical & online class attendance and generate class/student reports.',
            capabilities: [
                'Scan student QR codes or mark attendance manually for scheduled classes.',
                'View attendance history per class and export reports from the Reports page.',
            ],
            steps: [
                'Click "Attendance" in the sidebar, choose the class and date, and mark or scan student attendance.',
                'Open "Reports" to export attendance, class, and student summaries.',
            ],
            tip: 'Students can display their Physical Class QR code directly from their student portal for fast check-in.',
        },
        {
            id: 'ta-system',
            category: 'system',
            title: '5. Notifications, Settings & Profile',
            path: '/teachers-admin/notifications',
            badge: 'Preferences',
            icon: <NotificationsIcon />,
            summary: 'Stay notified about classroom assignments, device requests, and customize language & dark mode.',
            capabilities: [
                'Real-time notifications for classroom assignments, device change requests, and institute updates.',
                'Switch Dark/Light Mode, Language (English / Sinhala / Tamil), and update your password under Settings.',
            ],
            steps: [
                'Check "Notifications" regularly for pending student device requests or classroom room updates.',
                'Open Settings from your top-right avatar to adjust appearance and account preferences.',
            ],
            tip: 'Approve pending device change requests promptly so students can join scheduled live classes without delay.',
        },
    ],
    faqs: [
        {
            question: 'Why does the same student appear twice in my Students table?',
            answer: 'The Students table displays one row per class enrollment (Student + Class) so you can view and manage per-class payment/access status (Paid, Free Card, Manual Access, or Locked) independently for each class.',
        },
        {
            question: 'How do I unlock a student who switched phones or laptops?',
            answer: 'Open Students → Device Change Requests tab to approve their pending request, or click the Reset Device icon on their row in the Enrolled Students tab.',
        },
        {
            question: 'How do I give a student temporary access to a class without a payment?',
            answer: 'On the Students page, click the Grant Access action on the student’s class row, choose the access scope and reason, and submit.',
        },
    ],
};

// ============================================================
// TEACHER USER MANUAL
// ============================================================
export const TEACHER_CONFIG = {
    roleLabel: 'Teacher',
    title: 'Teacher User Manual & Help Center',
    subtitle: 'Guide to your classes, LMS materials, students, attendance, and timetable',
    quickStartTitle: 'Quick Start: Teacher Portal Workflow',
    manualHeading: 'Teacher Feature Manual',
    searchPlaceholder: 'Search teacher features (e.g., my classes, live stream, MCQ, students, attendance, reports)...',
    categories: [
        { key: 'all', label: 'All Modules' },
        { key: 'academics', label: 'Dashboard & Classes' },
        { key: 'students', label: 'Students & Attendance' },
        { key: 'system', label: 'Reports & Notifications' },
    ],
    quickStart: [
        {
            step: '1',
            title: 'Review Today’s Timetable',
            description: 'Check your Teacher Dashboard for upcoming sessions and total enrolled students.',
            path: '/teacher/dashboard',
        },
        {
            step: '2',
            title: 'Open My Classes LMS',
            description: 'Upload materials, run live online sessions, and create MCQ speed tests.',
            path: '/teacher/classes',
        },
        {
            step: '3',
            title: 'Manage Students & Access',
            description: 'View enrolled students per class, check payment/access status, and handle device requests.',
            path: '/teacher/students',
        },
        {
            step: '4',
            title: 'Track Attendance & Reports',
            description: 'Record attendance and review performance reports.',
            path: '/teacher/attendance',
        },
    ],
    sections: [
        {
            id: 't-dashboard',
            category: 'academics',
            title: '1. Teacher Dashboard & Schedule',
            path: '/teacher/dashboard',
            badge: 'Overview',
            icon: <DashboardIcon />,
            summary: 'Live overview of your assigned classes, unique student count, active courses, and daily/weekly timetable slots.',
            capabilities: [
                'Live stat cards for My Classes, Total Students, Active Classes, and Scheduled Sessions.',
                'View today’s live/upcoming sessions or your weekly class schedule.',
                'One-click navigation into My Classes, Students, and Attendance.',
            ],
            steps: [
                'Sign in via Student & Teacher Login to land on your Teacher Dashboard.',
                'Click "Open My Classes" or any stat card to jump straight to that workspace.',
            ],
            tip: 'Use the Refresh button on the dashboard header to reload updated enrollment counts anytime.',
        },
        {
            id: 't-classes',
            category: 'academics',
            title: '2. My Classes & Class LMS',
            path: '/teacher/classes',
            badge: 'Teaching LMS',
            icon: <ClassIcon />,
            summary: 'Deliver lessons, upload notes/videos, host live streams, and create interactive MCQ speed tests.',
            capabilities: [
                'Organize study materials by section and topic.',
                'Run built-in live video classes and attach session recordings.',
                'Upload and manage MCQ question papers and inspect student performance.',
            ],
            steps: [
                'Click "My Classes" in the sidebar and choose a class.',
                'Use the LMS tabs to upload materials, start a live class, or publish an MCQ paper.',
            ],
            tip: 'Always check your assigned physical classroom on the class card for in-person sessions.',
        },
        {
            id: 't-students',
            category: 'students',
            title: '3. Students, Class Access & Attendance',
            path: '/teacher/students',
            badge: 'Students',
            icon: <PeopleIcon />,
            summary: 'Inspect enrolled students across your classes, check class access status, handle device requests, and record attendance.',
            capabilities: [
                'Search and filter enrolled students by class, payment/access status, or account status.',
                'Review and approve student device change requests or grant/revoke manual class access.',
                'Mark physical or online attendance on the Attendance page.',
            ],
            steps: [
                'Open "Students" in the sidebar to inspect student enrollments and access.',
                'Open "Attendance" to record or review attendance for your classes.',
            ],
            tip: 'Students enrolled in multiple classes of yours appear once per class so you can see each class’s payment/Free Card status clearly.',
        },
        {
            id: 't-reports',
            category: 'system',
            title: '4. Reports, Notifications & Settings',
            path: '/teacher/reports',
            badge: 'Insights & Alerts',
            icon: <AssessmentIcon />,
            summary: 'Review class reports, receive classroom/schedule notifications, and customize your language and theme.',
            capabilities: [
                'View and export class and student reports.',
                'Receive real-time notifications for classroom assignments and institute announcements.',
                'Toggle Dark Mode, switch language (English / Sinhala / Tamil), and update your profile/password.',
            ],
            steps: [
                'Open "Reports" or "Notifications" from the left sidebar.',
                'Use your top-right account menu to open Settings or Profile.',
            ],
            tip: 'Your assigned Teacher’s Admin details can also be viewed under the Teacher’s Admin tab.',
        },
    ],
    faqs: [
        {
            question: 'Why does a student appear twice on my Students page?',
            answer: 'If a student is enrolled in two of your classes (for example, both Theory and Revision), the table lists one row per class enrollment so each class’s payment or Free Card access status is clearly visible.',
        },
        {
            question: 'Where do I upload class notes and MCQ question papers?',
            answer: 'Open My Classes in the sidebar and click into the specific class to open its Class LMS, where Materials, Live Sessions, and MCQ Papers are managed together.',
        },
        {
            question: 'How do I check which physical classroom is assigned to my class?',
            answer: 'Your assigned classroom, building, and floor appear on your class details and you also receive a real-time notification whenever an admin assigns or releases a classroom.',
        },
    ],
};

// ============================================================
// CUSTOM ROLE HELPER (Dynamic based on customType.permissions)
// ============================================================
export const getCustomRoleConfig = (user) => {
    const label = user?.customType?.label || 'Staff Portal';
    const perms = new Set(user?.customType?.permissions || ['dashboard']);

    const permMap = [
        {
            perm: 'dashboard',
            section: {
                ...SUB_ADMIN_CONFIG.sections[0],
                id: 'custom-dashboard',
                title: 'Dashboard',
                path: '/portal/dashboard',
            },
        },
        {
            perm: 'teacher_admin',
            section: {
                ...SUB_ADMIN_CONFIG.sections[1],
                id: 'custom-teacher-admin',
                title: "Teacher's Admin",
                path: '/portal/teacher-admin',
            },
        },
        {
            perm: 'students',
            section: {
                ...SUB_ADMIN_CONFIG.sections[2],
                id: 'custom-students',
                title: 'Student Management',
                path: '/portal/students',
            },
        },
        {
            perm: 'teachers',
            section: {
                ...SUB_ADMIN_CONFIG.sections[3],
                id: 'custom-teachers',
                title: 'Teachers',
                path: '/portal/teachers',
            },
        },
        {
            perm: 'class',
            section: {
                ...SUB_ADMIN_CONFIG.sections[4],
                id: 'custom-class',
                title: 'Classes & Classrooms',
                path: '/portal/class',
            },
        },
        {
            perm: 'payments',
            section: {
                ...SUB_ADMIN_CONFIG.sections[5],
                id: 'custom-payments',
                title: 'Payments, Receipts & Free Cards',
                path: '/portal/payments',
            },
        },
        {
            perm: 'reports',
            section: {
                ...SUB_ADMIN_CONFIG.sections[6],
                id: 'custom-reports',
                title: 'Reports',
                path: '/portal/reports',
            },
        },
        {
            perm: 'notifications',
            section: {
                ...SUB_ADMIN_CONFIG.sections[7],
                id: 'custom-notifications',
                title: 'Notifications',
                path: '/portal/notifications',
            },
        },
    ];

    const allowedSections = permMap
        .filter((item) => perms.has(item.perm))
        .map((item, idx) => ({
            ...item.section,
            title: `${idx + 1}. ${item.section.title}`,
        }));

    return {
        roleLabel: label,
        title: `${label} User Manual & Help Center`,
        subtitle: `Feature guide for the modules assigned to your ${label} role`,
        quickStartTitle: `Quick Start: ${label} Modules`,
        manualHeading: `${label} Feature Manual`,
        searchPlaceholder: 'Search your assigned features and FAQs...',
        categories: [{ key: 'all', label: 'All Assigned Modules' }],
        quickStart: allowedSections.slice(0, 4).map((sec, idx) => ({
            step: String(idx + 1),
            title: sec.title.replace(/^\d+\.\s*/, ''),
            description: sec.summary,
            path: sec.path,
        })),
        sections: allowedSections,
        faqs: SUB_ADMIN_CONFIG.faqs.slice(0, 4),
    };
};

export const getManualConfigForUser = (user, pathname = '') => {
    const path = String(pathname || '').toLowerCase();
    if (path.startsWith('/subadmin')) return SUB_ADMIN_CONFIG;
    if (path.startsWith('/teachers-admin')) return TEACHER_ADMIN_CONFIG;
    if (path.startsWith('/teacher')) return TEACHER_CONFIG;
    if (path.startsWith('/portal')) return getCustomRoleConfig(user);
    if (path.startsWith('/super-admin')) return SUPER_ADMIN_CONFIG;

    const role = user?.role;
    if (role === 'superAdmin') return SUPER_ADMIN_CONFIG;
    if (role === 'subAdmin') return SUB_ADMIN_CONFIG;
    if (role === 'teachersAdmin' || role === 'teacher_admin') return TEACHER_ADMIN_CONFIG;
    if (role === 'teacher') return TEACHER_CONFIG;
    if (role === 'customAdmin' || role === 'customUser') return getCustomRoleConfig(user);
    return SUB_ADMIN_CONFIG;
};
