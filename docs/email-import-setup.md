# Email Import System Setup

## Overview
This system allows you to import emails sent to the super admin's email address and convert them into notifications in the system.

## Features
- ✅ Manual email import for testing
- ✅ Gmail webhook support (ready for setup)
- ✅ Real-time notifications
- ✅ Email management (mark as read, delete)
- ✅ Database storage

## API Endpoints

### 1. Manual Email Import
```bash
POST /api/email-webhook/import-email
Content-Type: application/json

{
    "from": "sender@example.com",
    "to": "udaramadu19980823@gmail.com",
    "subject": "Email Subject",
    "message": "Email content here"
}
```

### 2. Get Imported Emails
```bash
GET /api/email-webhook/imported-emails
Authorization: Bearer <token>
```

### 3. Mark Email as Read
```bash
PUT /api/email-webhook/imported-emails/:id/read
Authorization: Bearer <token>
```

### 4. Delete Email
```bash
DELETE /api/email-webhook/imported-emails/:id
Authorization: Bearer <token>
```

### 5. Gmail Webhook (for future use)
```bash
POST /api/email-webhook/gmail-webhook
```

## Testing the System

### Option 1: Using the Test Script
```bash
cd backend/src/scripts
node test-email-import.js
```

### Option 2: Using curl
```bash
curl -X POST http://localhost:5000/api/email-webhook/import-email \
  -H "Content-Type: application/json" \
  -d '{
    "from": "test@example.com",
    "to": "udaramadu19980823@gmail.com",
    "subject": "Test Email",
    "message": "This is a test email"
  }'
```

### Option 3: Using Postman
1. Create a new POST request
2. URL: `http://localhost:5000/api/email-webhook/import-email`
3. Headers: `Content-Type: application/json`
4. Body (raw JSON):
```json
{
    "from": "test@example.com",
    "to": "udaramadu19980823@gmail.com",
    "subject": "Test Email",
    "message": "This is a test email"
}
```

## How It Works

1. **Email Import**: When an email is imported (manually or via webhook), the system:
   - Extracts email data (from, subject, message)
   - Finds all super admin users
   - Creates notifications for each super admin
   - Sends real-time notifications via WebSocket

2. **Notification Display**: The imported emails appear as:
   - Notifications in the navbar notification icon
   - Items in the notifications page
   - Real-time updates when new emails are imported

3. **Email Management**: Users can:
   - Mark emails as read/unread
   - Delete emails
   - View email details

## Gmail Webhook Setup (Future)

To set up automatic email receiving from Gmail:

1. **Enable Gmail API** in Google Cloud Console
2. **Set up webhook URL**: `https://yourdomain.com/api/email-webhook/gmail-webhook`
3. **Configure Gmail forwarding** to send emails to your webhook
4. **Update webhook handler** in `emailWebhookController.js` to match Gmail's format

## Database Schema

The system uses the existing `notifications` table with:
- `type: 'incoming_email'` for imported emails
- `sender_email` field for the email sender
- `title` field for email subject
- `message` field for email content

## Security Notes

- The manual import endpoint doesn't require authentication (for testing)
- Production use should implement proper authentication
- Gmail webhook should verify webhook signatures
- Consider rate limiting for webhook endpoints

## Troubleshooting

### Common Issues:

1. **"No super admin users found"**
   - Make sure you have super admin users in the database
   - Check that users have `role: 'superAdmin'`

2. **"Failed to import email"**
   - Check server logs for detailed error messages
   - Verify database connection
   - Ensure all required fields are provided

3. **Notifications not appearing**
   - Check WebSocket connection
   - Verify notification polling is working
   - Check browser console for errors

### Debug Commands:
```bash
# Check server logs
tail -f backend/logs/server.log

# Test database connection
cd backend/src/scripts
node test-db.js

# Test email import
cd backend/src/scripts
node test-email-import.js
``` 