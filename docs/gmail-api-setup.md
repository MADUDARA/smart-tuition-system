# Gmail API Setup Guide

## 🎯 Overview
This guide will help you set up Gmail API integration to automatically process incoming emails sent to `udaramadu19980823@gmail.com` and convert them into notifications in your system.

## 📋 Prerequisites
- Google account with access to `udaramadu19980823@gmail.com`
- Google Cloud Console access
- Node.js and npm installed

## 🚀 Step-by-Step Setup

### Step 1: Create Google Cloud Project

1. **Go to Google Cloud Console**
   - Visit: https://console.cloud.google.com/
   - Sign in with your Google account

2. **Create New Project**
   - Click on the project dropdown at the top
   - Click "New Project"
   - Name: `Smart Tuition Gmail Integration` (or any name you prefer)
   - Click "Create"

3. **Select the Project**
   - Make sure your new project is selected

### Step 2: Enable Gmail API

1. **Go to APIs & Services**
   - In the left sidebar, click "APIs & Services" > "Library"

2. **Search for Gmail API**
   - Search for "Gmail API"
   - Click on "Gmail API" from the results

3. **Enable the API**
   - Click "Enable" button

### Step 3: Create OAuth 2.0 Credentials

1. **Go to Credentials**
   - In the left sidebar, click "APIs & Services" > "Credentials"

2. **Create Credentials**
   - Click "Create Credentials" > "OAuth client ID"

3. **Configure OAuth Consent Screen**
   - If prompted, choose "External" user type
   - Fill in required fields:
     - App name: `Smart Tuition System`
     - User support email: `udaramadu19980823@gmail.com`
     - Developer contact email: `udaramadu19980823@gmail.com`
   - Click "Save and Continue" through the remaining steps

4. **Create OAuth Client ID**
   - Application type: "Desktop application"
   - Name: `Smart Tuition Gmail Client`
   - Click "Create"

5. **Download Credentials**
   - Click "Download JSON"
   - Save the file as `gmail-config.json` in `backend/config/` folder

### Step 4: Update Configuration

1. **Open the downloaded file**
   - Open `backend/config/gmail-config.json`

2. **Update the configuration**
   - Replace the content with the downloaded credentials
   - Make sure the `redirect_uris` includes `http://localhost:5000`

### Step 5: Authorize the Application

1. **Run the authorization script**
   ```bash
   cd backend/src/scripts
   node gmail-auth.js
   ```

2. **Follow the authorization process**
   - Copy the URL from the console
   - Open it in your browser
   - Sign in with `udaramadu19980823@gmail.com`
   - Grant the requested permissions
   - Copy the authorization code
   - Paste it back in the console

3. **Verify success**
   - You should see "Gmail API authorization completed successfully!"

### Step 6: Test the Integration

1. **Start your backend server**
   ```bash
   cd backend
   npm start
   ```

2. **Run the Gmail polling service**
   ```bash
   cd src/scripts
   node gmail-poll.js
   ```

3. **Send a test email**
   - Send an email to `udaramadu19980823@gmail.com` from another account
   - Wait for the polling service to detect it (up to 2 minutes)
   - Check your notification system for the new email notification

## 🔧 Configuration Files

### gmail-config.json
```json
{
  "installed": {
    "client_id": "YOUR_ACTUAL_CLIENT_ID",
    "project_id": "YOUR_PROJECT_ID",
    "auth_uri": "https://accounts.google.com/o/oauth2/auth",
    "token_uri": "https://oauth2.googleapis.com/token",
    "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
    "client_secret": "YOUR_ACTUAL_CLIENT_SECRET",
    "redirect_uris": ["http://localhost:5000"]
  }
}
```

### token.json (auto-generated)
This file will be created automatically after authorization.

## 📁 File Structure
```
backend/
├── config/
│   ├── gmail-config.json    # Your Gmail API credentials
│   ├── token.json          # Authorization token (auto-generated)
│   └── processed-emails.json # Track processed emails (auto-generated)
└── src/
    └── scripts/
        ├── gmail-auth.js    # Authorization script
        └── gmail-poll.js    # Email polling service
```

## 🚀 Running the Service

### Development Mode
```bash
# Terminal 1: Start backend server
cd backend
npm start

# Terminal 2: Start Gmail polling service
cd backend/src/scripts
node gmail-poll.js
```

### Production Mode
For production, you should:
1. Use a process manager like PM2
2. Set up proper logging
3. Use environment variables for sensitive data
4. Set up monitoring and alerts

## 🔍 Troubleshooting

### Common Issues

1. **"Credentials file not found"**
   - Make sure `gmail-config.json` exists in `backend/config/`
   - Check that the file path is correct

2. **"Token not found"**
   - Run `gmail-auth.js` first to generate the token
   - Make sure you completed the authorization process

3. **"Connection refused"**
   - Make sure your backend server is running on port 5000
   - Check that the backend URL in `gmail-poll.js` is correct

4. **"Permission denied"**
   - Make sure you granted all required permissions during authorization
   - Check that you're using the correct Google account

5. **"No new emails found"**
   - Make sure you have unread emails in your Gmail inbox
   - Check that the email query is working correctly

### Debug Commands
```bash
# Check if credentials are valid
node gmail-auth.js

# Test email processing manually
node test-email-import.js

# Check processed emails
cat config/processed-emails.json
```

## 🔒 Security Notes

1. **Keep credentials secure**
   - Never commit `gmail-config.json` or `token.json` to version control
   - Add them to `.gitignore`

2. **Token expiration**
   - Gmail tokens may expire after some time
   - Re-run `gmail-auth.js` if you get authentication errors

3. **Rate limiting**
   - Gmail API has rate limits
   - The polling service respects these limits

## 📊 Monitoring

The polling service provides detailed logs:
- ✅ Successful email processing
- ❌ Errors and failures
- 📧 Number of emails found and processed
- ⏰ Timestamps for each operation

## 🎉 Success Indicators

You'll know it's working when:
1. The polling service runs without errors
2. New emails appear as notifications in your system
3. Emails are marked as read in Gmail after processing
4. You see success messages in the console

## 📞 Support

If you encounter issues:
1. Check the troubleshooting section above
2. Review the console logs for error messages
3. Verify your Google Cloud Console settings
4. Ensure all required permissions are granted 