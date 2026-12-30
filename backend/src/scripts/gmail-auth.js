const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { google } = require('googleapis');

// Gmail API scopes
const SCOPES = [
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.modify'
];

const TOKEN_PATH = path.join(__dirname, '../../config/token.json');
const CREDENTIALS_PATH = path.join(__dirname, '../../config/gmail-config.json');

function authorize(credentials, callback) {
    const { client_secret, client_id, redirect_uris } = credentials.installed;
    const oAuth2Client = new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);

    // Check if we have previously stored a token
    fs.readFile(TOKEN_PATH, (err, token) => {
        if (err) {
            return getNewToken(oAuth2Client, callback);
        }
        oAuth2Client.setCredentials(JSON.parse(token));
        callback(oAuth2Client);
    });
}

function getNewToken(oAuth2Client, callback) {
    const authUrl = oAuth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: SCOPES,
    });
    
    console.log('\n=== Gmail API Authorization ===');
    console.log('Authorize this app by visiting this URL:');
    console.log(authUrl);
    console.log('\nAfter authorization, you will get a code. Enter it below.');
    
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    
    rl.question('Enter the authorization code: ', (code) => {
        rl.close();
        oAuth2Client.getToken(code, (err, token) => {
            if (err) {
                console.error('❌ Error retrieving access token:', err.message);
                return;
            }
            oAuth2Client.setCredentials(token);
            
            // Store the token
            fs.writeFile(TOKEN_PATH, JSON.stringify(token), (err) => {
                if (err) {
                    console.error('❌ Error storing token:', err.message);
                    return;
                }
                console.log('✅ Token stored successfully at:', TOKEN_PATH);
                callback(oAuth2Client);
            });
        });
    });
}

// Main execution
console.log('🔧 Gmail API Authorization Setup');
console.log('================================');

// Check if credentials file exists
if (!fs.existsSync(CREDENTIALS_PATH)) {
    console.error('❌ Credentials file not found at:', CREDENTIALS_PATH);
    console.log('\n📋 To set up Gmail API:');
    console.log('1. Go to https://console.cloud.google.com/');
    console.log('2. Create a new project or select existing one');
    console.log('3. Enable Gmail API');
    console.log('4. Create OAuth 2.0 credentials');
    console.log('5. Download credentials.json and save as gmail-config.json');
    console.log('6. Update the client_id and client_secret in gmail-config.json');
    process.exit(1);
}

// Load client secrets
fs.readFile(CREDENTIALS_PATH, (err, content) => {
    if (err) {
        console.error('❌ Error loading credentials file:', err.message);
        return;
    }
    
    try {
        const credentials = JSON.parse(content);
        
        // Check if credentials are properly configured
        if (credentials.installed.client_id === 'YOUR_CLIENT_ID_HERE') {
            console.error('❌ Please update gmail-config.json with your actual Gmail API credentials');
            console.log('📋 Get your credentials from: https://console.cloud.google.com/apis/credentials');
            process.exit(1);
        }
        
        authorize(credentials, (auth) => {
            console.log('✅ Gmail API authorization completed successfully!');
            console.log('🎉 You can now run the Gmail polling script.');
        });
    } catch (parseError) {
        console.error('❌ Error parsing credentials file:', parseError.message);
    }
}); 