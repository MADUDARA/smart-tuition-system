const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');
const axios = require('axios');

const TOKEN_PATH = path.join(__dirname, '../../config/token.json');
const CREDENTIALS_PATH = path.join(__dirname, '../../config/gmail-config.json');
const BACKEND_URL = 'http://localhost:5000';

// Store processed email IDs to avoid duplicates
const PROCESSED_EMAILS_FILE = path.join(__dirname, '../../config/processed-emails.json');

function loadProcessedEmails() {
    try {
        if (fs.existsSync(PROCESSED_EMAILS_FILE)) {
            return JSON.parse(fs.readFileSync(PROCESSED_EMAILS_FILE, 'utf8'));
        }
    } catch (error) {
        console.error('Error loading processed emails:', error.message);
    }
    return [];
}

function saveProcessedEmails(processedEmails) {
    try {
        fs.writeFileSync(PROCESSED_EMAILS_FILE, JSON.stringify(processedEmails, null, 2));
    } catch (error) {
        console.error('Error saving processed emails:', error.message);
    }
}

function extractEmailContent(payload) {
    let content = '';
    
    if (payload.body && payload.body.data) {
        content = Buffer.from(payload.body.data, 'base64').toString();
    } else if (payload.parts) {
        // Handle multipart messages
        for (const part of payload.parts) {
            if (part.mimeType === 'text/plain' && part.body && part.body.data) {
                content = Buffer.from(part.body.data, 'base64').toString();
                break;
            } else if (part.mimeType === 'text/html' && part.body && part.body.data) {
                // Fallback to HTML if plain text not available
                content = Buffer.from(part.body.data, 'base64').toString();
            }
        }
    }
    
    return content;
}

async function processNewEmails() {
    try {
        console.log('\n=== Checking for New Emails ===');
        console.log('Time:', new Date().toLocaleString());

        // Load credentials and token
        const credentials = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf8'));
        const token = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
        
        const { client_secret, client_id, redirect_uris } = credentials.installed;
        const oAuth2Client = new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);
        oAuth2Client.setCredentials(token);

        const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });

        // Load previously processed emails
        const processedEmails = loadProcessedEmails();

        // Get unread messages from the last 24 hours
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const query = `is:unread after:${yesterday.toISOString().split('T')[0]}`;

        const response = await gmail.users.messages.list({
            userId: 'me',
            q: query,
            maxResults: 10
        });

        if (!response.data.messages || response.data.messages.length === 0) {
            console.log('✅ No new emails found.');
            return;
        }

        console.log(`📧 Found ${response.data.messages.length} new email(s)`);

        let processedCount = 0;

        for (const message of response.data.messages) {
            const messageId = message.id;

            // Skip if already processed
            if (processedEmails.includes(messageId)) {
                continue;
            }

            try {
                // Get full message details
                const messageData = await gmail.users.messages.get({
                    userId: 'me',
                    id: messageId,
                    format: 'full'
                });

                const headers = messageData.data.payload.headers;
                const from = headers.find(h => h.name === 'From')?.value || 'Unknown';
                const subject = headers.find(h => h.name === 'Subject')?.value || 'No Subject';
                const date = headers.find(h => h.name === 'Date')?.value || new Date().toISOString();

                // Extract email content
                const content = extractEmailContent(messageData.data.payload);

                if (!content) {
                    console.log(`⚠️ Skipping email "${subject}" - no readable content`);
                    processedEmails.push(messageId);
                    continue;
                }

                // Send to backend
                const emailData = {
                    from: from,
                    to: 'udaramadu19980823@gmail.com',
                    subject: subject,
                    message: content,
                    timestamp: date
                };

                console.log(`📤 Processing email: "${subject}" from ${from}`);

                const backendResponse = await axios.post(`${BACKEND_URL}/api/email-webhook/import-email`, emailData, {
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    timeout: 10000
                });

                if (backendResponse.data.success) {
                    console.log(`✅ Email processed successfully: "${subject}"`);
                    
                    // Mark as read in Gmail
                    await gmail.users.messages.modify({
                        userId: 'me',
                        id: messageId,
                        requestBody: { removeLabelIds: ['UNREAD'] }
                    });

                    processedCount++;
                } else {
                    console.log(`❌ Failed to process email: "${subject}"`);
                }

                // Add to processed list
                processedEmails.push(messageId);

            } catch (error) {
                console.error(`❌ Error processing email ${messageId}:`, error.message);
            }
        }

        // Save processed emails list
        saveProcessedEmails(processedEmails);

        if (processedCount > 0) {
            console.log(`🎉 Successfully processed ${processedCount} new email(s)`);
        }

    } catch (error) {
        console.error('❌ Error in Gmail polling:', error.message);
        
        if (error.code === 'ECONNREFUSED') {
            console.log('💡 Make sure your backend server is running on http://localhost:5000');
        }
    }
}

// Main execution
console.log('🔧 Gmail Email Polling Service');
console.log('==============================');

// Check if required files exist
if (!fs.existsSync(CREDENTIALS_PATH)) {
    console.error('❌ Gmail credentials not found. Run gmail-auth.js first.');
    process.exit(1);
}

if (!fs.existsSync(TOKEN_PATH)) {
    console.error('❌ Gmail token not found. Run gmail-auth.js first.');
    process.exit(1);
}

// Process emails immediately
processNewEmails();

// Set up interval for continuous polling (every 2 minutes)
const POLL_INTERVAL = 2 * 60 * 1000; // 2 minutes

console.log(`\n🔄 Starting Gmail polling service...`);
console.log(`📅 Will check for new emails every ${POLL_INTERVAL / 1000 / 60} minutes`);
console.log(`⏹️ Press Ctrl+C to stop the service`);

setInterval(processNewEmails, POLL_INTERVAL);

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Gmail polling service stopped.');
    process.exit(0);
}); 